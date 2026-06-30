/*
# Extend live_exams with entry_code; add exam_participants table

## Changes

### live_exams (existing table — no columns dropped, data-safe)
- Adds `entry_code` text column (4-digit code, default '0000' for any existing rows)
- Sets DEFAULT on `id` to auto-generate UUID strings for new INSERT statements
- Creates partial unique index on `entry_code` for non-completed exams (allows
  code reuse once an exam is completed/deleted)

### exam_participants (new table)
- `id`           uuid PK (auto-generated)
- `exam_id`      text FK → live_exams.id CASCADE DELETE
- `student_id`   text — student login ID / 학번
- `student_name` text — display name
- `joined_at`    timestamptz
- UNIQUE(exam_id, student_id) — prevents double registration

## Security
Open RLS (`TO anon, authenticated USING (true)`) for both tables because the app
uses a custom login system, not Supabase Auth. All client requests run as `anon`.
*/

-- ── Extend existing live_exams table ─────────────────────────────────────────

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'live_exams'
      AND column_name = 'entry_code'
  ) THEN
    ALTER TABLE live_exams ADD COLUMN entry_code text NOT NULL DEFAULT '0000';
  END IF;
END $$;

-- Let new rows auto-generate a text UUID if no id is supplied
ALTER TABLE live_exams ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;

-- Partial unique index: same 4-digit code cannot be used by two active exams.
-- Completed exams free their code for potential reuse.
CREATE UNIQUE INDEX IF NOT EXISTS idx_live_exams_active_entry_code
  ON live_exams(entry_code)
  WHERE status <> 'completed';

-- ── New exam_participants table ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS exam_participants (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id      text        NOT NULL REFERENCES live_exams(id) ON DELETE CASCADE,
  student_id   text        NOT NULL,
  student_name text        NOT NULL,
  joined_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE(exam_id, student_id)
);

-- ── RLS ───────────────────────────────────────────────────────────────────────

ALTER TABLE live_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_participants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_live_exams" ON live_exams;
CREATE POLICY "anon_select_live_exams" ON live_exams FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_live_exams" ON live_exams;
CREATE POLICY "anon_insert_live_exams" ON live_exams FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_live_exams" ON live_exams;
CREATE POLICY "anon_update_live_exams" ON live_exams FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_live_exams" ON live_exams;
CREATE POLICY "anon_delete_live_exams" ON live_exams FOR DELETE
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_exam_participants" ON exam_participants;
CREATE POLICY "anon_select_exam_participants" ON exam_participants FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_exam_participants" ON exam_participants;
CREATE POLICY "anon_insert_exam_participants" ON exam_participants FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_exam_participants" ON exam_participants;
CREATE POLICY "anon_delete_exam_participants" ON exam_participants FOR DELETE
  TO anon, authenticated USING (true);
