import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { Question } from '../types';

type DbRow = {
  id: string;
  source: string | null;
  exam_period: number;
  subject: string;
  chapter: string | null;
  question_number: number;
  question: string;
  options: string[];
  correct_answer: number;
  explanation: string;
  image_url: string | null;
  is_hidden: boolean;
  all_correct: boolean;
  excluded: boolean;
  created_at: string;
  updated_at: string;
};

function rowToQuestion(row: DbRow): Question {
  return {
    id: row.id,
    source: row.source ?? undefined,
    examPeriod: row.exam_period as 1 | 2 | 3,
    subject: row.subject,
    chapter: row.chapter ?? undefined,
    questionNumber: row.question_number,
    question: row.question,
    options: row.options as [string, string, string, string, string],
    correctAnswer: row.correct_answer,
    explanation: row.explanation,
    imageUrl: row.image_url ?? undefined,
    isHidden: row.is_hidden ?? false,
    allCorrect: row.all_correct ?? false,
    excluded: row.excluded ?? false,
  };
}

function questionToRow(q: Question): Omit<DbRow, 'created_at' | 'updated_at'> {
  return {
    id: q.id,
    source: q.source ?? null,
    exam_period: q.examPeriod,
    subject: q.subject,
    chapter: q.chapter ?? null,
    question_number: q.questionNumber,
    question: q.question,
    options: q.options,
    correct_answer: q.correctAnswer,
    explanation: q.explanation,
    image_url: q.imageUrl ?? null,
    is_hidden: q.isHidden ?? false,
    all_correct: q.allCorrect ?? false,
    excluded: q.excluded ?? false,
  };
}

export function useQuestions() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('questions')
      .select('*')
      .order('created_at', { ascending: true });
    if (err) {
      setError(err.message);
    } else {
      setQuestions((data as DbRow[]).map(rowToQuestion));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  const addQuestion = useCallback(async (q: Question): Promise<{ error: string | null }> => {
    const { error: err } = await supabase.from('questions').upsert(questionToRow(q));
    if (err) return { error: err.message };
    await fetchQuestions();
    return { error: null };
  }, [fetchQuestions]);

  const addQuestions = useCallback(async (qs: Question[]): Promise<{ inserted: number; updated: number; imagePreserved: number; errors: string[] }> => {
    if (qs.length === 0) return { inserted: 0, updated: 0, imagePreserved: 0, errors: [] };

    // Fetch existing rows to detect duplicates (by primary key id — stable IDs)
    const ids = qs.map(q => q.id);
    const { data: existing } = await supabase
      .from('questions')
      .select('id, image_url, is_hidden, all_correct, excluded')
      .in('id', ids);

    const existingMap = new Map<string, Pick<DbRow, 'id' | 'image_url' | 'is_hidden' | 'all_correct' | 'excluded'>>();
    if (existing) {
      (existing as Pick<DbRow, 'id' | 'image_url' | 'is_hidden' | 'all_correct' | 'excluded'>[]).forEach(row => {
        existingMap.set(row.id, row);
      });
    }

    let updated = 0;
    let imagePreserved = 0;
    const rows = qs.map(q => {
      const prev = existingMap.get(q.id);
      if (prev) {
        updated++;
        const imageUrl = (!q.imageUrl && prev.image_url) ? prev.image_url : (q.imageUrl ?? null);
        if (!q.imageUrl && prev.image_url) imagePreserved++;
        // Preserve professor-set overrides (allCorrect/excluded) on re-parse
        return {
          ...questionToRow(q),
          image_url: imageUrl,
          all_correct: q.allCorrect ?? prev.all_correct,
          excluded: q.excluded ?? prev.excluded,
          // is_hidden: keep the value passed in (new hidden questions stay hidden; previously unhidden stay unhidden)
        };
      }
      return questionToRow(q);
    });

    const { error: err } = await supabase.from('questions').upsert(rows);
    if (err) return { inserted: 0, updated: 0, imagePreserved: 0, errors: [err.message] };
    await fetchQuestions();
    const inserted = qs.length - updated;
    return { inserted, updated, imagePreserved, errors: [] };
  }, [fetchQuestions]);

  const updateQuestion = useCallback(async (q: Question): Promise<{ error: string | null }> => {
    const { error: err } = await supabase
      .from('questions')
      .update({ ...questionToRow(q), updated_at: new Date().toISOString() })
      .eq('id', q.id);
    if (err) return { error: err.message };
    setQuestions(prev => prev.map(x => x.id === q.id ? q : x));
    return { error: null };
  }, []);

  const deleteQuestion = useCallback(async (id: string): Promise<{ error: string | null }> => {
    const { error: err } = await supabase.from('questions').delete().eq('id', id);
    if (err) return { error: err.message };
    setQuestions(prev => prev.filter(x => x.id !== id));
    return { error: null };
  }, []);

  const clearAllQuestions = useCallback(async (): Promise<{ error: string | null }> => {
    const { error: err } = await supabase.from('questions').delete().neq('id', '');
    if (err) return { error: err.message };
    setQuestions([]);
    return { error: null };
  }, []);

  return {
    questions,
    loading,
    error,
    refetch: fetchQuestions,
    addQuestion,
    addQuestions,
    updateQuestion,
    deleteQuestion,
    clearAllQuestions,
  };
}
