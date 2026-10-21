import { and, eq } from "drizzle-orm";
import { requireHousehold } from "../../utils/session";
import { db } from "../../db";
import { shoppingLists, weekPlans } from "../../db/schema";

// GET /api/boodschappen/:weekPlanId -- de opgeslagen stand van de
// boodschappenlijst van die week (zie shoppingLists in schema.ts). Nog niets
// opgeslagen = alles leeg: alle gerechten mee, niets gekocht.
export default defineEventHandler(async (event) => {
  const { householdId } = await requireHousehold(event);
  const weekPlanId = getRouterParam(event, "weekPlanId")!;

  const plan = await db.query.weekPlans.findFirst({
    where: and(eq(weekPlans.id, weekPlanId), eq(weekPlans.householdId, householdId))
  });
  if (!plan) throw createError({ statusCode: 404, statusMessage: "Week niet gevonden" });

  const row = await db.query.shoppingLists.findFirst({ where: eq(shoppingLists.weekPlanId, weekPlanId) });
  return {
    uitgesloten: row?.uitgesloten ?? [],
    gekocht: row?.gekocht ?? [],
    basisNodig: row?.basisNodig ?? []
  };
});
