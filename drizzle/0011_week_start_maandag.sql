-- Weken altijd onder de maandag opslaan.
--
-- isoDate() in composables/useWeek.ts rekende in UTC, waardoor maandag 00:00
-- Nederlandse tijd als de zondag ervóór werd opgeslagen. Daarnaast konden
-- weken via een ?week=-link onder een willekeurige dag ontstaan. Hier wordt
-- elke week naar de juiste maandag gezet: een zondag hoort bij de week erna
-- (dat bedoelde de oude code), elke andere dag bij de maandag van zijn eigen
-- week.
--
-- Vallen er zo meerdere weken van één huishouden op dezelfde maandag, dan
-- blijft de week met de meeste ingevulde vakjes bewaard; lege vakjes daarin
-- worden aangevuld vanuit de andere varianten, en een opgeslagen
-- boodschappenstand verhuist mee als de bewaarde week er nog geen heeft.
-- Daarna worden de overgebleven varianten verwijderd.
DO $$
DECLARE
  g record;
  bewaard uuid;
BEGIN
  CREATE TEMP TABLE wp_doel AS
  SELECT
    w.id,
    w.household_id,
    w.week_start,
    (w.week_start + CASE
        WHEN extract(isodow FROM w.week_start) = 7 THEN 1
        ELSE 1 - extract(isodow FROM w.week_start)::int
      END) AS doel,
    (SELECT count(*) FROM meal_slots s
      WHERE s.week_plan_id = w.id AND (s.recipe_id IS NOT NULL OR s.ingredient_id IS NOT NULL)) AS gevuld
  FROM week_plans w;

  FOR g IN
    SELECT household_id, doel FROM wp_doel GROUP BY household_id, doel HAVING count(*) > 1
  LOOP
    SELECT id INTO bewaard FROM wp_doel
    WHERE household_id = g.household_id AND doel = g.doel
    ORDER BY gevuld DESC, (week_start = doel) DESC, week_start
    LIMIT 1;

    UPDATE meal_slots k SET
      recipe_id = o.recipe_id,
      ingredient_id = o.ingredient_id,
      ingredient_hoeveelheid = o.ingredient_hoeveelheid,
      ingredient_eenheid = o.ingredient_eenheid,
      ingredient_hoeveelheid_gram = o.ingredient_hoeveelheid_gram,
      notitie = coalesce(k.notitie, o.notitie),
      kok_user_id = coalesce(k.kok_user_id, o.kok_user_id),
      personen = coalesce(k.personen, o.personen)
    FROM meal_slots o
    JOIN wp_doel od ON od.id = o.week_plan_id
    WHERE k.week_plan_id = bewaard
      AND od.household_id = g.household_id AND od.doel = g.doel AND od.id <> bewaard
      AND o.dag = k.dag AND o.meal_moment = k.meal_moment
      AND k.recipe_id IS NULL AND k.ingredient_id IS NULL
      AND (o.recipe_id IS NOT NULL OR o.ingredient_id IS NOT NULL);

    IF NOT EXISTS (SELECT 1 FROM shopping_lists WHERE week_plan_id = bewaard) THEN
      UPDATE shopping_lists SET week_plan_id = bewaard
      WHERE id = (
        SELECT l.id FROM shopping_lists l
        JOIN wp_doel od ON od.id = l.week_plan_id
        WHERE od.household_id = g.household_id AND od.doel = g.doel AND od.id <> bewaard
        ORDER BY l.updated_at DESC
        LIMIT 1
      );
    END IF;

    -- Slots en boodschappenstand van de varianten gaan mee via ON DELETE CASCADE.
    DELETE FROM week_plans
    WHERE id IN (SELECT id FROM wp_doel WHERE household_id = g.household_id AND doel = g.doel AND id <> bewaard);
  END LOOP;

  -- Per huishouden staat er nu nog maar één week per maandag, dus dit botst
  -- niet met de unique-constraint (household_id, week_start).
  UPDATE week_plans w SET week_start = d.doel
  FROM wp_doel d
  WHERE d.id = w.id AND w.week_start <> d.doel;

  DROP TABLE wp_doel;
END $$;
