ALTER TABLE meal_feedback ADD COLUMN IF NOT EXISTS day_name text DEFAULT '';
ALTER TABLE meal_feedback ADD COLUMN IF NOT EXISTS recipe_name text DEFAULT '';
ALTER TABLE meal_feedback ADD COLUMN IF NOT EXISTS feedback_tags jsonb DEFAULT '[]'::jsonb;
