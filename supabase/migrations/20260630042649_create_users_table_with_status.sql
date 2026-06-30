/*
# 학생/교수 사용자 관리 테이블 생성 (users)

## 개요
기존의 인메모리 users.ts 배열을 대체하는 Supabase 영구 저장소 테이블입니다.
학번(id), 이름, 역할, 비밀번호, 재학/졸업 상태를 관리합니다.

## 새 테이블

### `users`
- `id` (text, PRIMARY KEY): 학번 또는 교수 ID (예: '202601001', 'professor')
- `name` (text, NOT NULL): 이름
- `role` (text, NOT NULL): 역할 - 'professor' 또는 'student'
- `password` (text, NOT NULL): 비밀번호 (초기값 = 학번과 동일)
- `status` (text, NOT NULL, DEFAULT '재학'): 재학/졸업 상태 (소프트 삭제 지원)
- `created_at` (timestamptz): 등록 시각

## 초기 시드 데이터
- professor / 1234 (관리자 교수)
- 202601001 / pass01 (홍길동)
- 202601002 / pass02 (성춘향)

## 보안
- RLS 활성화
- 단일 테넌트 교육 앱이므로 anon/authenticated 모두 허용 (인메모리 auth 방식 유지)

## RPC 함수
- `reset_student_password(p_student_id text)`: 학생 비밀번호를 학번으로 초기화 (SECURITY DEFINER)

## 중요
- 졸업 처리는 DELETE가 아닌 status = '졸업' 업데이트로만 수행
- 과거 시험 기록(exam_results)은 user_id 참조이므로 데이터 무결성 보존
*/

CREATE TABLE IF NOT EXISTS users (
  id       text PRIMARY KEY,
  name     text NOT NULL,
  role     text NOT NULL CHECK (role IN ('professor', 'student')),
  password text NOT NULL,
  status   text NOT NULL DEFAULT '재학' CHECK (status IN ('재학', '졸업')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_select" ON users;
CREATE POLICY "users_select" ON users FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "users_insert" ON users;
CREATE POLICY "users_insert" ON users FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "users_update" ON users;
CREATE POLICY "users_update" ON users FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "users_delete" ON users;
CREATE POLICY "users_delete" ON users FOR DELETE
  TO anon, authenticated USING (true);

-- 초기 시드: 기존 샘플 계정 등록 (중복 무시)
INSERT INTO users (id, name, role, password, status) VALUES
  ('professor', '관리자 교수', 'professor', '1234',   '재학'),
  ('202601001', '홍길동',     'student',   'pass01',  '재학'),
  ('202601002', '성춘향',     'student',   'pass02',  '재학')
ON CONFLICT (id) DO NOTHING;

-- 비밀번호 초기화 RPC: 학생 비밀번호를 학번으로 재설정
CREATE OR REPLACE FUNCTION reset_student_password(p_student_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE users
  SET password = p_student_id
  WHERE id = p_student_id AND role = 'student';
END;
$$;
