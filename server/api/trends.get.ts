import { and, eq, gte } from "drizzle-orm";
import { requireHousehold } from "../utils/session";
import { db } from "../db";
import { weekPlans, weekDagen } from "../db/schema";
import { hydrateSubRecipes } from "../utils/recipeIngredients";
import { flattenRecipe } from "../utils/recipeTree";

// GET /api/trends?weken=8
// Geeft per dag de opgetelde macro's terug over de laatste N weken, voor een
// trendgrafiek. Alleen dagen met minstens 1 ingevuld vakje worden
// meegenomen (lege/toekomstige dagen zouden de trend anders vertekenen).
export default defineEventHandler(async (event) => {
  const { householdId } = await requireHousehold(event);
  const query = getQuery(event);
  const weken = Math.min(52, Math.max(1, Number(query.weken) || 8));

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - weken * 7);
  const cutoffIso = cutoff.toISOString().slice(0, 10);

  const plans = await db.query.weekPlans.findMany({
    where: and(eq(weekPlans.householdId, householdId), gte(weekPlans.weekStart, cutoffIso)),
    with: {
      slots: {
        with: {
          recipe: { with: { ingredients: { with: { ingredient: true } } } },
          ingredient: true
        }
      }
    }
  });

  await hydrateSubRecipes(plans.flatMap((p) => p.slots.map((s) => s.recipe)), householdId);

  const dagen: { datum: string; kcal: number; eiwit: number; vet: number; kh: number }[] = [];

  for (const plan of plans) {
    // Rekenen in UTC (de "Z"), zodat de datums kloppen ongeacht de
    // tijdzone waarin de server draait.
    const weekStart = new Date(plan.weekStart + "T00:00:00Z");
    for (let i = 0; i < weekDagen.length; i++) {
      const dag = weekDagen[i];
      const totals = { kcal: 0, eiwit: 0, vet: 0, kh: 0 };
      for (const slot of plan.slots) {
        if (slot.dag !== dag) continue;
        // Recept: alle ingrediënten (subrecepten uitgeklapt), gedeeld door
        // het aantal porties. Los ingrediënt: gewoon die ene hoeveelheid.
        const regels = slot.recipe
          ? flattenRecipe(slot.recipe).map(({ ingredient, gram }) => ({
              ingredient,
              g: gram / slot.recipe!.porties
            }))
          : slot.ingredient && slot.ingredientHoeveelheidGram
            ? [{ ingredient: slot.ingredient, g: slot.ingredientHoeveelheidGram }]
            : [];
        for (const { ingredient, g } of regels) {
          totals.kcal += (ingredient.kcalPer100g * g) / 100;
          totals.eiwit += (ingredient.eiwitPer100g * g) / 100;
          totals.vet += (ingredient.vetPer100g * g) / 100;
          totals.kh += (ingredient.koolhydratenPer100g * g) / 100;
        }
      }
      if (totals.kcal === 0) continue;

      const datum = new Date(weekStart);
      datum.setUTCDate(datum.getUTCDate() + i);
      dagen.push({ datum: datum.toISOString().slice(0, 10), ...totals });
    }
  }

  dagen.sort((a, b) => a.datum.localeCompare(b.datum));
  return dagen;
});
