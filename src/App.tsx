import React, { useState, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ExamProvider, useExam } from './context/ExamContext';
import { LoginPage } from './components/LoginPage';
import { StudentDashboard } from './components/StudentDashboard';
import { ProfessorDashboard } from './components/ProfessorDashboard';
import { ExamContainer } from './components/ExamContainer';
import { ResultAnalysis } from './components/ResultAnalysis';
import { SubjectSelection } from './components/SubjectSelection';
import { LiveExamLobby } from './components/LiveExamLobby';
import { User, Question, LiveExam, ExamPeriodInfo, ExamResult, PeriodResult } from './types';
import { examPeriods } from './data/questions';
import { useQuestions } from './hooks/useQuestions';
import { shuffle } from './utils/shuffle';

type AppView =
  | 'login'
  | 'student-dashboard'
  | 'professor-dashboard'
  | 'exam'
  | 'results'
  | 'review'
  | 'subject-selection'
  | 'live-exam-lobby';

// Flexible string normalizer for matching
const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

function buildExamResult(
  user: User,
  examId: string,
  examName: string,
  questions: Question[],
  answers: Map<number, number | null>,
): ExamResult {
  let totalCorrect = 0;
  const periodBuckets: Record<number, { correct: number; total: number }> = {
    1: { correct: 0, total: 0 },
    2: { correct: 0, total: 0 },
    3: { correct: 0, total: 0 },
  };

  const studentAnswers = questions.map((q, idx) => {
    const selected = answers.get(idx) ?? null;
    // excluded → don't count toward score
    if (q.excluded) {
      return { questionId: q.id, selectedAnswer: selected, isCorrect: false };
    }
    // allCorrect → always award credit regardless of selection
    const isCorrect = q.allCorrect ? true : selected === q.correctAnswer;
    if (isCorrect) {
      totalCorrect++;
      if (periodBuckets[q.examPeriod]) periodBuckets[q.examPeriod].correct++;
    }
    if (periodBuckets[q.examPeriod]) periodBuckets[q.examPeriod].total++;
    return { questionId: q.id, selectedAnswer: selected, isCorrect };
  });

  const totalQuestions = questions.length;
  const percentage = totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0;

  const periodResults: PeriodResult[] = [1, 2, 3].map(p => {
    const b = periodBuckets[p];
    const pct = b.total > 0 ? (b.correct / b.total) * 100 : 0;
    return { period: p, correctCount: b.correct, totalQuestions: b.total, percentage: pct, failed: b.total > 0 && pct < 40 };
  });

  const passed = percentage >= 60 && !periodResults.some(p => p.failed && p.totalQuestions > 0);

  return {
    userId: user.id,
    userName: user.name,
    examId,
    examName,
    answers: studentAnswers,
    totalScore: totalCorrect,
    totalQuestions,
    percentage,
    passed,
    periodResults,
    submittedAt: new Date().toISOString(),
    questionIds: questions.map(q => q.id),
  };
}

function AppContent() {
  const { user, isAuthenticated } = useAuth();
  const { saveExamResult, deleteExamResult, examResults } = useExam();
  const { questions: bankQuestions } = useQuestions();

  const [view, setView] = useState<AppView>('login');
  const [selectedQuestions, setSelectedQuestions] = useState<Question[]>([]);
  const [selectedPeriodInfo, setSelectedPeriodInfo] = useState<ExamPeriodInfo | null>(null);
  const [examAnswers, setExamAnswers] = useState<Map<number, number | null>>(new Map());
  const [examName, setExamName] = useState('');
  const [currentLiveExam, setCurrentLiveExam] = useState<LiveExam | null>(null);
  const [reviewResult, setReviewResult] = useState<ExamResult | null>(null);
  // Tracks whether subject-selection was opened from self-study or subject-mock mode
  const [studyMode, setStudyMode] = useState<'self-study' | 'subject-mock'>('subject-mock');

  React.useEffect(() => {
    if (isAuthenticated && view === 'login') {
      setView(user?.role === 'professor' ? 'professor-dashboard' : 'student-dashboard');
    } else if (!isAuthenticated) {
      setView('login');
    }
  }, [isAuthenticated, user, view]);

  // ── Question resolution helpers ─────────────────────────────────────────────

  const resolveQuestionsBySubjectChapter = useCallback(
    (period: number, subject: string, chapter?: string): Question[] => {
      const visible = bankQuestions.filter(q => !q.isHidden);
      // Pass 1: exact match
      let qs = visible.filter(q => {
        if (q.examPeriod !== period) return false;
        const subjectMatch = norm(q.subject) === norm(subject);
        if (!chapter) return subjectMatch;
        return subjectMatch && norm(q.chapter ?? '') === norm(chapter);
      });

      // Pass 2: looser — chapter field checked against subject arg
      if (qs.length === 0) {
        qs = visible.filter(q => {
          if (q.examPeriod !== period) return false;
          if (chapter) {
            return (
              (norm(q.subject) === norm(subject) || norm(q.chapter ?? '') === norm(subject)) &&
              norm(q.chapter ?? '') === norm(chapter)
            );
          }
          return norm(q.subject) === norm(subject) || norm(q.chapter ?? '') === norm(subject);
        });
      }

      // Pass 3: partial include search
      if (qs.length === 0) {
        const needle = norm(chapter ?? subject);
        qs = visible.filter(
          q =>
            q.examPeriod === period &&
            (norm(q.subject).includes(needle) || norm(q.chapter ?? '').includes(needle)),
        );
      }

      return qs;
    },
    [bankQuestions],
  );

  // ── Mode selection (student dashboard) ─────────────────────────────────────

  const handleSelectMode = useCallback(
    (mode: 'self-study' | 'live-exam', period?: number | 'all' | 'subject') => {
      if (mode === 'live-exam') { setView('live-exam-lobby'); return; }

      // No period → go to subject selection in self-study mode
      if (period === 'subject' || period === undefined) {
        setStudyMode('self-study');
        setView('subject-selection');
        return;
      }

      const visible = bankQuestions.filter(q => !q.isHidden);

      let qs: Question[];
      if (period === 'all') {
        // Sample up to totalQuestions per period, combine, then shuffle
        qs = shuffle(
          [1, 2, 3].flatMap(p => {
            const pInfo = examPeriods.find(ep => ep.period === p);
            const pool = visible.filter(q => q.examPeriod === p);
            const n = Math.min(pInfo?.totalQuestions ?? pool.length, pool.length);
            return shuffle(pool).slice(0, n);
          }),
        );
        setSelectedPeriodInfo(null);
        setExamName('전체 모의고사');
      } else {
        const pInfo = examPeriods.find(ep => ep.period === period);
        const pool = visible.filter(q => q.examPeriod === period);
        const n = Math.min(pInfo?.totalQuestions ?? pool.length, pool.length);
        qs = shuffle(pool).slice(0, n);
        setSelectedPeriodInfo(pInfo || null);
        setExamName(pInfo?.title ? `${pInfo.title} 모의고사` : `${period}교시 모의고사`);
      }

      setSelectedQuestions(qs);
      setView('exam');
    },
    [bankQuestions],
  );

  const handleSelectSubject = useCallback(
    (period: number, subject: string, chapter?: string) => {
      const pool = resolveQuestionsBySubjectChapter(period, subject, chapter);
      const periodInfo = examPeriods.find(p => p.period === period);
      const name = chapter ? `${subject} · ${chapter}` : `${subject} 모의고사`;

      let qs: Question[];

      if (studyMode === 'self-study') {
        // Pure random shuffle — all available questions
        qs = shuffle(pool);
      } else {
        // Subject-mock: wrong-answer-first sampling
        const wrongIds = new Set(
          examResults
            .filter(r => r.userId === user?.id)
            .flatMap(r => r.answers)
            .filter(a => a.isCorrect === false)
            .map(a => a.questionId),
        );
        const subjectInfo = periodInfo?.subjects.find(s => s.name === subject);
        // Target count: stated questionCount or all available if DB is smaller
        const target = Math.min(subjectInfo?.questionCount ?? pool.length, pool.length);
        const wrongPool = shuffle(pool.filter(q => wrongIds.has(q.id)));
        const otherPool = shuffle(pool.filter(q => !wrongIds.has(q.id)));
        const takenWrong = wrongPool.slice(0, target);
        const takenOther = otherPool.slice(0, Math.max(0, target - takenWrong.length));
        qs = shuffle([...takenWrong, ...takenOther]);
      }

      setSelectedQuestions(qs);
      setSelectedPeriodInfo(periodInfo || null);
      setExamName(name);
      setView('exam');
    },
    [studyMode, examResults, user, resolveQuestionsBySubjectChapter],
  );

  // ── Exam complete ────────────────────────────────────────────────────────────

  const handleExamComplete = useCallback(
    (answers: Map<number, number | null>) => {
      setExamAnswers(answers);

      if (user) {
        const isLive = !!currentLiveExam;
        const examId = currentLiveExam?.id ?? `self-${Date.now()}`;
        const result = buildExamResult(user, examId, examName || '모의고사', selectedQuestions, answers);
        saveExamResult({ ...result, isLive });
      }

      setView('results');
    },
    [user, currentLiveExam, examName, selectedQuestions, saveExamResult],
  );

  // ── Live exam join ───────────────────────────────────────────────────────────

  const handleJoinExam = useCallback(
    (exam: LiveExam) => {
      let qs: Question[];

      // Prefer explicit question IDs (covers all 4 creation types)
      // Sort by the professor's original questionIds order to preserve shuffle
      if (exam.questionIds && exam.questionIds.length > 0) {
        const idIndex = new Map(exam.questionIds.map((id, i) => [id, i]));
        qs = bankQuestions
          .filter(q => idIndex.has(q.id))
          .sort((a, b) => (idIndex.get(a.id) ?? 0) - (idIndex.get(b.id) ?? 0));
        // fallback to source if IDs resolve to nothing
        if (qs.length === 0 && exam.source) {
          qs = bankQuestions.filter(q => q.source === exam.source);
        }
      } else if (exam.source) {
        // Source-based filter for single-subject AI-parsed exams
        qs = bankQuestions.filter(q => q.source === exam.source);
      } else if (exam.examPeriod === 'all') {
        qs = [...bankQuestions];
      } else if (exam.examPeriod === 'custom') {
        qs = [...bankQuestions]; // fallback: all questions
      } else {
        qs = bankQuestions.filter(q => q.examPeriod === exam.examPeriod);
      }

      // Append any inline questions that aren't already in the set
      if (exam.inlineQuestions?.length) {
        const existing = new Set(qs.map(q => q.id));
        qs = [...qs, ...exam.inlineQuestions.filter(q => !existing.has(q.id))];
      }

      const periodInfo =
        typeof exam.examPeriod === 'number'
          ? examPeriods.find(p => p.period === exam.examPeriod)
          : null;

      setSelectedQuestions(qs);
      setSelectedPeriodInfo(periodInfo || null);
      setExamName(exam.name);
      setCurrentLiveExam(exam);
      setView('exam');
    },
    [bankQuestions],
  );

  // ── Review past result ──────────────────────────────────────────────────────

  const handleReviewResult = useCallback(
    (result: ExamResult) => {
      // Reconstruct questions from bank using stored questionIds
      const ids = result.questionIds ?? [];
      const idIndex = new Map(ids.map((id, i) => [id, i]));
      const qs = bankQuestions
        .filter(q => idIndex.has(q.id))
        .sort((a, b) => (idIndex.get(a.id) ?? 0) - (idIndex.get(b.id) ?? 0));

      // Reconstruct answers Map<index, selectedAnswer>
      const answerMap = new Map<number, number | null>();
      result.answers.forEach(a => {
        const idx = ids.indexOf(a.questionId);
        if (idx >= 0) answerMap.set(idx, a.selectedAnswer);
      });
      // Fill gaps with null
      qs.forEach((_, i) => { if (!answerMap.has(i)) answerMap.set(i, null); });

      setSelectedQuestions(qs);
      setExamAnswers(answerMap);
      setExamName(result.examName);
      setReviewResult(result);
      setView('review');
    },
    [bankQuestions],
  );

  // ── Back navigation ──────────────────────────────────────────────────────────

  const handleBackToDashboard = useCallback(() => {
    setExamAnswers(new Map());
    setSelectedQuestions([]);
    setSelectedPeriodInfo(null);
    setExamName('');
    setCurrentLiveExam(null);
    setReviewResult(null);
    setView(user?.role === 'professor' ? 'professor-dashboard' : 'student-dashboard');
  }, [user]);

  if (!isAuthenticated) return <LoginPage />;

  // Student's own results, sorted newest first
  const myResults = examResults
    .filter(r => r.userId === user?.id)
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

  return (
    <>
      {view === 'student-dashboard' && user && (
        <StudentDashboard
          onSelectMode={handleSelectMode}
          onSelectSubject={() => { setStudyMode('subject-mock'); setView('subject-selection'); }}
          examResults={myResults}
          onReviewResult={handleReviewResult}
          onDeleteResult={deleteExamResult}
        />
      )}

      {view === 'professor-dashboard' && user && <ProfessorDashboard />}

      {view === 'exam' && user && (
        <ExamContainer
          questions={selectedQuestions}
          periodInfo={selectedPeriodInfo}
          onComplete={handleExamComplete}
          user={user}
          examName={examName}
        />
      )}

      {(view === 'results' || view === 'review') && user && (
        <ResultAnalysis
          questions={selectedQuestions}
          answers={examAnswers}
          onExit={handleBackToDashboard}
          user={user}
          examName={examName}
          isReviewMode={view === 'review'}
        />
      )}

      {view === 'subject-selection' && (
        <SubjectSelection
          mode={studyMode}
          onSelectSubject={handleSelectSubject}
          onBack={handleBackToDashboard}
        />
      )}

      {view === 'live-exam-lobby' && (
        <LiveExamLobby
          onJoinExam={handleJoinExam}
          onBack={handleBackToDashboard}
        />
      )}
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <ExamProvider>
        <AppContent />
      </ExamProvider>
    </AuthProvider>
  );
}

export default App;
