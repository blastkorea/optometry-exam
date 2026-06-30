/*
# Create exam_results table

1. New Tables
   - `exam_results`
     - `id` (uuid, primary key, auto-generated)
     - `user_id` (text) — student's custom ID string (not Supabase auth.uid)
     - `user_name` (text) — display name
     - `exam_id` (text) — live exam ID or "self-{timestamp}" for self-study
     - `exam_name` (text) — human-readable exam name
     - `answers` (jsonb) — array of StudentAnswer objects
     - `total_score` (integer) — number of correct answers
     - `total_questions` (integer) — total question count
     - `percentage` (float8) — score percentage
     - `passed` (boolean) — whether 60% threshold + per-period thresholds were met
     - `period_results` (jsonb) — per-period breakdown
     - `question_ids` (jsonb) — ordered array of question IDs used in this exam
     - `is_live` (boolean) — true when result came from a professor-managed live exam
     - `submitted_at` (timestamptz) — when the exam was submitted

2. Security
   - Enable RLS on `exam_results`.
   - Open anon + authenticated CRUD since the app uses custom auth (not Supabase auth.uid).

3. Notes
   - Migrates exam results from localStorage to Supabase for durable, cross-device persistence.
   - The `is_live` flag controls whether students can self-delete their own record.
   - Live exam records may only be deleted by professors; self-study records may be deleted by students.
*/

CREATE TABLE IF NOT EXISTS exam_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  user_name text NOT NULL,
  exam_id text NOT NULL,
  exam_name text NOT NULL,
  answers jsonb NOT NULL DEFAULT '[]',
  total_score integer NOT NULL DEFAULT 0,
  total_questions integer NOT NULL DEFAULT 0,
  percentage float8 NOT NULL DEFAULT 0,
  passed boolean NOT NULL DEFAULT false,
  period_results jsonb NOT NULL DEFAULT '[]',
  question_ids jsonb NOT NULL DEFAULT '[]',
  is_live boolean NOT NULL DEFAULT false,
  submitted_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE exam_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_exam_results" ON exam_results;
CREATE POLICY "anon_select_exam_results" ON exam_results FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_exam_results" ON exam_results;
CREATE POLICY "anon_insert_exam_results" ON exam_results FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_exam_results" ON exam_results;
CREATE POLICY "anon_update_exam_results" ON exam_results FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_exam_results" ON exam_results;
CREATE POLICY "anon_delete_exam_results" ON exam_results FOR DELETE
TO anon, authenticated USING (true);
