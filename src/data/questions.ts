import { Question, ExamPeriodInfo } from '../types';

export const examPeriods: ExamPeriodInfo[] = [
  {
    period: 1,
    title: '1교시: 시광학 이론',
    totalQuestions: 85,
    durationMinutes: 75,
    subjects: [
      {
        name: '시광학 이론',
        questionCount: 85,
        chapters: [
          { name: '시기해부학', questionCount: 13 },
          { name: '시기생리학', questionCount: 14 },
          { name: '안질환', questionCount: 13 },
          { name: '안경재료학', questionCount: 10 },
          { name: '안경광학', questionCount: 18 },
          { name: '기하광학', questionCount: 12 },
          { name: '물리광학', questionCount: 5 },
        ],
      },
    ],
  },
  {
    period: 2,
    title: '2교시: 의료관계법규 및 시광학 응용',
    totalQuestions: 105,
    durationMinutes: 90,
    subjects: [
      {
        name: '의료관계법규',
        questionCount: 20,
        chapters: [
          { name: '의료관계법규', questionCount: 20 },
        ],
      },
      {
        name: '시광학 응용',
        questionCount: 85,
        chapters: [
          { name: '안경조제 및 가공', questionCount: 30 },
          { name: '굴절검사', questionCount: 20 },
          { name: '시기능검사', questionCount: 10 },
          { name: '콘택트렌즈', questionCount: 20 },
          { name: '안광학기기', questionCount: 5 },
        ],
      },
    ],
  },
  {
    period: 3,
    title: '3교시: 실기시험',
    totalQuestions: 60,
    durationMinutes: 60,
    subjects: [
      {
        name: '실기시험',
        questionCount: 60,
        chapters: [
          { name: '조제 가공 실무', questionCount: 24 },
          { name: '굴절 검사 실무', questionCount: 12 },
          { name: '시기능 검사 실무', questionCount: 5 },
          { name: '콘택트렌즈 실무', questionCount: 7 },
          { name: '안경 상품 지식', questionCount: 12 },
        ],
      },
    ],
  },
];

export const sampleQuestions: Question[] = [];

export const getQuestionsByPeriod = (period: number): Question[] => {
  return sampleQuestions.filter(q => q.examPeriod === period);
};

export const getQuestionsBySubject = (period: number, subject: string): Question[] => {
  return sampleQuestions.filter(q => q.examPeriod === period && q.subject === subject);
};

export const getQuestionsByChapter = (period: number, subject: string, chapter: string): Question[] => {
  return sampleQuestions.filter(q => q.examPeriod === period && q.subject === subject && q.chapter === chapter);
};

export const getChaptersBySubject = (period: number, subject: string) => {
  const periodInfo = examPeriods.find(p => p.period === period);
  const subjectInfo = periodInfo?.subjects.find(s => s.name === subject);
  return subjectInfo?.chapters || [];
};

export const getAllQuestions = (): Question[] => {
  return sampleQuestions;
};

export const getQuestionsForExam = (
  period: number | 'all',
  subjects?: string[]
): Question[] => {
  if (period === 'all') {
    return sampleQuestions;
  }

  const periodQuestions = getQuestionsByPeriod(period);

  if (subjects && subjects.length > 0) {
    return periodQuestions.filter(q => subjects.includes(q.subject));
  }

  return periodQuestions;
};

export let questionBank: Question[] = [...sampleQuestions];

export const addQuestion = (question: Question): void => {
  questionBank.push(question);
};

export const getQuestionBank = (): Question[] => {
  return questionBank;
};

export const setQuestionBank = (questions: Question[]): void => {
  questionBank = questions;
};
