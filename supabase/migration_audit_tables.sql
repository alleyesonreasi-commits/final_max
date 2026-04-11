-- Health logs table
CREATE TABLE IF NOT EXISTS health_logs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  family_id uuid NOT NULL,
  member_id uuid NOT NULL,
  log_date date NOT NULL DEFAULT CURRENT_DATE,
  weight_kg numeric(5,2),
  blood_sugar numeric(6,2),
  blood_pressure_systolic integer,
  blood_pressure_diastolic integer,
  symptoms text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_health_logs_family ON health_logs(family_id, log_date DESC);

-- Nutrition logs table
CREATE TABLE IF NOT EXISTS nutrition_logs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  family_id uuid NOT NULL,
  member_id uuid NOT NULL,
  log_date date NOT NULL DEFAULT CURRENT_DATE,
  meal_type text DEFAULT 'snack',
  food_description text NOT NULL,
  calories integer DEFAULT 0,
  protein_g numeric(6,2) DEFAULT 0,
  carbs_g numeric(6,2) DEFAULT 0,
  fat_g numeric(6,2) DEFAULT 0,
  source text DEFAULT 'manual',
  created_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nutrition_logs_family ON nutrition_logs(family_id, log_date DESC);

-- Leftover items table
CREATE TABLE IF NOT EXISTS leftover_items (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  family_id uuid NOT NULL,
  ingredient_name text NOT NULL,
  quantity_estimate text DEFAULT '',
  notes text DEFAULT '',
  logged_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_up boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
-- If table already exists, add notes column
ALTER TABLE leftover_items ADD COLUMN IF NOT EXISTS notes text DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_leftovers_family ON leftover_items(family_id, expires_at);

-- Meal feedback table
CREATE TABLE IF NOT EXISTS meal_feedback (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  family_id uuid REFERENCES families(id) ON DELETE CASCADE NOT NULL,
  meal_plan_id uuid REFERENCES meal_plans(id) ON DELETE CASCADE NOT NULL,
  day_index integer NOT NULL,
  day_name text DEFAULT '',
  meal_type text NOT NULL,
  recipe_name text DEFAULT '',
  rating integer CHECK (rating >= 1 AND rating <= 5),
  feedback_tags jsonb DEFAULT '[]'::jsonb,
  liked boolean,
  skip_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(family_id, meal_plan_id, day_index, meal_type)
);
CREATE INDEX IF NOT EXISTS idx_meal_feedback_plan ON meal_feedback(meal_plan_id);
ALTER TABLE meal_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "feedback_select" ON meal_feedback FOR SELECT USING (auth.uid() = (SELECT user_id FROM families WHERE id = family_id));
CREATE POLICY "feedback_insert" ON meal_feedback FOR INSERT WITH CHECK (auth.uid() = (SELECT user_id FROM families WHERE id = family_id));
CREATE POLICY "feedback_update" ON meal_feedback FOR UPDATE USING (auth.uid() = (SELECT user_id FROM families WHERE id = family_id));
