export interface SubjectMapping {
  subject: string;
  chapter: string;
}

interface RangeRule {
  from: number;
  to: number;
  subject: string;
  chapter: string;
}

const PERIOD_1_RULES: RangeRule[] = [
  { from: 1,  to: 13,  subject: '시광학 이론', chapter: '시기해부학' },
  { from: 14, to: 27,  subject: '시광학 이론', chapter: '시기생리학' },
  { from: 28, to: 40,  subject: '시광학 이론', chapter: '안질환' },
  { from: 41, to: 50,  subject: '시광학 이론', chapter: '안경재료학' },
  { from: 51, to: 68,  subject: '시광학 이론', chapter: '안경광학' },
  { from: 69, to: 80,  subject: '시광학 이론', chapter: '기하광학' },
  { from: 81, to: 85,  subject: '시광학 이론', chapter: '물리광학' },
];

const PERIOD_2_RULES: RangeRule[] = [
  { from: 1,   to: 20,  subject: '의료관계법규', chapter: '의료관계법규' },
  { from: 21,  to: 50,  subject: '시광학 응용',  chapter: '안경조제 및 가공' },
  { from: 51,  to: 70,  subject: '시광학 응용',  chapter: '굴절검사' },
  { from: 71,  to: 80,  subject: '시광학 응용',  chapter: '시기능검사' },
  { from: 81,  to: 100, subject: '시광학 응용',  chapter: '콘택트렌즈' },
  { from: 101, to: 105, subject: '시광학 응용',  chapter: '안광학기기' },
];

const PERIOD_3_RULES: RangeRule[] = [
  { from: 1,  to: 24, subject: '실기시험', chapter: '조제 가공 실무' },
  { from: 25, to: 36, subject: '실기시험', chapter: '굴절 검사 실무' },
  { from: 37, to: 41, subject: '실기시험', chapter: '시기능 검사 실무' },
  { from: 42, to: 48, subject: '실기시험', chapter: '콘택트렌즈 실무' },
  { from: 49, to: 60, subject: '실기시험', chapter: '안경 상품 지식' },
];

const RULES: Record<1 | 2 | 3, RangeRule[]> = {
  1: PERIOD_1_RULES,
  2: PERIOD_2_RULES,
  3: PERIOD_3_RULES,
};

export const MAX_QUESTION: Record<1 | 2 | 3, number> = {
  1: 85,
  2: 105,
  3: 60,
};

/**
 * Returns the subject and chapter for a given exam period and question number.
 * Returns null if the question number is out of range for that period.
 */
export function mapNationalExamQuestion(
  period: 1 | 2 | 3,
  questionNum: number,
): SubjectMapping | null {
  const rules = RULES[period];
  const rule = rules.find(r => questionNum >= r.from && questionNum <= r.to);
  if (!rule) return null;
  return { subject: rule.subject, chapter: rule.chapter };
}

export function isOutOfRange(period: 1 | 2 | 3, questionNum: number): boolean {
  return questionNum < 1 || questionNum > MAX_QUESTION[period];
}
