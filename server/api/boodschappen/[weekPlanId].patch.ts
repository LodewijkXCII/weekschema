import { and, eq } from "drizzle-orm";
import { requireHousehold } from "../../utils/session";
import { db } from "../../db";
import { shoppingLists, weekPlans } from "../../db/schema";

const VELDEN = ["uitgesloten", "gekocht", "basisNodig"] as const;
type Veld = (typeof VELDEN)[number];

interface Body {
  veld: Veld;
  keys: string[];
  // true = toevoegen aan de set, false = eruit halen.
  aan: boolean;
}

// PATCH /api/boodschappen/:weekPlanId -- zet één of meer sleutels aan/uit in
// één van de sets. Bewust een wijziging i.p.v. de hele lijst opsturen: zo
// kunnen jullie tegelijk afvinken (bv. ieder in een ander gangpad) zonder
// elkaars vinkjes te overschrijven. De rij wordt gelockt tijdens de update.
export default defineEventHandler(async (event) => {
  const { householdId } = await requireHousehold(event);
  const weekPlanId = getRouterParam(event, "weekPlanId")!;
  const body = await readBody<Body>(event);

  if (!VELDEN.includes(body?.veld) || !Array.isArray(body.keys) || typeof body.aan !== "boolean") {
    throw createError({ statusCode: 400, statusMessage: "Ongeldige wijziging" });
  }

  const plan = await db.query.weekPlans.findFirst({
    where: and(eq(weekPlans.id, weekPlanId), eq(weekPlans.householdId, householdId))
  });
  if (!plan) throw createError({ statusCode: 404, statusMessage: "Week niet gevonden" });

  return db.transaction(async (tx) => {
    await tx.insert(shoppingLists).values({ weekPlanId }).onConflictDoNothing();
    const [row] = await tx.select().from(shoppingLists).where(eq(shoppingLists.weekPlanId, weekPlanId)).for("update");

    const set = new Set(row[body.veld]);
    for (const key of body.keys) {
      if (body.aan) set.add(String(key));
      else set.delete(String(key));
    }

    const [updated] = await tx
      .update(shoppingLists)
      .set({ [body.veld]: [...set], updatedAt: new Date() })
      .where(eq(shoppingLists.id, row.id))
      .returning();
    return { uitgesloten: updated.uitgesloten, gekocht: updated.gekocht, basisNodig: updated.basisNodig };
  });
});
