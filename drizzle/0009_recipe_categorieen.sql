-- Een recept kan nu bij meerdere eetmomenten horen (bv. lunch en diner):
-- de losse "categorie" wordt een lijst "categorieen", met de bestaande
-- categorie als enige waarde.
ALTER TABLE "recipes" ADD COLUMN "categorieen" text[] DEFAULT '{"diner"}' NOT NULL;--> statement-breakpoint
UPDATE "recipes" SET "categorieen" = ARRAY["categorie"];--> statement-breakpoint
ALTER TABLE "recipes" DROP COLUMN "categorie";
