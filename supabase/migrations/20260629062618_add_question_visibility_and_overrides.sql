-- Add is_hidden for draft/live-exam questions (hidden from student self-study)
ALTER TABLE questions
  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS all_correct boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS excluded boolean NOT NULL DEFAULT false;

-- Add source to live_exams for source-based question lookup
ALTER TABLE live_exams
  ADD COLUMN IF NOT EXISTS source text;
