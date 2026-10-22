import { and, eq } from "drizzle-orm";
import { requireHousehold } from "../../utils/session";
import { db } from "../../db";
import { weekPlans, mealSlots, weekDagen } from "../../db/schema";
import { hydrateSubRecipes } from "../../utils/recipeIngredients";

// GET /api/weekplans/2026-09-01  (week param = the Monday of that week)
// Returns the week plan, creating it (and its 35 empty slots: 7 dagen x 5
// eetmomenten) on first visit to that week.
export default defineEventHandler(async (event) => {
  const { householdId } = await requireHousehold(event);
  const param = getRouterParam(event, "week");

  if (!param || !/^\d{4}-\d{2}-\d{2}$/.test(param)) {
    throw createError({ statusCode: 400, statusMessage: "Ongeldige week (verwacht YYYY-MM-DD)" });
  }
  const week = maandagVan(param);

  let plan = await db.query.weekPlans.findFirst({
    where: and(eq(weekPlans.householdId, householdId), eq(weekPlans.weekStart, week))
  });

  if (!plan) {
    const [created] = await db
      .insert(weekPlans)
      .values({ householdId, weekStart: week })
      .returning();
    plan = created;

    const moments = ["ontbijt", "tussendoor_1", "lunch", "tussendoor_2", "diner"] as const;
    await db.insert(mealSlots).values(
      weekDagen.flatMap((dag) =>
        moments.map((mealMoment) => ({ weekPlanId: plan!.id, dag, mealMoment }))
      )
    );
  }

  const slots = await db.query.mealSlots.findMany({
    where: eq(mealSlots.weekPlanId, plan.id),
    with: {
      recipe: { with: { ingredients: { with: { ingredient: true } } } },
      ingredient: true
    }
  });

  await hydrateSubRecipes(slots.map((s) => s.recipe), householdId);

  return { plan, slots };
});

// Een week wordt altijd onder de maandag opgeslagen. Een zondag hoort bij de
// week die daarna begint: oudere versies van de app (bv. nog in de cache van
// de keukentablet) vroegen per ongeluk de zondag ervóór op, zie isoDate() in
// composables/useWeek.ts. Andere dagen gaan naar de maandag van hun week.
function maandagVan(iso: string) {
  const d = new Date(iso + "T00:00:00Z");
  const dag = d.getUTCDay(); // 0 = zondag
  d.setUTCDate(d.getUTCDate() + (dag === 0 ? 1 : 1 - dag));
  return d.toISOString().slice(0, 10);
}
