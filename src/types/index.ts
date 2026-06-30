export type UserRole = 'professor' | 'student';
export type UserStatus = '재학' | '졸업';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  password: string;
  status?: UserStatus;
  department?: string;
}

export interface Question {
  id: string;
  source?: string;
  examPeriod: 1 | 2 | 3;
  subject: string;
  chapter?: string;
  questionNumber: number;
  question: string;
  options: [string, string, string, string, string];
  correctAnswer: number;
  explanation: string;
  imageUrl?: string;
  // Visibility / grading overrides
  isHidden?: boolean;   // true → hidden from student self-study (live-exam draft)
  allCorrect?: boolean; // true → award full credit regardless of answer
  excluded?: boolean;   // true → exclude from score calculation entirely
}

export interface ExamPeriodInfo {
  period: number;
  title: string;
  totalQuestions: number;
  durationMinutes: number;
  subjects: SubjectInfo[];
}

export interface SubjectInfo {
  name: string;
  questionCount: number;
  chapters?: ChapterInfo[];
}

export interface ChapterInfo {
  name: string;
  questionCount: number;
}

export interface StudentAnswer {
  questionId: string;
  selectedAnswer: number | null;
  isCorrect?: boolean;
}

export interface ExamResult {
  id?: string;       // Supabase UUID — present after DB save
  isLive?: boolean;  // true = professor-managed live exam; false = self-study
  userId: string;
  userName: string;
  examId: string;
  examName: string;
  answers: StudentAnswer[];
  totalScore: number;
  totalQuestions: number;
  percentage: number;
  passed: boolean;
  periodResults: PeriodResult[];
  submittedAt: string;
  questionIds?: string[];
}

export interface PeriodResult {
  period: number;
  correctCount: number;
  totalQuestions: number;
  percentage: number;
  failed: boolean;
}

export interface LiveExam {
  id: string;
  entryCode: string;   // 4-digit student entry code, e.g. "2584"
  name: string;
  examPeriod: 1 | 2 | 3 | 'all' | 'custom';
  startTime: string;
  durationMinutes: number;
  createdBy: string;
  participants: string[];
  status: 'waiting' | 'in-progress' | 'completed';
  questionIds?: string[];
  inlineQuestions?: Question[];
  source?: string;
}
