// Application schema (Drizzle ORM, Postgres).
//
// The better-auth core tables (user, session, account, verification) are NOT
// hand-written here -- run `npm run auth:generate` to have better-auth's own
// CLI generate them into ./server/db/auth-schema.ts, based on the config in
// server/utils/auth.ts. That keeps them correct as better-auth evolves.
// This file only contains our own application tables, which reference
// `user.id` from that generated file.

import {
  pgTable,
  uuid,
  text,
  integer,
  real,
  boolean,
  date,
  timestamp,
  unique,
  check,
  type AnyPgColumn
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { user } from "./auth-schema";
import type { IngredientUnitKey } from "../utils/ingredientUnits";
import type { SubRecipeUnitKey } from "../utils/recipeTree";

// A household is the shared unit that owns recipes, ingredients and week
// plans -- e.g. two partners planning meals together.
export const households = pgTable("households", {
  id: uuid("id").defaultRandom().primaryKey(),
  naam: text("naam").notNull(),
  inviteCode: text("invite_code").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

export const householdMembers = pgTable(
  "household_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow()
  },
  (t) => ({
    uniqMembership: unique().on(t.householdId, t.userId)
  })
);

// Ingredients hold macros per 100g so any recipe amount can be scaled.
export const ingredients = pgTable("ingredients", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  naam: text("naam").notNull(),
  kcalPer100g: real("kcal_per_100g").notNull(),
  eiwitPer100g: real("eiwit_per_100g").notNull(),
  vetPer100g: real("vet_per_100g").notNull(),
  koolhydratenPer100g: real("koolhydraten_per_100g").notNull(),
  // Ruwe winkel-categorie (bv. "Zuivel, eieren", "Groente, aardappelen")
  // -- automatisch gevuld vanuit AH's mainCategory bij een AH-zoekresultaat,
  // anders handmatig te zetten. Gebruikt om de boodschappenlijst te
  // groeperen.
  winkelCategorie: text("winkel_categorie"),
  // Basisvoorraad-ingrediënten (zout, olie, bloem...) staan standaard
  // uitgevinkt op de boodschappenlijst -- je hebt ze meestal al in huis.
  basisvoorraad: boolean("basisvoorraad").notNull().default(false),
  // Vrije allergie-/dieet-tags (bv. "gluten", "lactose", "noten"), puur
  // informatief -- getoond als badges bij een recept.
  allergenen: text("allergenen").array(),
  // Gewicht van 1 stuk (bv. 1 appel ≈ 180g, 1 teen knoflook ≈ 5g) -- alleen
  // ingevuld als je dit ingrediënt met de eenheid "stuks" wil kunnen
  // gebruiken in recepten. Anders dan de vaste eenheden (eetlepel = altijd
  // 15g) is dit per ingrediënt totaal verschillend, dus geen generieke
  // omrekenfactor mogelijk zoals bij de rest van IngredientUnitKey.
  gramPerStuk: real("gram_per_stuk"),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// Een recept hoort bij één of meer categorieën (bv. lunch én diner), die
// overeenkomen met de eetmomenten (zie MEAL_MOMENTS). Het weekbord stelt een
// recept alleen voor bij een eetmoment waarvan de categorie erin staat, dus
// geen dinerrecept in het ontbijt-vakje.
export const recipeCategorieen = ["ontbijt", "lunch", "diner", "tussendoor"] as const;
export type RecipeCategorie = (typeof recipeCategorieen)[number];

export const recipes = pgTable("recipes", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  naam: text("naam").notNull(),
  categorieen: text("categorieen").array().$type<RecipeCategorie[]>().notNull().default(["diner"]),
  afbeeldingUrl: text("afbeelding_url"),
  bereiding: text("bereiding"),
  porties: integer("porties").notNull().default(1),
  favoriet: boolean("favoriet").notNull().default(false),
  tags: text("tags").array(),
  createdByUserId: text("created_by_user_id").references(() => user.id),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// Een regel in een recept verwijst óf naar een ingrediënt, óf naar een
// ander recept (bv. "pizzabodem" als onderdeel van "pizza margherita") --
// nooit allebei (check-constraint hieronder). Een subrecept wordt bij
// macro's en de boodschappenlijst uitgeklapt tot zijn eigen ingrediënten,
// zie server/utils/recipeTree.ts.
export const recipeIngredients = pgTable(
  "recipe_ingredients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    ingredientId: uuid("ingredient_id").references(() => ingredients.id, { onDelete: "restrict" }),
    // No action (i.p.v. restrict, zodat het cascade-verwijderen van een heel
    // huishouden wel blijft werken): een recept dat nog als onderdeel wordt
    // gebruikt kan niet los verwijderd worden (recipes/[id].delete.ts geeft daar
    // een nette melding voor).
    subRecipeId: uuid("sub_recipe_id").references((): AnyPgColumn => recipes.id, { onDelete: "no action" }),
    // Bij een ingrediënt-regel altijd de bron van waarheid voor
    // macro-berekeningen (zie CLAUDE.md) -- wordt server-side uit
    // hoeveelheid+eenheid herberekend, nooit rechtstreeks vertrouwd vanuit de
    // client. Bij een subrecept-regel alleen een momentopname: het subrecept
    // kan later nog veranderen, dus daar rekent recipeTree.ts live met
    // hoeveelheid+eenheid t.o.v. het huidige subrecept.
    hoeveelheidGram: real("hoeveelheid_gram").notNull(),
    // Wat je daadwerkelijk hebt ingevoerd/gebruikt tijdens het koken (bv. "2
    // eetlepel") -- puur voor weergave in de receptdetails. Nullable: oudere
    // recepten (van vóór dit veld bestond) hebben dit niet, dan valt de UI
    // terug op hoeveelheidGram/"gram".
    hoeveelheid: real("hoeveelheid"),
    eenheid: text("eenheid").$type<IngredientUnitKey | SubRecipeUnitKey>()
  },
  (t) => ({
    ingredientOfSubrecept: check(
      "recipe_ingredients_ingredient_of_subrecept",
      sql`(${t.ingredientId} IS NULL) <> (${t.subRecipeId} IS NULL)`
    )
  })
);

// Duimpje omhoog/omlaag per gebruiker per recept -- lichtgewicht feedback,
// geaggregeerd getoond op de receptkaart.
export const recipeReactions = pgTable(
  "recipe_reactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // 1 = duim omhoog, -1 = duim omlaag
    waarde: integer("waarde").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow()
  },
  (t) => ({
    uniqReaction: unique().on(t.recipeId, t.userId)
  })
);

// Een huishouden kan meerdere doelprofielen hebben (bv. "Ouders" en
// "Kinderen") met elk hun eigen dagelijkse macro-plafonds. Er is altijd
// minstens 1 profiel; het weekbord laat kiezen welk profiel actief is.
export const dailyTargets = pgTable("daily_targets", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  naam: text("naam").notNull().default("Huishouden"),
  maxKcal: real("max_kcal").notNull().default(2000),
  maxEiwit: real("max_eiwit").notNull().default(120),
  maxVet: real("max_vet").notNull().default(70),
  maxKoolhydraten: real("max_koolhydraten").notNull().default(200)
});

export const weekPlans = pgTable(
  "week_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    // Always the Monday of that week (ISO date, no time component).
    weekStart: date("week_start").notNull()
  },
  (t) => ({
    uniqWeek: unique().on(t.householdId, t.weekStart)
  })
);

// De 5 vaste eetmomenten per dag, in vaste volgorde.
export const MEAL_MOMENTS = [
  { key: "ontbijt", label: "Ontbijt" },
  { key: "tussendoor_1", label: "Tussendoor" },
  { key: "lunch", label: "Lunch" },
  { key: "tussendoor_2", label: "Tussendoor" },
  { key: "diner", label: "Diner" }
] as const;

export type MealMomentKey = (typeof MEAL_MOMENTS)[number]["key"];

export const weekDagen = [
  "maandag",
  "dinsdag",
  "woensdag",
  "donderdag",
  "vrijdag",
  "zaterdag",
  "zondag"
] as const;

export type WeekDag = (typeof weekDagen)[number];

export const mealSlots = pgTable(
  "meal_slots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    weekPlanId: uuid("week_plan_id")
      .notNull()
      .references(() => weekPlans.id, { onDelete: "cascade" }),
    dag: text("dag").$type<WeekDag>().notNull(),
    mealMoment: text("meal_moment").$type<MealMomentKey>().notNull(),
    recipeId: uuid("recipe_id").references(() => recipes.id, {
      onDelete: "set null"
    }),
    // Alternatief voor een recept: één los ingrediënt (bv. een handje noten
    // of een Breaker als tussendoortje). Een vakje heeft óf een recipeId óf
    // een ingredientId, nooit allebei (afgedwongen in mealslots/index.post.ts).
    // Zelfde hoeveelheid/eenheid/hoeveelheidGram-opzet als recipeIngredients:
    // hoeveelheidGram wordt altijd server-side omgerekend.
    ingredientId: uuid("ingredient_id").references(() => ingredients.id, {
      onDelete: "set null"
    }),
    ingredientHoeveelheid: real("ingredient_hoeveelheid"),
    ingredientEenheid: text("ingredient_eenheid").$type<IngredientUnitKey>(),
    ingredientHoeveelheidGram: real("ingredient_hoeveelheid_gram"),
    // Kort briefje bij dit vakje (bv. "extra pittig voor mij").
    notitie: text("notitie"),
    // Wie kookt dit -- verwijst naar een user, niet verplicht.
    kokUserId: text("kok_user_id").references(() => user.id, { onDelete: "set null" }),
    // Met hoeveel personen er bij dit vakje gegeten wordt (stapjes van 0,5),
    // voor de boodschappenlijst. null = standaard, zie slotPersonen() in
    // composables/useMealMoments.ts.
    personen: real("personen")
  },
  (t) => ({
    uniqSlot: unique().on(t.weekPlanId, t.dag, t.mealMoment)
  })
);

// Opgeslagen stand van de boodschappenlijst van één week, gedeeld door het
// huishouden. De lijst zelf wordt niet opgeslagen (die volgt altijd live uit
// het weekbord), alleen wat jullie ermee gedaan hebben:
// - uitgesloten: gerechten die deze week niet gekocht hoeven te worden,
//   als sleutel "r:<recipeId>" (recept) of "i:<ingredientId>" (los ingrediënt);
// - gekocht: afgevinkte items (op ingrediëntnaam, net als de lijst zelf);
// - basisNodig: basisvoorraad-items die op zijn en dus toch mee moeten.
export const shoppingLists = pgTable("shopping_lists", {
  id: uuid("id").defaultRandom().primaryKey(),
  weekPlanId: uuid("week_plan_id")
    .notNull()
    .unique()
    .references(() => weekPlans.id, { onDelete: "cascade" }),
  uitgesloten: text("uitgesloten").array().notNull().default([]),
  gekocht: text("gekocht").array().notNull().default([]),
  basisNodig: text("basis_nodig").array().notNull().default([]),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// --- relations (used for nested selects with db.query.*) -----------------

export const recipesRelations = relations(recipes, ({ many }) => ({
  ingredients: many(recipeIngredients, { relationName: "recipeIngredients" }),
  gebruiktIn: many(recipeIngredients, { relationName: "subRecipe" }),
  reactions: many(recipeReactions)
}));

export const recipeIngredientsRelations = relations(
  recipeIngredients,
  ({ one }) => ({
    recipe: one(recipes, {
      fields: [recipeIngredients.recipeId],
      references: [recipes.id],
      relationName: "recipeIngredients"
    }),
    subRecipe: one(recipes, {
      fields: [recipeIngredients.subRecipeId],
      references: [recipes.id],
      relationName: "subRecipe"
    }),
    ingredient: one(ingredients, {
      fields: [recipeIngredients.ingredientId],
      references: [ingredients.id]
    })
  })
);

export const recipeReactionsRelations = relations(recipeReactions, ({ one }) => ({
  recipe: one(recipes, {
    fields: [recipeReactions.recipeId],
    references: [recipes.id]
  })
}));

export const weekPlansRelations = relations(weekPlans, ({ many }) => ({
  slots: many(mealSlots)
}));

export const mealSlotsRelations = relations(mealSlots, ({ one }) => ({
  weekPlan: one(weekPlans, {
    fields: [mealSlots.weekPlanId],
    references: [weekPlans.id]
  }),
  recipe: one(recipes, {
    fields: [mealSlots.recipeId],
    references: [recipes.id]
  }),
  ingredient: one(ingredients, {
    fields: [mealSlots.ingredientId],
    references: [ingredients.id]
  })
}));
