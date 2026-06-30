/*
# Question Bank System Tables

## Summary
Creates the persistent question bank and live exam management tables.

## New Tables
1. `questions` - Stores all exam questions with full metadata
   - id (text, primary key)
   - source (text, nullable) - e.g. "2024년 국가고시 기출"
   - exam_period (integer 1-3)
   - subject (text)
   - chapter (text, nullable)
   - question_number (integer)
   - question (text)
   - options (jsonb) - array of 5 strings
   - correct_answer (integer 0-4)
   - explanation (text)
   - image_url (text, nullable) - base64 data URI or external URL
   - created_at, updated_at

2. `live_exams` - Persists live exam sessions
   - id (text, primary key)
   - name, exam_period, start_time, duration_minutes, created_by
   - question_ids (jsonb) - array of question IDs selected for this exam
   - inline_questions (jsonb) - directly-authored questions not in bank
   - participants (jsonb), status
   - created_at

## Security
- RLS enabled on both tables
- Public read/write (anon + authenticated) - single-tenant app, no user isolation needed
*/

CREATE TABLE IF NOT EXISTS questions (
  id text PRIMARY KEY,
  source text,
  exam_period integer NOT NULL CHECK (exam_period IN (1, 2, 3)),
  subject text NOT NULL,
  chapter text,
  question_number integer NOT NULL DEFAULT 1,
  question text NOT NULL,
  options jsonb NOT NULL,
  correct_answer integer NOT NULL CHECK (correct_answer >= 0 AND correct_answer <= 4),
  explanation text NOT NULL DEFAULT '',
  image_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS live_exams (
  id text PRIMARY KEY,
  name text NOT NULL,
  exam_period text NOT NULL DEFAULT 'all',
  start_time text NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 60,
  created_by text NOT NULL,
  question_ids jsonb DEFAULT '[]'::jsonb,
  inline_questions jsonb DEFAULT '[]'::jsonb,
  participants jsonb DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'waiting',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE live_exams ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_questions" ON questions;
CREATE POLICY "anon_select_questions" ON questions FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_questions" ON questions;
CREATE POLICY "anon_insert_questions" ON questions FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_questions" ON questions;
CREATE POLICY "anon_update_questions" ON questions FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_questions" ON questions;
CREATE POLICY "anon_delete_questions" ON questions FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_live_exams" ON live_exams;
CREATE POLICY "anon_select_live_exams" ON live_exams FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_live_exams" ON live_exams;
CREATE POLICY "anon_insert_live_exams" ON live_exams FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_live_exams" ON live_exams;
CREATE POLICY "anon_update_live_exams" ON live_exams FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_live_exams" ON live_exams;
CREATE POLICY "anon_delete_live_exams" ON live_exams FOR DELETE TO anon, authenticated USING (true);
