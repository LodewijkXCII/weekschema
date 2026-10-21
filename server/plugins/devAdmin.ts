import { desc, eq, max, sql } from "drizzle-orm";
import { auth } from "../utils/auth";
import { db } from "../db";
import { user, account } from "../db/auth-schema";
import { householdMembers, weekPlans, recipes } from "../db/schema";

// ALLEEN in de dev-server (`npm run dev`): een vast testaccount
// admin@test.nl / admin dat altijd toegang heeft tot het actieve huishouden.
// In een productiebuild is import.meta.dev false en valt dit helemaal weg.
//
// "Actief" = het huishouden waarin het laatst een week is gepland (bij gelijke
// stand: met de meeste recepten). Dat wordt bij het opstarten en daarna elke
// minuut opnieuw bepaald, zodat het account meeverhuist als je in een ander
// huishouden verder werkt.
//
// Het wachtwoord is korter dan better-auth's minimum van 8 tekens; dat geldt
// alleen bij registreren, niet bij inloggen -- daarom wordt het account hier
// direct aangemaakt i.p.v. via sign-up.
const EMAIL = "admin@test.nl";
const WACHTWOORD = "admin";

export default defineNitroPlugin(() => {
  if (!import.meta.dev || process.env.NODE_ENV === "production") return;

  const run = () => ensureDevAdmin().catch((e) => console.warn("[dev-admin] mislukt:", e?.message ?? e));
  run();
  setInterval(run, 60_000).unref?.();
});

async function ensureDevAdmin() {
  let admin = await db.query.user.findFirst({ where: eq(user.email, EMAIL) });

  if (!admin) {
    const ctx = await auth.$context;
    const id = crypto.randomUUID();
    await db.insert(user).values({ id, name: "Admin", email: EMAIL, emailVerified: true });
    await db.insert(account).values({
      id: crypto.randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: await ctx.password.hash(WACHTWOORD)
    });
    admin = await db.query.user.findFirst({ where: eq(user.email, EMAIL) });
    console.log(`[dev-admin] account ${EMAIL} aangemaakt (wachtwoord: ${WACHTWOORD})`);
  }

  const [actief] = await db
    .select({
      householdId: weekPlans.householdId,
      laatsteWeek: max(weekPlans.weekStart),
      recepten: sql<number>`(select count(*) from ${recipes} where ${recipes.householdId} = ${weekPlans.householdId})`
    })
    .from(weekPlans)
    .groupBy(weekPlans.householdId)
    .orderBy(desc(max(weekPlans.weekStart)), desc(sql`3`))
    .limit(1);
  if (!actief || !admin) return;

  const huidig = await db.query.householdMembers.findFirst({ where: eq(householdMembers.userId, admin.id) });
  if (huidig?.householdId === actief.householdId) return;

  // Net als /api/household/join: hooguit één huishouden per gebruiker.
  await db.transaction(async (tx) => {
    await tx.delete(householdMembers).where(eq(householdMembers.userId, admin!.id));
    await tx.insert(householdMembers).values({ householdId: actief.householdId, userId: admin!.id });
  });
  console.log(`[dev-admin] ${EMAIL} gekoppeld aan het actieve huishouden (${actief.householdId})`);
}
