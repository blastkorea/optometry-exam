import React, { createContext, useContext, useState, useCallback, ReactNode, useEffect } from 'react';
import { LiveExam, ExamResult, Question } from '../types';
import { supabase } from '../lib/supabase';

// ── DB row types ──────────────────────────────────────────────────────────────

type LiveExamRow = {
  id: string;
  entry_code: string;
  name: string;
  exam_period: string;
  duration_minutes: number;
  question_ids: string[] | null;
  inline_questions: Question[] | null;
  status: 'waiting' | 'in-progress' | 'completed';
  created_by: string;
  start_time: string | null;
  created_at: string;
};

type ResultRow = {
  id: string;
  user_id: string;
  user_name: string;
  exam_id: string;
  exam_name: string;
  answers: ExamResult['answers'];
  total_score: number;
  total_questions: number;
  percentage: number;
  passed: boolean;
  period_results: ExamResult['periodResults'];
  question_ids: string[];
  is_live: boolean;
  submitted_at: string;
};

function rowToLiveExam(row: LiveExamRow, participantIds: string[] = []): LiveExam {
  const ep = row.exam_period;
  const examPeriod = (ep === '1' ? 1 : ep === '2' ? 2 : ep === '3' ? 3 : ep) as LiveExam['examPeriod'];
  const inlineQs = row.inline_questions as Question[] | null;
  return {
    id: row.id,
    entryCode: row.entry_code,
    name: row.name,
    examPeriod,
    startTime: row.start_time ?? row.created_at ?? new Date().toISOString(),
    durationMinutes: row.duration_minutes,
    createdBy: row.created_by,
    participants: participantIds,
    status: row.status,
    questionIds: (row.question_ids as string[]) ?? [],
    inlineQuestions: inlineQs && inlineQs.length > 0 ? inlineQs : undefined,
  };
}

function rowToResult(row: ResultRow): ExamResult {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    examId: row.exam_id,
    examName: row.exam_name,
    answers: row.answers,
    totalScore: row.total_score,
    totalQuestions: row.total_questions,
    percentage: row.percentage,
    passed: row.passed,
    periodResults: row.period_results,
    questionIds: row.question_ids,
    isLive: row.is_live,
    submittedAt: row.submitted_at,
  };
}

// ── Context type ──────────────────────────────────────────────────────────────

interface ExamContextType {
  liveExams: LiveExam[];
  examResults: ExamResult[];
  currentExamId: string | null;
  createLiveExam: (
    exam: Omit<LiveExam, 'id' | 'entryCode' | 'participants' | 'status'>,
  ) => Promise<{ id: string; entryCode: string }>;
  joinExamByEntryCode: (
    code: string,
    studentId: string,
    studentName: string,
  ) => Promise<LiveExam | null>;
  startExam: (examId: string) => void;
  endExam: (examId: string) => void;
  deleteExam: (examId: string) => void;
  saveExamResult: (result: ExamResult) => Promise<void>;
  deleteExamResult: (id: string) => Promise<void>;
  getExamByCode: (id: string) => LiveExam | undefined;
  getResultsByExam: (examId: string) => ExamResult[];
}

const ExamContext = createContext<ExamContextType | undefined>(undefined);

// ── Entry code generator ──────────────────────────────────────────────────────

async function generateEntryCode(): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    const { data } = await supabase
      .from('live_exams')
      .select('id')
      .eq('entry_code', code)
      .neq('status', 'completed')
      .maybeSingle();
    if (!data) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

// ── Provider ──────────────────────────────────────────────────────────────────

export const ExamProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [liveExams, setLiveExams] = useState<LiveExam[]>([]);
  const [examResults, setExamResults] = useState<ExamResult[]>([]);
  const [currentExamId, setCurrentExamId] = useState<string | null>(null);

  // ── Fetch live exams with participant lists ──────────────────────────────

  const fetchLiveExams = useCallback(async () => {
    const { data: rows } = await supabase
      .from('live_exams')
      .select('*')
      .order('created_at', { ascending: false });
    if (!rows) return;

    const activeIds = (rows as LiveExamRow[])
      .filter(r => r.status !== 'completed')
      .map(r => r.id);

    let participantMap: Record<string, string[]> = {};
    if (activeIds.length > 0) {
      const { data: parts } = await supabase
        .from('exam_participants')
        .select('exam_id, student_id')
        .in('exam_id', activeIds);
      if (parts) {
        for (const p of parts as { exam_id: string; student_id: string }[]) {
          if (!participantMap[p.exam_id]) participantMap[p.exam_id] = [];
          participantMap[p.exam_id].push(p.student_id);
        }
      }
    }

    setLiveExams(
      (rows as LiveExamRow[]).map(r => rowToLiveExam(r, participantMap[r.id] ?? [])),
    );
  }, []);

  // ── Mount: load data + realtime subscription ─────────────────────────────

  useEffect(() => {
    fetchLiveExams();

    supabase
      .from('exam_results')
      .select('*')
      .order('submitted_at', { ascending: false })
      .then(({ data }) => {
        if (data) setExamResults((data as ResultRow[]).map(rowToResult));
      });

    const channel = supabase
      .channel('live_exams_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'live_exams' },
        () => { fetchLiveExams(); },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'exam_participants' },
        () => { fetchLiveExams(); },
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchLiveExams]);

  // ── Exam creation ─────────────────────────────────────────────────────────

  const createLiveExam = useCallback(
    async (
      exam: Omit<LiveExam, 'id' | 'entryCode' | 'participants' | 'status'>,
    ): Promise<{ id: string; entryCode: string }> => {
      const entryCode = await generateEntryCode();
      const row = {
        entry_code: entryCode,
        name: exam.name,
        exam_period: String(exam.examPeriod),
        duration_minutes: exam.durationMinutes,
        question_ids: exam.questionIds ?? [],
        inline_questions: exam.inlineQuestions ?? [],
        created_by: exam.createdBy,
        start_time: exam.startTime,
        status: 'waiting',
      };
      const { data, error } = await supabase
        .from('live_exams')
        .insert(row)
        .select()
        .maybeSingle();
      if (error || !data) {
        console.error('[createLiveExam]', error);
        return { id: '', entryCode };
      }
      const newExam = rowToLiveExam(data as LiveExamRow, []);
      setLiveExams(prev => [newExam, ...prev]);
      return { id: newExam.id, entryCode };
    },
    [],
  );

  // ── Student join by 4-digit code ──────────────────────────────────────────

  const joinExamByEntryCode = useCallback(
    async (
      code: string,
      studentId: string,
      studentName: string,
    ): Promise<LiveExam | null> => {
      const { data: examData } = await supabase
        .from('live_exams')
        .select('*')
        .eq('entry_code', code.trim())
        .neq('status', 'completed')
        .maybeSingle();
      if (!examData) return null;

      const examRow = examData as LiveExamRow;

      await supabase.from('exam_participants').upsert(
        { exam_id: examRow.id, student_id: studentId, student_name: studentName },
        { onConflict: 'exam_id,student_id' },
      );

      setLiveExams(prev =>
        prev.map(e => {
          if (e.id !== examRow.id) return e;
          const parts = e.participants.includes(studentId)
            ? e.participants
            : [...e.participants, studentId];
          return { ...e, participants: parts };
        }),
      );

      return rowToLiveExam(examRow, [studentId]);
    },
    [],
  );

  // ── Lifecycle controls ────────────────────────────────────────────────────

  const startExam = useCallback((examId: string): void => {
    const now = new Date().toISOString();
    supabase
      .from('live_exams')
      .update({ status: 'in-progress', start_time: now })
      .eq('id', examId)
      .then(({ error }) => {
        if (!error) {
          setLiveExams(prev =>
            prev.map(e =>
              e.id === examId ? { ...e, status: 'in-progress', startTime: now } : e,
            ),
          );
          setCurrentExamId(examId);
        }
      });
  }, []);

  const endExam = useCallback(
    (examId: string): void => {
      const exam = liveExams.find(e => e.id === examId);
      supabase
        .from('live_exams')
        .update({ status: 'completed' })
        .eq('id', examId)
        .then(({ error }) => {
          if (!error) {
            setLiveExams(prev =>
              prev.map(e => (e.id === examId ? { ...e, status: 'completed' } : e)),
            );
            setCurrentExamId(null);
            if (exam?.questionIds?.length) {
              supabase
                .from('questions')
                .update({ is_hidden: false })
                .in('id', exam.questionIds)
                .then();
            }
          }
        });
    },
    [liveExams],
  );

  const deleteExam = useCallback((examId: string): void => {
    supabase
      .from('live_exams')
      .delete()
      .eq('id', examId)
      .then(({ error }) => {
        if (!error) {
          setLiveExams(prev => prev.filter(e => e.id !== examId));
          supabase
            .from('exam_results')
            .delete()
            .eq('exam_id', examId)
            .then(({ error: rErr }) => {
              if (!rErr) setExamResults(prev => prev.filter(r => r.examId !== examId));
            });
        }
      });
  }, []);

  // ── Exam result CRUD ──────────────────────────────────────────────────────

  const saveExamResult = useCallback(async (result: ExamResult): Promise<void> => {
    const row = {
      user_id: result.userId,
      user_name: result.userName,
      exam_id: result.examId,
      exam_name: result.examName,
      answers: result.answers,
      total_score: result.totalScore,
      total_questions: result.totalQuestions,
      percentage: result.percentage,
      passed: result.passed,
      period_results: result.periodResults,
      question_ids: result.questionIds ?? [],
      is_live: result.isLive ?? false,
      submitted_at: result.submittedAt,
    };
    const { data, error } = await supabase
      .from('exam_results')
      .insert(row)
      .select()
      .maybeSingle();
    if (!error && data) {
      setExamResults(prev => [rowToResult(data as ResultRow), ...prev]);
    }
  }, []);

  const deleteExamResult = useCallback(async (id: string): Promise<void> => {
    const { error } = await supabase.from('exam_results').delete().eq('id', id);
    if (!error) setExamResults(prev => prev.filter(r => r.id !== id));
  }, []);

  const getExamByCode = useCallback(
    (id: string): LiveExam | undefined => liveExams.find(e => e.id === id),
    [liveExams],
  );

  const getResultsByExam = useCallback(
    (examId: string): ExamResult[] => examResults.filter(r => r.examId === examId),
    [examResults],
  );

  return (
    <ExamContext.Provider
      value={{
        liveExams, examResults, currentExamId,
        createLiveExam, joinExamByEntryCode,
        startExam, endExam, deleteExam,
        saveExamResult, deleteExamResult,
        getExamByCode, getResultsByExam,
      }}
    >
      {children}
    </ExamContext.Provider>
  );
};

export const useExam = (): ExamContextType => {
  const context = useContext(ExamContext);
  if (!context) throw new Error('useExam must be used within an ExamProvider');
  return context;
};
