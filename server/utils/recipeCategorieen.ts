import { recipeCategorieen, type RecipeCategorie } from "../db/schema";

// Valideert de categorieën van een recept (POST en PATCH): minstens één, alleen
// bekende waarden, zonder dubbelen en in de vaste volgorde van
// recipeCategorieen (zodat de weergave overal hetzelfde is).
export function parseCategorieen(input: unknown): RecipeCategorie[] {
  const lijst = Array.isArray(input) ? input : [];
  const ongeldig = lijst.filter((c) => !recipeCategorieen.includes(c));
  if (!lijst.length || ongeldig.length) {
    throw createError({
      statusCode: 400,
      statusMessage: `Kies minstens één categorie uit: ${recipeCategorieen.join(", ")}`
    });
  }
  return recipeCategorieen.filter((c) => lijst.includes(c));
}
