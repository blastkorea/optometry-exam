/*
# users 테이블에 department(소속) 컬럼 추가

## 개요
학생 관리 고도화를 위해 소속(학급, 반, 학년 등) 정보를 저장하는 컬럼을 추가합니다.

## 변경 사항
### `users` 테이블 수정
- `department` (text, nullable): 소속 정보 (예: '3학년 1반', '안경광학과 26학번')
  - NULL 허용: 교수 계정 또는 소속 미입력 시 NULL

## 중요
- 기존 데이터(NULL)는 그대로 유지됩니다.
- 스키마 변경만 수행하며 기존 행은 삭제되지 않습니다.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'department'
  ) THEN
    ALTER TABLE users ADD COLUMN department text;
  END IF;
END $$;
