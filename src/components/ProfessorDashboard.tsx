import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Users, BarChart3, LogOut, Plus, Trash2, X, CheckCircle, AlertCircle,
  Clock, Play, Square, Printer, FileText, Award, Search, BookOpen,
  Database, Wand2, UserX, GraduationCap, Layers, Pin,
  ChevronDown, ChevronUp, RefreshCw, Hash, Zap, AlertTriangle,
  RotateCcw, Eye, EyeOff, Upload, UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useExam } from '../context/ExamContext';
import { useQuestions } from '../hooks/useQuestions';
import { examPeriods } from '../data/questions';
import { supabase } from '../lib/supabase';
import { QuestionBankDashboard } from './QuestionBankDashboard';
import { Question, LiveExam, ExamResult, User as UserType, UserStatus } from '../types';
import { shuffle } from '../utils/shuffle';
import { parseQuestionsAndMerge, ParsedQuestion } from '../utils/questionParser';
import { getChapterOptions, questionMatchesChapterKey } from '../utils/subjectUtils';
import { mapNationalExamQuestion } from '../utils/nationalExamMapping';

// ── Types ─────────────────────────────────────────────────────────────────────
type TabType = 'students' | 'questions' | 'exams';
type ExamModeType = 1 | 2 | 3 | 4 | 5 | 6;

interface PrintCtx {
  type: 'exam' | 'answers' | 'student';
  examName: string;
  profName: string;
  questions: Question[];
  results: ExamResult[];
  studentResult?: ExamResult;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtTime = (sec: number) => {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};
const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Convert ParsedQuestion[] into full Question objects.
 * When `useNationalMapping` is true (default), the question number is used to
 * automatically resolve subject + chapter via the official national exam map.
 * Falls back to `fallbackSubject` when the number is out of the mapped range.
 */
function parsedToQuestions(
  parsed: ParsedQuestion[],
  period: 1 | 2 | 3,
  fallbackSubject: string,
  useNationalMapping = true,
): Question[] {
  return parsed.map((p, idx) => {
    const opts = p.options.slice(0, 5);
    while (opts.length < 5) opts.push('');

    const mapping = useNationalMapping ? mapNationalExamQuestion(period, p.num) : null;
    const subject = mapping?.subject ?? fallbackSubject;
    const chapter = mapping?.chapter ?? undefined;

    return {
      id: `ai-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 5)}`,
      source: undefined,
      examPeriod: period,
      subject,
      chapter,
      questionNumber: p.num,
      question: p.questionText,
      options: opts as [string, string, string, string, string],
      correctAnswer: p.answer,
      explanation: '',
    };
  });
}

// ── Print sub-components ──────────────────────────────────────────────────────
const PrintExamPaper: React.FC<{ ctx: PrintCtx }> = ({ ctx }) => (
  <div className="print-doc">
    <div className="print-header">
      <span className="print-title">{ctx.examName}</span>
      <span className="print-meta">출제교수: {ctx.profName} 교수</span>
    </div>
    <div className="print-two-col">
      {ctx.questions.map((q, i) => (
        <div key={q.id} className="print-question">
          <p className="print-q-num">문 {i + 1}.</p>
          <p className="print-q-text">{q.question}</p>
          {q.imageUrl && <img src={q.imageUrl} alt="" className="print-q-img" />}
          <ol className="print-options">
            {q.options.map((o, oi) => (
              <li key={oi}><span className="print-opt-num">{['①','②','③','④','⑤'][oi]}</span> {o}</li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  </div>
);

const PrintAnswerSheet: React.FC<{ ctx: PrintCtx }> = ({ ctx }) => (
  <div className="print-doc">
    <div className="print-header">
      <span className="print-title">{ctx.examName} — 정답 및 해설지</span>
      <span className="print-meta">출제교수: {ctx.profName} 교수</span>
    </div>
    <div className="print-answer-table">
      <table>
        <thead>
          <tr>{ctx.questions.slice(0, 10).map((_, i) => <th key={i}>{i + 1}</th>)}</tr>
          <tr>{ctx.questions.slice(0, 10).map(q => <td key={q.id}>{['①','②','③','④','⑤'][q.correctAnswer]}</td>)}</tr>
        </thead>
      </table>
      {ctx.questions.length > 10 && (
        <table style={{ marginTop: 4 }}>
          <thead>
            <tr>{ctx.questions.slice(10).map((_, i) => <th key={i}>{i + 11}</th>)}</tr>
            <tr>{ctx.questions.slice(10).map(q => <td key={q.id}>{['①','②','③','④','⑤'][q.correctAnswer]}</td>)}</tr>
          </thead>
        </table>
      )}
    </div>
    <div className="print-explanations">
      {ctx.questions.map((q, i) => (
        <div key={q.id} className="print-exp-item">
          <p className="print-exp-num">{i + 1}번 정답: <strong>{['①','②','③','④','⑤'][q.correctAnswer]}</strong></p>
          <p className="print-exp-q">{q.question}</p>
          {q.explanation && <p className="print-exp-text">▶ {q.explanation}</p>}
        </div>
      ))}
    </div>
  </div>
);

const PrintStudentReport: React.FC<{ ctx: PrintCtx }> = ({ ctx }) => {
  const r = ctx.studentResult!;
  const wrongQs = r.answers
    .filter(a => !a.isCorrect)
    .map(a => ({ q: ctx.questions.find(q => q.id === a.questionId), a }))
    .filter(x => x.q) as { q: Question; a: typeof r.answers[0] }[];

  return (
    <div className="print-doc">
      <div className="print-header">
        <span className="print-title">{ctx.examName} — 개인 성적 리포트</span>
        <span className="print-meta">출제교수: {ctx.profName} 교수</span>
      </div>
      <div className="print-student-info">
        <table>
          <tbody>
            <tr>
              <th>수험생</th><td>{r.userName}</td>
              <th>학번</th><td>{r.userId}</td>
              <th>응시일</th><td>{new Date(r.submittedAt).toLocaleString('ko-KR')}</td>
            </tr>
            <tr>
              <th>총점</th><td><strong>{r.totalScore}/{r.totalQuestions}</strong> ({r.percentage.toFixed(1)}%)</td>
              <th>합격 여부</th><td><strong>{r.passed ? '합격' : '불합격'}</strong></td>
              <th>오답 수</th><td>{wrongQs.length}문항</td>
            </tr>
          </tbody>
        </table>
      </div>
      {wrongQs.length > 0 && (
        <>
          <p className="print-section-title" style={{ marginTop: 16, fontWeight: 700 }}>오답 노트</p>
          {wrongQs.map(({ q, a }, i) => (
            <div key={q.id} className="print-exp-item">
              <p className="print-exp-num">오답 {i + 1}: {q.question}</p>
              <p className="print-exp-text">
                학생 선택: {a.selectedAnswer != null ? ['①','②','③','④','⑤'][a.selectedAnswer] : '미응답'}
                {' '} / 정답: {['①','②','③','④','⑤'][q.correctAnswer]}
              </p>
              {q.explanation && <p className="print-exp-text">▶ {q.explanation}</p>}
            </div>
          ))}
        </>
      )}
    </div>
  );
};

// ── Shared AI parse result preview ──────────────────────────────────────────────
const ParsePreview: React.FC<{
  parsed: ParsedQuestion[];
  period: 1 | 2 | 3;
  onClear: () => void;
}> = ({ parsed, period, onClear }) => {
  const unconfirmed = parsed.filter(p => !p.answerConfirmed).length;
  return (
    <div className="mt-3 border border-blue-200 rounded-xl overflow-hidden">
      <div className="bg-blue-50 px-4 py-2 flex items-center justify-between">
        <span className="text-sm font-semibold text-blue-800">
          파싱 결과: <strong>{parsed.length}문항</strong>
          {unconfirmed > 0 && (
            <span className="ml-2 text-amber-600">⚠ {unconfirmed}문항 정답 미확인</span>
          )}
        </span>
        <button onClick={onClear} className="text-xs text-blue-500 hover:underline">초기화</button>
      </div>
      <div className="max-h-48 overflow-y-auto divide-y divide-navy-100">
        {parsed.slice(0, 30).map(p => {
          const mapping = mapNationalExamQuestion(period, p.num);
          return (
            <div key={p.num} className={`flex items-start gap-2 px-4 py-1.5 text-xs ${!p.answerConfirmed ? 'bg-amber-50' : ''}`}>
              <span className="text-navy-400 w-8 flex-shrink-0">{p.num}번</span>
              {mapping ? (
                <span className="flex-shrink-0 flex items-center gap-1">
                  <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded font-medium">{mapping.chapter}</span>
                </span>
              ) : (
                <span className="flex-shrink-0 px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded text-xs">범위외</span>
              )}
              <span className="flex-1 text-navy-700 truncate">{p.questionText}</span>
              <span className={`flex-shrink-0 font-bold ${p.answerConfirmed ? 'text-green-600' : 'text-amber-500'}`}>
                {['①','②','③','④','⑤'][p.answer]}{!p.answerConfirmed && ' ?'}
              </span>
            </div>
          );
        })}
        {parsed.length > 30 && (
          <div className="px-4 py-1.5 text-xs text-navy-400 text-center">이하 {parsed.length - 30}문항...</div>
        )}
      </div>
    </div>
  );
};

// ── Shared AI paste panel ─────────────────────────────────────────────────────
const AIPastePanel: React.FC<{
  qText: string; onQText: (v: string) => void;
  aText: string; onAText: (v: string) => void;
  parsing: boolean;
  parsed: ParsedQuestion[];
  period: 1 | 2 | 3;
  onParse: () => void;
  onClearParsed: () => void;
  compact?: boolean;
}> = ({ qText, onQText, aText, onAText, parsing, parsed, period, onParse, onClearParsed, compact }) => (
  <div className={`space-y-3 ${compact ? '' : 'border border-dashed border-amber-300 rounded-xl p-4 bg-amber-50/30'}`}>
    {!compact && (
      <div className="flex items-center gap-2">
        <Zap className="w-4 h-4 text-amber-500" />
        <span className="text-sm font-semibold text-navy-700">🔥 AI 즉석 파싱</span>
        <span className="text-xs text-navy-400">한글(HWP)/메모장에서 문제를 긁어 붙여넣기</span>
      </div>
    )}
    <div>
      <label className="block text-xs font-medium text-navy-600 mb-1">문항 텍스트 붙여넣기</label>
      <textarea
        value={qText}
        onChange={e => onQText(e.target.value)}
        rows={compact ? 4 : 6}
        className="w-full px-3 py-2 border border-navy-200 rounded-lg text-xs font-mono focus:ring-2 focus:ring-amber-400 focus:outline-none bg-white"
        placeholder={"1. 다음 중 안경사의 업무 범위로 가장 적절한 것은?\n① 굴절검사 및 시력측정\n② 의약품 처방\n③ 수술 집도\n④ 방사선 촬영\n⑤ 마취 투여\n\n2. (다음 문제 계속...)"}
      />
    </div>
    <div>
      <label className="block text-xs font-medium text-navy-600 mb-1">정답지 텍스트 (선택 — 있으면 정답 자동 매칭)</label>
      <textarea
        value={aText}
        onChange={e => onAText(e.target.value)}
        rows={2}
        className="w-full px-3 py-2 border border-navy-200 rounded-lg text-xs font-mono focus:ring-2 focus:ring-amber-400 focus:outline-none bg-white"
        placeholder={"1번 ③  2번 ①  3번 ④  4번 ②  5번 ⑤  ..."}
      />
    </div>
    <button
      onClick={onParse}
      disabled={parsing || !qText.trim()}
      className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-xl hover:bg-amber-600 disabled:opacity-50 transition-colors text-sm font-semibold"
    >
      {parsing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
      🚀 즉석 문항 파싱
    </button>
    {parsed.length > 0 && <ParsePreview parsed={parsed} period={period} onClear={onClearParsed} />}
  </div>
);

// ── Main component ────────────────────────────────────────────────────────────
export const ProfessorDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const {
    liveExams, createLiveExam, startExam, endExam, deleteExam,
    deleteExamResult, getResultsByExam,
  } = useExam();
  const { questions: bankQuestions, addQuestions } = useQuestions();

  // ── Navigation ──────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<TabType>('students');

  // ── Student management ──────────────────────────────────────────────────────
  const [students, setStudents] = useState<UserType[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentRegTab, setStudentRegTab] = useState<'manual' | 'bulk'>('manual');
  const [statusFilter, setStatusFilter] = useState<'재학' | '졸업' | 'all'>('재학');
  const [deptFilter, setDeptFilter] = useState<string>('all');

  // Manual registration
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newDept, setNewDept] = useState('');
  const [studentError, setStudentError] = useState('');

  // Edit modal
  const [editStudent, setEditStudent] = useState<UserType | null>(null);
  const [editForm, setEditForm] = useState<{ name: string; department: string; status: UserStatus }>({ name: '', department: '', status: '재학' });
  const [editSaving, setEditSaving] = useState(false);

  // Bulk AI registration
  type BulkRow = { id: string; name: string; department: string; isNew: boolean };
  const [bulkText, setBulkText] = useState('');
  const [bulkParsed, setBulkParsed] = useState<BulkRow[]>([]);
  const [showBulkPreview, setShowBulkPreview] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);

  // Password reset confirmation
  const [resetConfirmId, setResetConfirmId] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  // ── Exam creation mode ──────────────────────────────────────────────────────
  const [examMode, setExamMode] = useState<ExamModeType>(1);

  // Mode 1: DB 전범위 랜덤
  const [m1Name, setM1Name] = useState('');

  // Mode 2: DB 교시별 지정
  const [m2Period, setM2Period] = useState<1|2|3>(1);
  const [m2Name, setM2Name] = useState('');
  const [m2Duration, setM2Duration] = useState(75);

  // Mode 3: DB 단일과목
  const [m3Period, setM3Period] = useState<1|2|3>(1);
  const [m3Subject, setM3Subject] = useState('');
  const [m3Count, setM3Count] = useState(20);
  const [m3Name, setM3Name] = useState('');
  const [m3Duration, setM3Duration] = useState(40);

  // Mode 4: AI 파싱 전범위
  const [m4QText, setM4QText] = useState('');
  const [m4AText, setM4AText] = useState('');
  const [m4Name, setM4Name] = useState('');
  const [m4Duration, setM4Duration] = useState(225);
  const [m4Period, setM4Period] = useState<1|2|3>(1);
  const [m4Parsed, setM4Parsed] = useState<ParsedQuestion[]>([]);
  const [m4Parsing, setM4Parsing] = useState(false);
  const [m4Saving, setM4Saving] = useState(false);

  // Mode 5: AI 파싱 단일과목
  const [m5QText, setM5QText] = useState('');
  const [m5AText, setM5AText] = useState('');
  const [m5Name, setM5Name] = useState('');
  const [m5Duration, setM5Duration] = useState(90);
  const [m5Period, setM5Period] = useState<1|2|3>(1);
  const [m5Subject, setM5Subject] = useState('');
  const [m5Count, setM5Count] = useState(20);
  const [m5Parsed, setM5Parsed] = useState<ParsedQuestion[]>([]);
  const [m5Parsing, setM5Parsing] = useState(false);
  const [m5Saving, setM5Saving] = useState(false);

  // Mode 6: 하이브리드
  const [h6Name, setH6Name] = useState('');
  const [h6Duration, setH6Duration] = useState(60);
  const [h6TotalCount, setH6TotalCount] = useState(30);
  const [h6SelectedSubjects, setH6SelectedSubjects] = useState<Set<string>>(new Set());
  const [h6Keyword, setH6Keyword] = useState('');
  const [h6PinnedIds, setH6PinnedIds] = useState<Set<string>>(new Set());
  const [h6InlineQs, setH6InlineQs] = useState<Question[]>([]);
  const [h6ShowAddForm, setH6ShowAddForm] = useState(false);
  const [h6NewQ, setH6NewQ] = useState<{ question: string; options: [string,string,string,string,string]; correctAnswer: number; explanation: string }>({
    question: '', options: ['','','','',''], correctAnswer: 0, explanation: '',
  });
  // Mode 6 AI paste section
  const [h6QText, setH6QText] = useState('');
  const [h6AText, setH6AText] = useState('');
  const [h6ParsedQs, setH6ParsedQs] = useState<ParsedQuestion[]>([]);
  const [h6Parsing, setH6Parsing] = useState(false);
  const [h6ParsePeriod, setH6ParsePeriod] = useState<1|2|3>(1);
  const [h6ParseSubject, setH6ParseSubject] = useState('AI 파싱 문항');

  // ── Modals ──────────────────────────────────────────────────────────────────
  const [confirmDeleteExamId, setConfirmDeleteExamId] = useState<string|null>(null);
  const [resultsModalExamId, setResultsModalExamId] = useState<string|null>(null);
  const [createdCode, setCreatedCode] = useState<{ examName: string; code: string } | null>(null);

  // ── Print ───────────────────────────────────────────────────────────────────
  const [printCtx, setPrintCtx] = useState<PrintCtx|null>(null);

  // ── Toast / tick ────────────────────────────────────────────────────────────
  const [examToast, setExamToast] = useState<string|null>(null);
  const toastRef = useRef<ReturnType<typeof setTimeout>|null>(null);
  const [nowTick, setNowTick] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNowTick(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!printCtx) return;
    const t = setTimeout(() => { window.print(); setPrintCtx(null); }, 160);
    return () => clearTimeout(t);
  }, [printCtx]);

  // ── Computed ──────────────────────────────────────────────────────────────────
  const h6FilteredPool = useMemo(() => {
    if (h6SelectedSubjects.size === 0) return [];
    const kw = norm(h6Keyword);
    return bankQuestions.filter(q => {
      const chKey = `${q.examPeriod}-${q.chapter || q.subject}`;
      const subKey = `${q.examPeriod}-${q.subject}`;
      if (!h6SelectedSubjects.has(chKey) && !h6SelectedSubjects.has(subKey)) return false;
      if (!kw) return true;
      return norm(q.question).includes(kw) || q.options.some(o => norm(o).includes(kw))
        || norm(q.chapter ?? '').includes(kw) || norm(q.subject).includes(kw);
    });
  }, [bankQuestions, h6SelectedSubjects, h6Keyword]);

  const m3ChapterOpts = useMemo(() => getChapterOptions(m3Period), [m3Period]);
  const m5ChapterOpts = useMemo(() => getChapterOptions(m5Period), [m5Period]);
  const allChapterOpts = useMemo(() => getChapterOptions(), []);

  // ── Helpers ───────────────────────────────────────────────────────────────────
  const showToast = useCallback((msg: string) => {
    setExamToast(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setExamToast(null), 5000);
  }, []);

  // ── Student Supabase helpers ──────────────────────────────────────────────────

  const fetchStudents = useCallback(async () => {
    setStudentsLoading(true);
    const { data } = await supabase
      .from('users')
      .select('id, name, role, password, status, department')
      .eq('role', 'student')
      .order('created_at', { ascending: true });
    if (data) {
      setStudents(data.map(r => ({
        id: r.id, name: r.name, role: r.role as UserType['role'],
        password: r.password, status: r.status as UserStatus,
        department: r.department ?? '',
      })));
    }
    setStudentsLoading(false);
  }, []);

  useEffect(() => { fetchStudents(); }, [fetchStudents]);

  const handleAddStudentManual = useCallback(async () => {
    if (!newId.trim() || !newName.trim()) { setStudentError('학번과 이름을 입력하세요.'); return; }
    const { error } = await supabase.from('users').upsert({
      id: newId.trim(), name: newName.trim(), role: 'student',
      password: newId.trim(), status: '재학',
      department: newDept.trim() || null,
    }, { onConflict: 'id', ignoreDuplicates: false });
    if (error) { setStudentError('이미 존재하거나 저장에 실패했습니다.'); return; }
    setNewId(''); setNewName(''); setNewDept(''); setStudentError('');
    showToast(`${newName.trim()} 학생이 등록되었습니다.`);
    fetchStudents();
  }, [newId, newName, newDept, fetchStudents, showToast]);

  const handleOpenEdit = useCallback((s: UserType) => {
    setEditStudent(s);
    setEditForm({ name: s.name, department: s.department ?? '', status: s.status ?? '재학' });
  }, []);

  const handleSaveEdit = useCallback(async () => {
    if (!editStudent) return;
    if (!editForm.name.trim()) return;
    setEditSaving(true);
    const { error } = await supabase.from('users').update({
      name: editForm.name.trim(),
      department: editForm.department.trim() || null,
      status: editForm.status,
    }).eq('id', editStudent.id);
    setEditSaving(false);
    if (!error) {
      setEditStudent(null);
      showToast(`${editForm.name.trim()} 학생 정보가 수정되었습니다.`);
      fetchStudents();
    } else {
      showToast('수정에 실패했습니다.');
    }
  }, [editStudent, editForm, fetchStudents, showToast]);

  const handleGraduate = useCallback(async (studentId: string, name: string) => {
    const { error } = await supabase.from('users').update({ status: '졸업' }).eq('id', studentId);
    if (!error) {
      showToast(`${name} 학생이 졸업 처리되었습니다.`);
      fetchStudents();
    }
  }, [fetchStudents, showToast]);

  const handleRestore = useCallback(async (studentId: string, name: string) => {
    const { error } = await supabase.from('users').update({ status: '재학' }).eq('id', studentId);
    if (!error) {
      showToast(`${name} 학생이 재학 상태로 복원되었습니다.`);
      fetchStudents();
    }
  }, [fetchStudents, showToast]);

  const handleResetPassword = useCallback(async (studentId: string, name: string) => {
    setResetLoading(true);
    const { error } = await supabase.rpc('reset_student_password', { p_student_id: studentId });
    setResetLoading(false);
    setResetConfirmId(null);
    if (!error) {
      showToast(`${name} 학생의 비밀번호가 학번으로 초기화되었습니다.`);
    } else {
      showToast('비밀번호 초기화에 실패했습니다.');
    }
  }, [showToast]);

  /**
   * Upsert pipeline (재사용 가능 — AI 파싱/엑셀 업로드 모두 이 함수 호출)
   * rows: { id, name, department }[]
   * Returns parsed rows annotated with isNew flag
   */
  const buildUpsertPreview = useCallback(async (
    rows: { id: string; name: string; department: string }[],
  ) => {
    if (rows.length === 0) return [];
    const ids = rows.map(r => r.id);
    const { data: existing } = await supabase
      .from('users')
      .select('id')
      .in('id', ids);
    const existingSet = new Set((existing ?? []).map((r: { id: string }) => r.id));
    return rows.map(r => ({ ...r, isNew: !existingSet.has(r.id) }));
  }, []);

  const handleBulkParse = useCallback(async () => {
    if (!bulkText.trim()) return;
    const lines = bulkText.split('\n').map(l => l.trim()).filter(Boolean);
    const raw: { id: string; name: string; department: string }[] = [];
    for (const line of lines) {
      // Format A: 20261001 홍길동 3학년1반
      // Format B: 20261001 홍길동
      // Regex: digits(6-12) + name (non-digit, non-space start) + optional department
      const m = line.match(/^(\d{6,12})\s+([^\d\s][^\t]*?)(?:\s{2,}|\t)(.+)?$/);
      if (m) {
        raw.push({ id: m[1].trim(), name: m[2].trim(), department: (m[3] ?? '').trim() });
        continue;
      }
      // Single-space format with no department
      const m2 = line.match(/^(\d{6,12})\s+([^\d\s].+)/);
      if (m2) {
        raw.push({ id: m2[1].trim(), name: m2[2].trim(), department: '' });
      }
    }
    if (raw.length === 0) { showToast('학번·이름 형식의 행을 찾지 못했습니다.'); return; }
    const withFlags = await buildUpsertPreview(raw);
    setBulkParsed(withFlags);
    setShowBulkPreview(true);
  }, [bulkText, buildUpsertPreview, showToast]);

  const handleBulkSave = useCallback(async () => {
    if (bulkParsed.length === 0) return;
    setBulkSaving(true);
    const rows = bulkParsed.map(p => ({
      id: p.id, name: p.name, role: 'student',
      password: p.id, status: '재학',
      department: p.department || null,
    }));
    // Upsert: insert new, update existing (name + department only, preserve password/status)
    const newRows = rows.filter((_, i) => bulkParsed[i].isNew);
    const updateRows = rows.filter((_, i) => !bulkParsed[i].isNew);

    const insertOp = newRows.length > 0
      ? supabase.from('users').insert(newRows)
      : Promise.resolve({ error: null });
    const updateOps = updateRows.map(r =>
      supabase.from('users').update({ name: r.name, department: r.department }).eq('id', r.id),
    );

    const [insertResult, ...updateResults] = await Promise.all([insertOp, ...updateOps]);
    setBulkSaving(false);
    const anyError = insertResult.error || updateResults.some(r => r.error);
    setShowBulkPreview(false);
    if (!anyError) {
      setBulkText(''); setBulkParsed([]);
      showToast(`신규 ${newRows.length}명 등록, 기존 ${updateRows.length}명 업데이트 완료`);
      fetchStudents();
    } else {
      showToast('일부 저장에 실패했습니다. 다시 시도하세요.');
    }
  }, [bulkParsed, fetchStudents, showToast]);

  const resolveExamQuestions = useCallback((exam: LiveExam): Question[] => {
    const ids = exam.questionIds ?? [];
    const idIndex = new Map(ids.map((id, i) => [id, i]));
    let qs = bankQuestions
      .filter(q => idIndex.has(q.id))
      .sort((a, b) => (idIndex.get(a.id) ?? 0) - (idIndex.get(b.id) ?? 0));
    if (exam.inlineQuestions?.length) {
      const existing = new Set(qs.map(q => q.id));
      qs = [...qs, ...exam.inlineQuestions.filter(q => !existing.has(q.id))];
    }
    return qs;
  }, [bankQuestions]);

  const handlePrint = useCallback((type: PrintCtx['type'], examId: string, studentResult?: ExamResult) => {
    const exam = liveExams.find(e => e.id === examId);
    if (!exam) return;
    setPrintCtx({
      type,
      examName: exam.name,
      profName: user?.name ?? '교수',
      questions: resolveExamQuestions(exam),
      results: getResultsByExam(examId),
      studentResult,
    });
  }, [liveExams, resolveExamQuestions, getResultsByExam, user]);

  // ── AI parse runners ─────────────────────────────────────────────────────────
  const runParse = useCallback((
    qText: string,
    aText: string,
    onStart: () => void,
    onDone: (r: ParsedQuestion[]) => void,
  ) => {
    if (!qText.trim()) return;
    onStart();
    setTimeout(() => {
      const result = parseQuestionsAndMerge(qText, aText);
      onDone(result);
    }, 0);
  }, []);

  const handleM4Parse = () =>
    runParse(m4QText, m4AText, () => setM4Parsing(true), r => { setM4Parsed(r); setM4Parsing(false); });

  const handleM5Parse = () =>
    runParse(m5QText, m5AText, () => setM5Parsing(true), r => { setM5Parsed(r); setM5Parsing(false); });

  const handleH6Parse = () =>
    runParse(h6QText, h6AText, () => setH6Parsing(true), r => {
      setH6ParsedQs(r);
      setH6Parsing(false);
    });

  const handleSaveToBank = async (
    parsed: ParsedQuestion[],
    period: 1 | 2 | 3,
    fallbackSubject: string,
    source: string,
    onSaving: (v: boolean) => void,
  ) => {
    if (parsed.length === 0) return;
    onSaving(true);
    const qs = parsedToQuestions(parsed, period, fallbackSubject);
    const withSource = qs.map(q => ({ ...q, source: source || undefined }));
    const { inserted, updated, errors } = await addQuestions(withSource);
    onSaving(false);
    if (errors.length > 0) {
      showToast(`저장 중 오류가 발생했습니다: ${errors[0]}`);
    } else {
      showToast(`문제 은행 저장 완료 — 신규 ${inserted}문항, 업데이트 ${updated}문항`);
    }
  };

  const applyH6ParsedToInline = () => {
    if (h6ParsedQs.length === 0) return;
    const newQs = parsedToQuestions(h6ParsedQs, h6ParsePeriod, h6ParseSubject || 'AI 파싱 문항');
    setH6InlineQs(prev => [...prev, ...newQs]);
    setH6ParsedQs([]);
    setH6QText('');
    setH6AText('');
    showToast(`${newQs.length}문항이 즉석 문항으로 적재되었습니다.`);
  };

  // ── Exam creation handlers ─────────────────────────────────────────────────
  const handleCreateExam = async () => {
    const prof = user?.name ?? '교수';
    let qs: Question[] = [];
    let name = '';
    let period: LiveExam['examPeriod'] = 'all';
    let duration = 90;
    let inlineQs: Question[] | undefined;

    if (examMode === 1) {
      if (!m1Name.trim()) { showToast('시험명을 입력하세요.'); return; }
      name = m1Name.trim();
      period = 'all'; duration = 225;
      qs = shuffle(bankQuestions).slice(0, Math.min(250, bankQuestions.length));
    } else if (examMode === 2) {
      if (!m2Name.trim()) { showToast('시험명을 입력하세요.'); return; }
      const pInfo = examPeriods.find(p => p.period === m2Period)!;
      name = m2Name.trim();
      period = m2Period; duration = m2Duration || pInfo.durationMinutes;
      const pool = bankQuestions.filter(q => q.examPeriod === m2Period);
      qs = shuffle(pool).slice(0, Math.min(pInfo.totalQuestions, pool.length));
    } else if (examMode === 3) {
      if (!m3Subject) { showToast('과목을 선택하세요.'); return; }
      if (!m3Name.trim()) { showToast('시험명을 입력하세요.'); return; }
      name = m3Name.trim();
      period = 'custom'; duration = m3Duration;
      const pool = bankQuestions.filter(q => questionMatchesChapterKey(q, `${m3Period}-${m3Subject}`));
      qs = shuffle(pool).slice(0, Math.min(m3Count, pool.length));
    } else if (examMode === 4) {
      if (m4Parsed.length === 0) { showToast('먼저 텍스트를 파싱하세요.'); return; }
      if (!m4Name.trim()) { showToast('시험명을 입력하세요.'); return; }
      name = m4Name.trim();
      period = m4Period; duration = m4Duration;
      inlineQs = parsedToQuestions(m4Parsed, m4Period, '전범위 파싱 문항');
    } else if (examMode === 5) {
      if (m5Parsed.length === 0) { showToast('먼저 텍스트를 파싱하세요.'); return; }
      if (!m5Subject) { showToast('과목을 선택하세요.'); return; }
      if (!m5Name.trim()) { showToast('시험명을 입력하세요.'); return; }
      name = m5Name.trim();
      period = m5Period; duration = m5Duration;
      const all = parsedToQuestions(m5Parsed, m5Period, m5Subject);
      inlineQs = shuffle(all).slice(0, Math.min(m5Count, all.length));
    }

    if (!inlineQs && qs.length === 0) {
      showToast('출제할 문항이 없습니다.'); return;
    }

    const { entryCode } = await createLiveExam({
      name, examPeriod: period, durationMinutes: duration,
      createdBy: prof, startTime: new Date().toISOString(),
      questionIds: inlineQs ? [] : qs.map(q => q.id),
      inlineQuestions: inlineQs,
    });
    setCreatedCode({ examName: name, code: entryCode });
    setM1Name(''); setM2Name(''); setM3Name(''); setM4Name(''); setM5Name('');
  };

  const handleCreateHybridExam = async () => {
    if (!h6Name.trim()) { showToast('시험명을 입력하세요.'); return; }
    const pinned = bankQuestions.filter(q => h6PinnedIds.has(q.id));
    const inline = h6InlineQs;
    const needed = Math.max(0, h6TotalCount - pinned.length - inline.length);
    const autoFill = shuffle(h6FilteredPool.filter(q => !h6PinnedIds.has(q.id))).slice(0, needed);
    const dbQs = shuffle([...pinned, ...autoFill]);

    if (dbQs.length + inline.length === 0) { showToast('출제할 문항이 없습니다.'); return; }

    const { entryCode } = await createLiveExam({
      name: h6Name.trim(), examPeriod: 'custom',
      durationMinutes: h6Duration, createdBy: user?.name ?? '교수',
      startTime: new Date().toISOString(),
      questionIds: dbQs.map(q => q.id),
      inlineQuestions: inline.length > 0 ? inline : undefined,
    });
    setCreatedCode({ examName: h6Name.trim(), code: entryCode });
    setH6Name(''); setH6Duration(60); setH6TotalCount(30);
    setH6SelectedSubjects(new Set()); setH6Keyword('');
    setH6PinnedIds(new Set()); setH6InlineQs([]);
    setH6ParsedQs([]); setH6QText(''); setH6AText('');
  };

  const handleAddInlineQ = () => {
    if (!h6NewQ.question.trim()) return;
    if (h6NewQ.options.some(o => !o.trim())) { alert('보기를 모두 입력하세요.'); return; }
    setH6InlineQs(prev => [...prev, {
      id: `manual-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      source: undefined, examPeriod: 1, subject: '즉석 문항', chapter: undefined,
      questionNumber: prev.length + 1, ...h6NewQ,
    }]);
    setH6NewQ({ question: '', options: ['','','','',''], correctAnswer: 0, explanation: '' });
    setH6ShowAddForm(false);
  };

  const getExamRemaining = (exam: LiveExam) => {
    if (exam.status !== 'in-progress') return null;
    const end = new Date(exam.startTime).getTime() + exam.durationMinutes * 60000;
    return fmtTime(Math.max(0, Math.floor((end - nowTick.getTime()) / 1000)));
  };

  // ── RENDER: Students ─────────────────────────────────────────────────────────
  const renderStudentsTab = () => {
    // Build department options from current students
    const allDepts = Array.from(new Set(
      students.map(s => s.department ?? '').filter(Boolean),
    )).sort();

    const filteredStudents = students.filter(s => {
      const statusOk = statusFilter === 'all' || s.status === statusFilter;
      const deptOk = deptFilter === 'all' || (s.department ?? '') === deptFilter;
      return statusOk && deptOk;
    });

    return (
      <div className="space-y-5">
        {/* ── 등록 방식 탭 ── */}
        <div className="bg-white rounded-xl shadow border border-navy-100 overflow-hidden">
          <div className="flex border-b border-navy-100">
            {([
              ['manual', '개별 수동 등록', <Plus key="m" className="w-4 h-4" />],
              ['bulk',   'AI 일괄 등록 / 업데이트', <Upload key="b" className="w-4 h-4" />],
            ] as const).map(([key, label, icon]) => (
              <button
                key={key}
                onClick={() => setStudentRegTab(key)}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
                  studentRegTab === key
                    ? 'border-blue-500 text-blue-700 bg-blue-50/60'
                    : 'border-transparent text-navy-500 hover:text-navy-700 hover:bg-navy-50'
                }`}
              >
                {icon}{label}
              </button>
            ))}
          </div>

          <div className="p-5">
            {/* ── Tab A: 개별 수동 등록 ── */}
            {studentRegTab === 'manual' && (
              <div className="space-y-3">
                <p className="text-xs text-navy-500">
                  편입생·누락자를 1명씩 빠르게 추가합니다. 초기 비밀번호 = 학번으로 자동 설정됩니다.
                </p>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs text-navy-500 mb-1 block">학번 <span className="text-red-500">*</span></label>
                    <input value={newId} onChange={e => setNewId(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleAddStudentManual()}
                      className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none"
                      placeholder="예: 20261003" />
                  </div>
                  <div>
                    <label className="text-xs text-navy-500 mb-1 block">이름 <span className="text-red-500">*</span></label>
                    <input value={newName} onChange={e => setNewName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleAddStudentManual()}
                      className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none"
                      placeholder="예: 김안경" />
                  </div>
                  <div>
                    <label className="text-xs text-navy-500 mb-1 block">소속 (선택)</label>
                    <input value={newDept} onChange={e => setNewDept(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleAddStudentManual()}
                      className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none"
                      placeholder="예: 3학년 1반" />
                  </div>
                </div>
                {studentError && <p className="text-red-500 text-xs">{studentError}</p>}
                <button
                  onClick={handleAddStudentManual}
                  className="px-4 py-2 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600 transition-colors flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" /> 등록
                </button>
              </div>
            )}

            {/* ── Tab B: AI 일괄 등록 / 업데이트 ── */}
            {studentRegTab === 'bulk' && (
              <div className="space-y-3">
                <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-xs text-blue-800 space-y-1">
                  <p className="font-semibold">지원 형식</p>
                  <p>· 학번{'\u00a0\u00a0'}이름{'\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0'}→ 소속 없이 등록</p>
                  <p>· 학번{'\u00a0\u00a0'}이름{'\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0'}소속 → 소속까지 등록 (탭 또는 2칸 이상 공백으로 구분)</p>
                  <p className="text-blue-600">기존 학번이면 이름·소속만 업데이트, 비밀번호·상태는 보존됩니다.</p>
                </div>
                <textarea
                  value={bulkText}
                  onChange={e => setBulkText(e.target.value)}
                  rows={9}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm font-mono focus:ring-2 focus:ring-blue-400 focus:outline-none bg-white resize-y"
                  placeholder={`한글/엑셀 명단을 그대로 붙여넣으세요.\n\n예시 (탭 구분):\n20261001\t홍길동\t3학년 1반\n20261002\t이순신\t3학년 2반\n\n예시 (공백 구분):\n20261003 강감찬\n20261004 세종대왕  4학년 1반`}
                />
                <button
                  onClick={handleBulkParse}
                  disabled={!bulkText.trim()}
                  className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 text-white rounded-xl hover:bg-amber-600 disabled:opacity-50 transition-colors text-sm font-semibold"
                >
                  <Zap className="w-4 h-4" /> 파싱 및 미리보기
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ── 필터 바 ── */}
        <div className="bg-white rounded-xl shadow border border-navy-100 px-5 py-3 flex flex-wrap items-center gap-4">
          {/* 학적 상태 필터 */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-navy-500 font-medium mr-1">상태</span>
            {(['재학', '졸업', 'all'] as const).map(s => (
              <button key={s} onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 text-xs rounded-full font-medium transition-colors ${
                  statusFilter === s
                    ? s === '재학' ? 'bg-green-500 text-white' : s === '졸업' ? 'bg-gray-500 text-white' : 'bg-navy-600 text-white'
                    : 'bg-white border border-navy-200 text-navy-600 hover:bg-navy-50'
                }`}
              >
                {s === 'all' ? '전체' : s}
              </button>
            ))}
          </div>
          {/* 소속 필터 */}
          {allDepts.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs text-navy-500 font-medium mr-1">소속</span>
              <button onClick={() => setDeptFilter('all')}
                className={`px-3 py-1 text-xs rounded-full font-medium transition-colors ${deptFilter === 'all' ? 'bg-blue-500 text-white' : 'bg-white border border-navy-200 text-navy-600 hover:bg-navy-50'}`}>
                전체
              </button>
              {allDepts.map(d => (
                <button key={d} onClick={() => setDeptFilter(d)}
                  className={`px-3 py-1 text-xs rounded-full font-medium transition-colors ${deptFilter === d ? 'bg-blue-500 text-white' : 'bg-white border border-navy-200 text-navy-600 hover:bg-navy-50'}`}>
                  {d}
                </button>
              ))}
            </div>
          )}
          <div className="ml-auto flex items-center gap-2 text-sm text-navy-500">
            {filteredStudents.length}명
            {studentsLoading && <RefreshCw className="w-4 h-4 animate-spin" />}
            <button onClick={fetchStudents} className="p-1 text-navy-400 hover:text-navy-600 rounded-lg hover:bg-navy-50 transition-colors" title="새로고침">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ── 학생 목록 테이블 ── */}
        <div className="bg-white rounded-xl shadow border border-navy-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-navy-50 border-b border-navy-100">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-navy-600">학번</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-navy-600">이름</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-navy-600">소속</th>
                  <th className="px-4 py-2.5 text-center text-xs font-semibold text-navy-600">상태</th>
                  <th className="px-4 py-2.5 text-center text-xs font-semibold text-navy-600">작업</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100">
                {filteredStudents.map(s => (
                  <tr key={s.id} className={`hover:bg-navy-50/60 transition-colors ${s.status === '졸업' ? 'opacity-55' : ''}`}>
                    <td className="px-4 py-2.5 font-mono text-xs text-navy-600">{s.id}</td>
                    <td className="px-4 py-2.5 font-medium text-navy-800">{s.name}</td>
                    <td className="px-4 py-2.5 text-navy-500 text-xs">
                      {s.department
                        ? <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md border border-blue-100">{s.department}</span>
                        : <span className="text-navy-300">-</span>
                      }
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                        s.status === '재학' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {s.status === '재학' ? <UserCheck className="w-3 h-3" /> : <UserX className="w-3 h-3" />}
                        {s.status ?? '재학'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-center gap-1">
                        {/* 수정 */}
                        <button
                          onClick={() => handleOpenEdit(s)}
                          className="flex items-center gap-1 px-2 py-1 text-xs text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg border border-blue-200 transition-colors"
                          title="학생 정보 수정"
                        >
                          <Search className="w-3 h-3" /> 수정
                        </button>
                        {/* 비밀번호 초기화 */}
                        <button
                          onClick={() => setResetConfirmId(s.id)}
                          className="flex items-center gap-1 px-2 py-1 text-xs text-amber-600 hover:text-amber-800 hover:bg-amber-50 rounded-lg border border-amber-200 transition-colors"
                          title="비밀번호 학번으로 초기화"
                        >
                          <RotateCcw className="w-3 h-3" /> 비번초기화
                        </button>
                        {/* 졸업/복원 */}
                        {s.status !== '졸업' ? (
                          <button
                            onClick={() => confirm(`${s.name} 학생을 졸업 처리하시겠습니까?`) && handleGraduate(s.id, s.name)}
                            className="flex items-center gap-1 px-2 py-1 text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg border border-gray-200 transition-colors"
                          >
                            <GraduationCap className="w-3 h-3" /> 졸업처리
                          </button>
                        ) : (
                          <button
                            onClick={() => handleRestore(s.id, s.name)}
                            className="flex items-center gap-1 px-2 py-1 text-xs text-green-600 hover:text-green-800 hover:bg-green-50 rounded-lg border border-green-200 transition-colors"
                          >
                            <UserCheck className="w-3 h-3" /> 재학복원
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-navy-400 text-sm">
                      {studentsLoading ? '불러오는 중...' : '조건에 맞는 학생이 없습니다.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── 학생 정보 수정 모달 ── */}
        {editStudent && createPortal(
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 text-white flex items-center justify-between">
                <h2 className="font-bold flex items-center gap-2">
                  <Search className="w-5 h-5" /> 학생 정보 수정
                </h2>
                <button onClick={() => setEditStudent(null)} className="p-1 hover:bg-white/20 rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <div className="bg-navy-50 rounded-xl px-4 py-2 text-xs text-navy-500">
                  학번: <span className="font-mono font-bold text-navy-700">{editStudent.id}</span>
                  <span className="ml-3 text-navy-400">(학번은 변경 불가)</span>
                </div>
                <div>
                  <label className="block text-xs font-medium text-navy-600 mb-1">이름 <span className="text-red-500">*</span></label>
                  <input
                    value={editForm.name}
                    onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none"
                    placeholder="이름"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-navy-600 mb-1">소속</label>
                  <input
                    value={editForm.department}
                    onChange={e => setEditForm(f => ({ ...f, department: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none"
                    placeholder="예: 3학년 1반"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-navy-600 mb-2">학적 상태</label>
                  <div className="flex gap-2">
                    {(['재학', '졸업'] as UserStatus[]).map(s => (
                      <button
                        key={s}
                        onClick={() => setEditForm(f => ({ ...f, status: s }))}
                        className={`flex-1 py-2 rounded-xl text-sm font-semibold border-2 transition-colors ${
                          editForm.status === s
                            ? s === '재학' ? 'border-green-500 bg-green-500 text-white' : 'border-gray-500 bg-gray-500 text-white'
                            : 'border-navy-200 text-navy-600 hover:bg-navy-50'
                        }`}
                      >
                        {s === '재학' ? <UserCheck className="w-4 h-4 inline mr-1" /> : <GraduationCap className="w-4 h-4 inline mr-1" />}
                        {s}
                      </button>
                    ))}
                  </div>
                  {editForm.status === '졸업' && (
                    <p className="text-xs text-amber-600 mt-1.5">졸업 처리 시 해당 학생은 로그인이 차단됩니다. 데이터는 보존됩니다.</p>
                  )}
                </div>
                <div className="flex gap-3 pt-1">
                  <button onClick={() => setEditStudent(null)}
                    className="flex-1 py-2.5 border border-navy-200 text-navy-700 rounded-xl hover:bg-navy-50 transition-colors text-sm">
                    취소
                  </button>
                  <button onClick={handleSaveEdit} disabled={editSaving || !editForm.name.trim()}
                    className="flex-1 py-2.5 bg-blue-500 text-white rounded-xl hover:bg-blue-600 disabled:opacity-50 transition-colors text-sm font-semibold flex items-center justify-center gap-2">
                    {editSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                    저장
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}

        {/* ── 비밀번호 초기화 확인 모달 ── */}
        {resetConfirmId && (() => {
          const s = students.find(st => st.id === resetConfirmId);
          return createPortal(
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
                <div className="bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-4 text-white">
                  <h2 className="font-bold flex items-center gap-2">
                    <RotateCcw className="w-5 h-5" /> 비밀번호 초기화 확인
                  </h2>
                </div>
                <div className="p-6 space-y-4">
                  <p className="text-navy-700 text-sm">
                    <strong>{s?.name ?? resetConfirmId}</strong> 학생의 비밀번호를
                    학번(<span className="font-mono text-blue-600">{resetConfirmId}</span>)으로 초기화하시겠습니까?
                  </p>
                  <p className="text-xs text-navy-500">초기화 후 학생은 학번으로 로그인하여 비밀번호를 직접 변경할 수 있습니다.</p>
                  <div className="flex gap-3">
                    <button onClick={() => setResetConfirmId(null)}
                      className="flex-1 py-2 border border-navy-200 text-navy-700 rounded-xl hover:bg-navy-50 transition-colors text-sm">
                      취소
                    </button>
                    <button
                      onClick={() => s && handleResetPassword(s.id, s.name)}
                      disabled={resetLoading}
                      className="flex-1 py-2 bg-amber-500 text-white rounded-xl hover:bg-amber-600 disabled:opacity-50 transition-colors text-sm font-semibold flex items-center justify-center gap-2"
                    >
                      {resetLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                      초기화
                    </button>
                  </div>
                </div>
              </div>
            </div>,
            document.body,
          );
        })()}

        {/* ── AI 일괄 Upsert 미리보기 모달 ── */}
        {showBulkPreview && createPortal(
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh]">
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 text-white flex items-center justify-between">
                <div>
                  <h2 className="font-bold flex items-center gap-2">
                    <Eye className="w-5 h-5" /> 파싱 결과 미리보기
                  </h2>
                  <p className="text-blue-200 text-xs mt-0.5">
                    신규 {bulkParsed.filter(p => p.isNew).length}명 등록 +
                    기존 {bulkParsed.filter(p => !p.isNew).length}명 업데이트
                  </p>
                </div>
                <button onClick={() => setShowBulkPreview(false)} className="p-1 hover:bg-white/20 rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 범례 */}
              <div className="px-5 py-2.5 border-b border-navy-100 bg-navy-50 flex items-center gap-4 text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span className="text-navy-600">신규 등록</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                  <span className="text-navy-600">기존 정보 업데이트 (비밀번호·상태 보존)</span>
                </span>
              </div>

              <div className="overflow-y-auto flex-1">
                <table className="w-full text-sm">
                  <thead className="bg-navy-50 border-b border-navy-100 sticky top-0">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-navy-600 w-8">#</th>
                      <th className="px-4 py-2 text-center text-xs font-semibold text-navy-600 w-20">구분</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-navy-600">학번</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-navy-600">이름</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-navy-600">소속</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-navy-600">초기 비밀번호</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-100">
                    {bulkParsed.map((p, i) => (
                      <tr key={p.id} className={`transition-colors ${p.isNew ? 'bg-emerald-50/40 hover:bg-emerald-50' : 'bg-blue-50/30 hover:bg-blue-50'}`}>
                        <td className="px-4 py-2 text-xs text-navy-400">{i + 1}</td>
                        <td className="px-4 py-2 text-center">
                          {p.isNew ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-xs font-bold">
                              <Plus className="w-2.5 h-2.5" /> 신규
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full text-xs font-bold">
                              <RefreshCw className="w-2.5 h-2.5" /> 수정
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2 font-mono text-xs text-navy-700">{p.id}</td>
                        <td className="px-4 py-2 font-medium text-navy-800">{p.name}</td>
                        <td className="px-4 py-2 text-xs text-navy-500">
                          {p.department
                            ? <span className="px-1.5 py-0.5 bg-white border border-navy-200 rounded text-navy-700">{p.department}</span>
                            : <span className="text-navy-300">-</span>
                          }
                        </td>
                        <td className="px-4 py-2 font-mono text-xs text-blue-600">
                          {p.isNew ? p.id : <span className="text-navy-300">변경 없음</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-6 py-4 border-t border-navy-100 bg-gray-50 flex items-center gap-3">
                <div className="flex-1 text-xs text-navy-500">
                  총 {bulkParsed.length}행 처리됩니다. 계속하시겠습니까?
                </div>
                <button onClick={() => setShowBulkPreview(false)}
                  className="px-4 py-2 border border-navy-200 text-navy-700 rounded-lg hover:bg-navy-50 text-sm">
                  취소
                </button>
                <button
                  onClick={handleBulkSave}
                  disabled={bulkSaving}
                  className="px-5 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 text-sm font-semibold flex items-center gap-2 shadow-sm"
                >
                  {bulkSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                  최종 등록 ({bulkParsed.length}명)
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
      </div>
    );
  };

  // ── RENDER: Exam creation form ────────────────────────────────────────────────
  const renderExamForm = () => {
    if (examMode === 6) return renderHybridPanel();

    return (
      <div className="bg-white rounded-xl shadow border border-navy-100 p-5 space-y-4">
        {/* ── Mode 1: DB 전범위 랜덤 ── */}
        {examMode === 1 && (
          <>
            <div className="bg-blue-50 rounded-xl p-4 border border-blue-200 text-sm text-blue-800">
              <p className="font-semibold mb-1">국시 정격 전체 교시(총 250문항)로 추출됩니다</p>
              <p className="text-blue-600 text-xs">DB에 등록된 전체 문항에서 최대 250문항을 무작위 추출 · 셔플합니다. 시험 시간 225분 고정.</p>
              <p className="mt-2 text-xs text-blue-500">현재 DB 문항 수: <strong className="text-blue-800">{bankQuestions.length}문항</strong></p>
            </div>
            <div>
              <label className="block text-xs font-medium text-navy-600 mb-1">시험명 <span className="text-red-500">*</span></label>
              <input value={m1Name} onChange={e => setM1Name(e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none ${!m1Name.trim() ? 'border-red-300 bg-red-50' : 'border-navy-200'}`}
                placeholder="시험명을 입력하세요 (필수)" />
            </div>
          </>
        )}

        {/* ── Mode 2: DB 교시별 지정 ── */}
        {examMode === 2 && (
          <>
            <div>
              <label className="block text-xs font-medium text-navy-600 mb-1">교시 선택</label>
              <select value={m2Period} onChange={e => {
                const p = Number(e.target.value) as 1|2|3;
                setM2Period(p);
                setM2Duration(examPeriods.find(ep => ep.period === p)?.durationMinutes ?? 75);
              }} className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none">
                {examPeriods.map(p => (
                  <option key={p.period} value={p.period}>
                    {p.title} ({p.totalQuestions}문항)
                  </option>
                ))}
              </select>
              <p className="text-xs text-navy-500 mt-1">
                해당 교시 DB 문항: <strong>{bankQuestions.filter(q => q.examPeriod === m2Period).length}</strong>문항 등록 /
                정격 {examPeriods.find(p => p.period === m2Period)?.totalQuestions}문항 추출
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">시험명 <span className="text-red-500">*</span></label>
                <input value={m2Name} onChange={e => setM2Name(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none ${!m2Name.trim() ? 'border-red-300 bg-red-50' : 'border-navy-200'}`}
                  placeholder="시험명을 입력하세요 (필수)" />
              </div>
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">시험 시간 (분)</label>
                <input type="number" min={10} max={300} value={m2Duration}
                  onChange={e => setM2Duration(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none" />
              </div>
            </div>
          </>
        )}

        {/* ── Mode 3: DB 단일과목 ── */}
        {examMode === 3 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">교시</label>
                <select value={m3Period} onChange={e => { setM3Period(Number(e.target.value) as 1|2|3); setM3Subject(''); }}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none">
                  {examPeriods.map(p => <option key={p.period} value={p.period}>{p.title}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">세부과목 선택 *</label>
                <select value={m3Subject} onChange={e => setM3Subject(e.target.value)}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none">
                  <option value="">-- 세부과목 선택 --</option>
                  {m3ChapterOpts.map(opt => <option key={opt.key} value={opt.name}>{opt.name}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">출제 문항 수</label>
                <input type="number" min={1} max={200} value={m3Count}
                  onChange={e => setM3Count(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">시험 시간 (분)</label>
                <input type="number" min={10} max={300} value={m3Duration}
                  onChange={e => setM3Duration(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">시험명 <span className="text-red-500">*</span></label>
                <input value={m3Name} onChange={e => setM3Name(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none ${!m3Name.trim() ? 'border-red-300 bg-red-50' : 'border-navy-200'}`}
                  placeholder="시험명을 입력하세요 (필수)" />
              </div>
            </div>
            {m3Subject && (
              <p className="text-xs text-navy-500">
                해당 세부과목 DB 문항: <strong>{bankQuestions.filter(q => questionMatchesChapterKey(q, `${m3Period}-${m3Subject}`)).length}</strong>문항 등록됨
              </p>
            )}
          </>
        )}

        {/* ── Mode 4: AI 파싱 전범위 ── */}
        {examMode === 4 && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">시험명 <span className="text-red-500">*</span></label>
                <input value={m4Name} onChange={e => setM4Name(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none ${!m4Name.trim() ? 'border-red-300 bg-red-50' : 'border-navy-200'}`}
                  placeholder="시험명을 입력하세요 (필수)" />
              </div>
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">시험 시간 (분)</label>
                <input type="number" min={10} max={300} value={m4Duration}
                  onChange={e => setM4Duration(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">교시 지정 (메타)</label>
                <select value={m4Period} onChange={e => setM4Period(Number(e.target.value) as 1|2|3)}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none">
                  {examPeriods.map(p => <option key={p.period} value={p.period}>{p.period}교시</option>)}
                </select>
              </div>
            </div>
            <AIPastePanel
              qText={m4QText} onQText={setM4QText}
              aText={m4AText} onAText={setM4AText}
              parsing={m4Parsing} parsed={m4Parsed}
              period={m4Period}
              onParse={handleM4Parse}
              onClearParsed={() => setM4Parsed([])}
            />
          </>
        )}

        {/* ── Mode 5: AI 파싱 단일과목 ── */}
        {examMode === 5 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">교시</label>
                <select value={m5Period} onChange={e => { setM5Period(Number(e.target.value) as 1|2|3); setM5Subject(''); }}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none">
                  {examPeriods.map(p => <option key={p.period} value={p.period}>{p.title}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">세부과목 선택 *</label>
                <select value={m5Subject} onChange={e => setM5Subject(e.target.value)}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none">
                  <option value="">-- 세부과목 선택 --</option>
                  {m5ChapterOpts.map(opt => <option key={opt.key} value={opt.name}>{opt.name}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">출제 문항 수</label>
                <input type="number" min={1} max={200} value={m5Count}
                  onChange={e => setM5Count(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">시험 시간 (분)</label>
                <input type="number" min={10} max={300} value={m5Duration}
                  onChange={e => setM5Duration(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">시험명 <span className="text-red-500">*</span></label>
                <input value={m5Name} onChange={e => setM5Name(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none ${!m5Name.trim() ? 'border-red-300 bg-red-50' : 'border-navy-200'}`}
                  placeholder="시험명을 입력하세요 (필수)" />
              </div>
            </div>
            <AIPastePanel
              qText={m5QText} onQText={setM5QText}
              aText={m5AText} onAText={setM5AText}
              parsing={m5Parsing} parsed={m5Parsed}
              period={m5Period}
              onParse={handleM5Parse}
              onClearParsed={() => setM5Parsed([])}
            />
          </>
        )}

        {examMode !== 6 && (
          <div className="flex gap-2">
            {(examMode === 4 && m4Parsed.length > 0) && (
              <button
                onClick={() => handleSaveToBank(m4Parsed, m4Period, '전범위 파싱 문항', '', setM4Saving)}
                disabled={m4Saving}
                className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors text-sm flex items-center justify-center gap-2"
              >
                {m4Saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                문제 은행에 저장 ({m4Parsed.length}문항)
              </button>
            )}
            {(examMode === 5 && m5Parsed.length > 0) && (
              <button
                onClick={() => handleSaveToBank(m5Parsed, m5Period, m5Subject || '파싱 문항', '', setM5Saving)}
                disabled={m5Saving}
                className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors text-sm flex items-center justify-center gap-2"
              >
                {m5Saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                문제 은행에 저장 ({m5Parsed.length}문항)
              </button>
            )}
            <button onClick={handleCreateExam}
              className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-colors text-sm flex items-center justify-center gap-2">
              <Hash className="w-4 h-4" /> 시험 생성
            </button>
          </div>
        )}
      </div>
    );
  };

  // ── RENDER: Hybrid panel (mode 6) ──────────────────────────────────────────
  const renderHybridPanel = () => {
    const pinnedCount = h6PinnedIds.size;
    const inlineCount = h6InlineQs.length;
    const autoCount = Math.max(0, h6TotalCount - pinnedCount - inlineCount);

    return (
      <div className="bg-white rounded-xl shadow border border-navy-100 p-5 space-y-5">
        {/* Header */}
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-3 md:col-span-1">
            <label className="block text-xs font-medium text-navy-700 mb-1">시험명 <span className="text-red-500">*</span></label>
            <input value={h6Name} onChange={e => setH6Name(e.target.value)}
              className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none"
              placeholder="예: 1학기 중간고사, 5주차 퀴즈" />
          </div>
          <div>
            <label className="block text-xs font-medium text-navy-700 mb-1">시험 시간 (분)</label>
            <input type="number" min={5} max={300} value={h6Duration}
              onChange={e => setH6Duration(Number(e.target.value))}
              className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none" />
          </div>
          <div>
            <label className="block text-xs font-medium text-navy-700 mb-1">총 출제 문항 수</label>
            <input type="number" min={1} max={500} value={h6TotalCount}
              onChange={e => setH6TotalCount(Number(e.target.value))}
              className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none" />
          </div>
        </div>

        {/* Subject checkboxes — grouped by period, chapter-level */}
        <div>
          <label className="block text-xs font-semibold text-navy-700 mb-2">세부과목 선택 *</label>
          <div className="space-y-3">
            {([1, 2, 3] as const).map(period => {
              const opts = allChapterOpts.filter(o => o.period === period);
              const periodInfo = examPeriods.find(p => p.period === period)!;
              const periodSubtitle = periodInfo.title.includes(':') ? periodInfo.title.split(':')[1].trim() : periodInfo.title;
              return (
                <div key={period}>
                  <p className="text-xs font-bold text-navy-500 mb-1.5">
                    {period}교시 <span className="font-normal text-navy-400">— {periodSubtitle}</span>
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5">
                    {opts.map(opt => {
                      const checked = h6SelectedSubjects.has(opt.key);
                      return (
                        <label key={opt.key}
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border cursor-pointer text-xs transition-colors ${
                            checked ? 'bg-blue-50 border-blue-400 text-blue-800' : 'bg-white border-navy-200 text-navy-600 hover:bg-navy-50'
                          }`}>
                          <input type="checkbox" checked={checked}
                            onChange={() => {
                              const next = new Set(h6SelectedSubjects);
                              checked ? next.delete(opt.key) : next.add(opt.key);
                              setH6SelectedSubjects(next);
                            }}
                            className="w-3.5 h-3.5 accent-blue-500 flex-shrink-0" />
                          <span>{opt.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Keyword filter + question pool */}
        {h6SelectedSubjects.size > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Search className="w-4 h-4 text-navy-400" />
              <input value={h6Keyword} onChange={e => setH6Keyword(e.target.value)}
                className="flex-1 px-3 py-1.5 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none"
                placeholder="키워드 필터 (빈칸이면 전체)" />
              {h6Keyword && (
                <button onClick={() => setH6Keyword('')} className="p-1 hover:bg-navy-100 rounded-lg">
                  <X className="w-4 h-4 text-navy-400" />
                </button>
              )}
            </div>
            <p className="text-xs text-navy-500 mb-2">{h6FilteredPool.length}문항 — 📌 고정: {pinnedCount}개</p>
            <div className="max-h-52 overflow-y-auto border border-navy-200 rounded-xl divide-y divide-navy-100">
              {h6FilteredPool.slice(0, 100).map(q => {
                const isPinned = h6PinnedIds.has(q.id);
                return (
                  <div key={q.id}
                    className={`flex items-start gap-2 px-3 py-2 text-xs hover:bg-navy-50 transition-colors ${isPinned ? 'bg-amber-50' : ''}`}>
                    <button onClick={() => {
                      const next = new Set(h6PinnedIds);
                      isPinned ? next.delete(q.id) : next.add(q.id);
                      setH6PinnedIds(next);
                    }}
                      className={`flex-shrink-0 mt-0.5 p-1 rounded ${isPinned ? 'text-amber-500' : 'text-navy-300 hover:text-blue-500'}`}
                      title={isPinned ? '고정 해제' : '고정'}>
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <span className="text-navy-400">[{q.examPeriod}교시 {q.subject}]</span>{' '}
                      <span className="text-navy-800 line-clamp-2">{q.question}</span>
                    </div>
                  </div>
                );
              })}
              {h6FilteredPool.length === 0 && <div className="px-3 py-4 text-xs text-navy-400 text-center">해당 조건의 문항이 없습니다.</div>}
              {h6FilteredPool.length > 100 && <div className="px-3 py-2 text-xs text-navy-400 text-center">상위 100건만 표시. 키워드를 입력하면 범위를 좁힐 수 있습니다.</div>}
            </div>
          </div>
        )}

        {/* ── AI 즉석 파싱 섹션 ── */}
        <div className="border border-dashed border-amber-300 rounded-xl p-4 bg-amber-50/30 space-y-3">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500" />
            <span className="text-sm font-semibold text-navy-700">🔥 AI 즉석 파싱 — 한글/메모장 문제 붙여넣기</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-navy-600 mb-1">파싱 후 교시 지정</label>
              <select value={h6ParsePeriod} onChange={e => setH6ParsePeriod(Number(e.target.value) as 1|2|3)}
                className="w-full px-2 py-1.5 border border-navy-200 rounded-lg text-xs focus:ring-1 focus:ring-amber-400 focus:outline-none">
                {examPeriods.map(p => <option key={p.period} value={p.period}>{p.period}교시</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-navy-600 mb-1">파싱 후 과목명</label>
              <input value={h6ParseSubject} onChange={e => setH6ParseSubject(e.target.value)}
                className="w-full px-2 py-1.5 border border-navy-200 rounded-lg text-xs focus:ring-1 focus:ring-amber-400 focus:outline-none"
                placeholder="AI 파싱 문항" />
            </div>
          </div>
          <AIPastePanel
            compact
            qText={h6QText} onQText={setH6QText}
            aText={h6AText} onAText={setH6AText}
            parsing={h6Parsing} parsed={h6ParsedQs}
            period={h6ParsePeriod}
            onParse={handleH6Parse}
            onClearParsed={() => setH6ParsedQs([])}
          />
          {h6ParsedQs.length > 0 && (
            <button onClick={applyH6ParsedToInline}
              className="w-full py-2 bg-amber-500 text-white rounded-xl text-sm font-semibold hover:bg-amber-600 transition-colors flex items-center justify-center gap-2">
              <CheckCircle className="w-4 h-4" /> {h6ParsedQs.length}문항을 즉석 문항 목록에 적재
            </button>
          )}
        </div>

        {/* Manual quick-add */}
        <div className="border border-dashed border-navy-300 rounded-xl p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-navy-700">수동 즉석 문항 추가</span>
            <button onClick={() => setH6ShowAddForm(!h6ShowAddForm)}
              className="flex items-center gap-1 text-xs px-2 py-1 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100">
              {h6ShowAddForm ? <ChevronUp className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {h6ShowAddForm ? '접기' : '추가하기'}
            </button>
          </div>
          {h6ShowAddForm && (
            <div className="space-y-2">
              <textarea value={h6NewQ.question}
                onChange={e => setH6NewQ(p => ({ ...p, question: e.target.value }))}
                rows={2} placeholder="문제 내용"
                className="w-full px-2 py-1.5 border border-navy-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-400 focus:outline-none" />
              <div className="grid grid-cols-5 gap-1">
                {h6NewQ.options.map((o, i) => (
                  <div key={i} className="flex items-center gap-1">
                    <input type="radio" name="h6correct" checked={h6NewQ.correctAnswer === i}
                      onChange={() => setH6NewQ(p => ({ ...p, correctAnswer: i }))}
                      className="w-3 h-3 accent-green-500" />
                    <input value={o}
                      onChange={e => {
                        const opts = [...h6NewQ.options] as [string,string,string,string,string];
                        opts[i] = e.target.value;
                        setH6NewQ(p => ({ ...p, options: opts }));
                      }}
                      placeholder={`보기 ${i + 1}`}
                      className={`flex-1 min-w-0 px-1.5 py-1 border rounded text-xs focus:outline-none ${h6NewQ.correctAnswer === i ? 'border-green-400 bg-green-50' : 'border-navy-200'}`} />
                  </div>
                ))}
              </div>
              <button onClick={handleAddInlineQ}
                className="w-full py-1.5 bg-blue-500 text-white rounded-lg text-xs hover:bg-blue-600">즉석 문항 추가</button>
            </div>
          )}
          {h6InlineQs.length > 0 && (
            <div className="mt-2 space-y-1">
              {h6InlineQs.map((q, i) => (
                <div key={q.id} className="flex items-center gap-2 text-xs bg-white border border-navy-200 rounded-lg px-2 py-1.5">
                  <span className="text-navy-400 flex-shrink-0">즉석 {i + 1}.</span>
                  <span className="flex-1 truncate text-navy-700">{q.question}</span>
                  <button onClick={() => setH6InlineQs(prev => prev.filter(x => x.id !== q.id))}
                    className="text-red-400 hover:text-red-600 flex-shrink-0"><X className="w-3 h-3" /></button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Composition summary */}
        <div className="bg-navy-50 rounded-xl px-4 py-3 flex flex-wrap items-center gap-4 text-sm">
          <span className="text-navy-500">📌 고정 <strong className="text-navy-800 ml-1">{pinnedCount}</strong></span>
          <span className="text-navy-500">✏️ 즉석 <strong className="text-navy-800 ml-1">{inlineCount}</strong></span>
          <span className="text-navy-500">🎲 랜덤 <strong className="text-navy-800 ml-1">{autoCount}</strong></span>
          <span className="ml-auto text-navy-500">총 <strong className="text-blue-600 ml-1">{Math.min(h6TotalCount, pinnedCount + inlineCount + h6FilteredPool.length)}문항</strong></span>
        </div>

        <button onClick={handleCreateHybridExam}
          className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 transition-all text-sm flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4" /> 셔플 후 하이브리드 시험 생성
        </button>
      </div>
    );
  };

  // ── RENDER: Exam list ──────────────────────────────────────────────────────
  const renderExamList = () => (
    <div className="bg-white rounded-xl shadow border border-navy-100 overflow-hidden">
      <div className="px-5 py-3 bg-navy-50 border-b border-navy-200 flex items-center justify-between">
        <span className="font-semibold text-navy-800">출제된 시험 목록</span>
        <span className="text-sm text-navy-500">{liveExams.length}개</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-navy-50 border-b border-navy-100">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold text-navy-600">시험명</th>
              <th className="px-4 py-2 text-center text-xs font-semibold text-navy-600">상태</th>
              <th className="px-4 py-2 text-center text-xs font-semibold text-navy-600">문항</th>
              <th className="px-4 py-2 text-center text-xs font-semibold text-navy-600">응시자</th>
              <th className="px-4 py-2 text-center text-xs font-semibold text-navy-600">남은 시간</th>
              <th className="px-4 py-2 text-center text-xs font-semibold text-navy-600">제어</th>
              <th className="px-4 py-2 text-center text-xs font-semibold text-navy-600">인쇄</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-100">
            {liveExams.map(exam => {
              const remaining = getExamRemaining(exam);
              const qCount = (exam.questionIds?.length ?? 0) + (exam.inlineQuestions?.length ?? 0);
              const results = getResultsByExam(exam.id);
              return (
                <tr key={exam.id} className="hover:bg-navy-50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-medium text-navy-800">{exam.name}</div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-blue-100 text-blue-800 rounded-full text-xs font-bold font-mono tracking-widest">
                        🔐 {exam.entryCode}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {exam.status === 'waiting' && <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 rounded-full text-xs font-bold">대기중</span>}
                    {exam.status === 'in-progress' && <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs font-bold animate-pulse">진행중</span>}
                    {exam.status === 'completed' && <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full text-xs font-bold">종료</span>}
                  </td>
                  <td className="px-4 py-3 text-center font-mono text-xs text-navy-700">{qCount}문항</td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => setResultsModalExamId(exam.id)}
                      className="text-xs text-blue-600 hover:underline">
                      {results.length}명{results.length > 0 && ' → 결과'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center font-mono text-sm">
                    {remaining ? <span className={remaining === '00:00' ? 'text-red-500' : 'text-green-600'}>{remaining}</span> : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-1 flex-wrap">
                      {exam.status === 'waiting' && (
                        <button onClick={() => startExam(exam.id)}
                          className="px-2.5 py-1 bg-green-500 text-white rounded-lg text-xs hover:bg-green-600 flex items-center gap-1">
                          <Play className="w-3 h-3" /> 시작
                        </button>
                      )}
                      {exam.status === 'in-progress' && (
                        <button onClick={() => endExam(exam.id)}
                          className="px-2.5 py-1 bg-red-500 text-white rounded-lg text-xs hover:bg-red-600 flex items-center gap-1">
                          <Square className="w-3 h-3" /> 종료
                        </button>
                      )}
                      <button onClick={() => setResultsModalExamId(exam.id)}
                        className="px-2.5 py-1 bg-blue-500 text-white rounded-lg text-xs hover:bg-blue-600">결과</button>
                      <button onClick={() => setConfirmDeleteExamId(exam.id)}
                        className="px-2 py-1 bg-red-100 text-red-600 rounded-lg text-xs hover:bg-red-200 flex items-center gap-1">
                        <Trash2 className="w-3 h-3" /> 삭제
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-1 flex-wrap">
                      <button onClick={() => handlePrint('exam', exam.id)} title="시험지 인쇄"
                        className="flex items-center gap-1 px-2 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs hover:bg-slate-200">
                        <Printer className="w-3 h-3" /> 시험지
                      </button>
                      <button onClick={() => handlePrint('answers', exam.id)} title="정답 및 해설지"
                        className="flex items-center gap-1 px-2 py-1 bg-amber-50 text-amber-700 rounded-lg text-xs hover:bg-amber-100">
                        <FileText className="w-3 h-3" /> 정답지
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {liveExams.length === 0 && (
              <tr><td colSpan={7} className="px-5 py-8 text-center text-navy-400 text-sm">아직 출제된 시험이 없습니다.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  // ── RENDER: Exams tab ─────────────────────────────────────────────────────
  const renderExamsTab = () => {
    const modes: { id: ExamModeType; label: string; sub: string; icon: React.ReactNode; color: string }[] = [
      { id: 1, label: 'DB 기반 전범위 랜덤', sub: '250문항', icon: <Layers className="w-4 h-4" />, color: 'blue' },
      { id: 2, label: 'DB 기반 교시별 지정', sub: '교시 고정', icon: <GraduationCap className="w-4 h-4" />, color: 'blue' },
      { id: 3, label: 'DB 기반 단일과목', sub: '문항수 지정', icon: <BookOpen className="w-4 h-4" />, color: 'blue' },
      { id: 4, label: 'AI 파싱 국시 전범위', sub: '텍스트 → 전체', icon: <Wand2 className="w-4 h-4" />, color: 'amber' },
      { id: 5, label: 'AI 파싱 단일과목', sub: '텍스트 → 과목', icon: <Wand2 className="w-4 h-4" />, color: 'amber' },
      { id: 6, label: '하이브리드 종합 출제', sub: 'DB+AI+필터 융합', icon: <Zap className="w-4 h-4" />, color: 'purple' },
    ];

    const colorMap: Record<string, string> = {
      blue: 'bg-blue-600 text-white',
      amber: 'bg-amber-500 text-white',
      purple: 'bg-gradient-to-r from-blue-600 to-blue-700 text-white',
    };
    const inactiveMap: Record<string, string> = {
      blue: 'bg-navy-100 text-navy-700 hover:bg-blue-50 hover:text-blue-700',
      amber: 'bg-navy-100 text-navy-700 hover:bg-amber-50 hover:text-amber-700',
      purple: 'bg-navy-100 text-navy-700 hover:bg-blue-50 hover:text-blue-700',
    };

    return (
      <div className="space-y-6">
        {/* 6-mode selector */}
        <div className="bg-white rounded-xl shadow border border-navy-100 p-4">
          <p className="text-xs font-semibold text-navy-600 mb-3">출제 유형 선택</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {modes.map(m => (
              <button key={m.id} onClick={() => setExamMode(m.id)}
                className={`flex items-start gap-3 px-4 py-3 rounded-xl text-sm transition-all shadow-sm ${
                  examMode === m.id ? colorMap[m.color] : inactiveMap[m.color]
                }`}>
                <span className="mt-0.5 flex-shrink-0">{m.icon}</span>
                <span className="text-left">
                  <span className="font-semibold block leading-tight">{m.label}</span>
                  <span className={`text-xs ${examMode === m.id ? 'text-white/75' : 'text-navy-400'}`}>{m.sub}</span>
                </span>
              </button>
            ))}
          </div>
          {/* Mode descriptions */}
          <div className="mt-3 px-3 py-2 bg-navy-50 rounded-lg text-xs text-navy-500">
            {examMode === 1 && '기존 문항 전체에서 250문항 랜덤 추출 — 교시 선택 없음'}
            {examMode === 2 && '1, 2, 3교시 중 특정 교시 정격 문항 수 출제'}
            {examMode === 3 && '특정 과목 및 출제 문항 수 직접 지정 — 과목명만 표시'}
            {examMode === 4 && '텍스트/한글 파일 파싱 → 전범위 즉시 생성 (DB 저장 없이 라이브 시험지로 직결)'}
            {examMode === 5 && '텍스트/한글 파일 파싱 → 특정 과목 지정 + 문항 수 설정'}
            {examMode === 6 && '과목 교차 선택 + 키워드 필터링 + AI 즉석 파싱 — 3대 소스 융합 후 셔플 출제'}
          </div>
        </div>
        {renderExamForm()}
        {renderExamList()}
      </div>
    );
  };

  // ── RENDER: Modals ──────────────────────────────────────────────────────────
  const renderConfirmDeleteModal = () => {
    if (!confirmDeleteExamId) return null;
    const exam = liveExams.find(e => e.id === confirmDeleteExamId);
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
          <h3 className="text-lg font-bold text-navy-800 mb-2">시험 삭제</h3>
          <p className="text-navy-600 text-sm mb-4">
            <strong>"{exam?.name}"</strong> 시험을 삭제하시겠습니까?<br />모든 응시 기록도 함께 삭제됩니다.
          </p>
          <div className="flex gap-3 justify-end">
            <button onClick={() => setConfirmDeleteExamId(null)}
              className="px-5 py-2 border border-navy-200 text-navy-600 rounded-xl text-sm hover:bg-navy-50">취소</button>
            <button onClick={() => { deleteExam(confirmDeleteExamId); setConfirmDeleteExamId(null); }}
              className="px-5 py-2 bg-red-500 text-white rounded-xl text-sm hover:bg-red-600 flex items-center gap-2">
              <Trash2 className="w-4 h-4" /> 삭제
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderResultsModal = () => {
    if (!resultsModalExamId) return null;
    const exam = liveExams.find(e => e.id === resultsModalExamId);
    const results = getResultsByExam(resultsModalExamId);
    const avgPct = results.length > 0 ? results.reduce((s, r) => s + r.percentage, 0) / results.length : 0;

    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-navy-800 to-blue-700 text-white flex-shrink-0">
            <div>
              <h3 className="text-lg font-bold">{exam?.name ?? '시험 결과'}</h3>
              <p className="text-xs text-blue-200 font-mono">{resultsModalExamId}</p>
            </div>
            <button onClick={() => setResultsModalExamId(null)} className="p-1.5 hover:bg-white/20 rounded-lg"><X className="w-5 h-5" /></button>
          </div>
          <div className="flex items-center gap-6 px-6 py-3 bg-navy-50 border-b border-navy-100 flex-shrink-0 flex-wrap">
            <div className="text-center"><p className="text-xs text-navy-500">응시 인원</p><p className="text-2xl font-bold text-navy-800">{results.length}명</p></div>
            <div className="w-px h-8 bg-navy-200" />
            <div className="text-center"><p className="text-xs text-navy-500">평균</p><p className={`text-2xl font-bold ${avgPct >= 60 ? 'text-green-600' : 'text-red-500'}`}>{avgPct.toFixed(1)}%</p></div>
            <div className="w-px h-8 bg-navy-200" />
            <div className="text-center"><p className="text-xs text-navy-500">합격</p><p className="text-2xl font-bold text-green-600">{results.filter(r => r.passed).length}명</p></div>
            <div className="w-px h-8 bg-navy-200" />
            <div className="text-center"><p className="text-xs text-navy-500">불합격</p><p className="text-2xl font-bold text-red-500">{results.filter(r => !r.passed).length}명</p></div>
          </div>
          <div className="overflow-y-auto flex-1">
            {results.length === 0 ? (
              <div className="px-6 py-12 text-center text-navy-400"><Users className="w-10 h-10 mx-auto mb-2 opacity-30" /><p>아직 제출된 결과가 없습니다.</p></div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-navy-50 border-b border-navy-200 sticky top-0">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-navy-600">이름</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-navy-600">학번</th>
                    <th className="px-4 py-2 text-center text-xs font-semibold text-navy-600">맞춘 문항</th>
                    <th className="px-4 py-2 text-center text-xs font-semibold text-navy-600">점수</th>
                    <th className="px-4 py-2 text-center text-xs font-semibold text-navy-600">합격</th>
                    <th className="px-4 py-2 text-center text-xs font-semibold text-navy-600">작업</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-100">
                  {results.map(r => (
                    <tr key={r.id ?? r.submittedAt} className="hover:bg-navy-50">
                      <td className="px-4 py-2 font-medium text-navy-800">{r.userName}</td>
                      <td className="px-4 py-2 font-mono text-xs text-navy-500">{r.userId}</td>
                      <td className="px-4 py-2 text-center">{r.totalScore}/{r.totalQuestions}</td>
                      <td className="px-4 py-2 text-center">
                        <span className={`font-bold ${r.percentage >= 60 ? 'text-green-600' : 'text-red-500'}`}>
                          {r.percentage.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-4 py-2 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${r.passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                          {r.passed ? '합격' : '불합격'}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {r.id && (
                            <button onClick={() => handlePrint('student', resultsModalExamId, r)}
                              className="flex items-center gap-1 px-2 py-1 bg-green-50 text-green-700 rounded-lg text-xs hover:bg-green-100">
                              <Award className="w-3 h-3" /> 성적표
                            </button>
                          )}
                          {r.id && (
                            <button onClick={async () => {
                              if (confirm(`${r.userName}의 응시 기록을 삭제하시겠습니까?`)) {
                                await deleteExamResult(r.id!);
                              }
                            }} className="flex items-center gap-1 px-2 py-1 bg-red-50 text-red-600 rounded-lg text-xs hover:bg-red-100">
                              <UserX className="w-3 h-3" /> 삭제
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="px-6 py-3 border-t border-navy-100 flex justify-end bg-gray-50 flex-shrink-0">
            <button onClick={() => setResultsModalExamId(null)}
              className="px-5 py-2 bg-navy-700 text-white rounded-xl text-sm hover:bg-navy-800">닫기</button>
          </div>
        </div>
      </div>
    );
  };

  // ── RENDER: Print overlay ──────────────────────────────────────────────────
  const renderPrintOverlay = () => {
    if (!printCtx) return null;
    return createPortal(
      <div id="print-overlay">
        {printCtx.type === 'exam' && <PrintExamPaper ctx={printCtx} />}
        {printCtx.type === 'answers' && <PrintAnswerSheet ctx={printCtx} />}
        {printCtx.type === 'student' && <PrintStudentReport ctx={printCtx} />}
      </div>,
      document.body,
    );
  };

  // ── Main layout ───────────────────────────────────────────────────────────
  const tabs: { key: TabType; label: string; icon: React.ReactNode }[] = [
    { key: 'students', label: '학생 명단 관리', icon: <Users className="w-5 h-5" /> },
    { key: 'questions', label: '문항 관리', icon: <Database className="w-5 h-5" /> },
    { key: 'exams', label: '라이브 시험 관리', icon: <BarChart3 className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-50 via-white to-blue-50">
      <header className="bg-gradient-to-r from-navy-800 to-blue-700 text-white shadow-lg no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold">교수 관리자 패널</h1>
                <p className="text-sm text-blue-200">{user?.name} 교수</p>
              </div>
            </div>
            <button onClick={logout}
              className="flex items-center space-x-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors">
              <LogOut className="w-4 h-4" /><span>로그아웃</span>
            </button>
          </div>
          <div className="flex gap-1 pb-1">
            {tabs.map(t => (
              <button key={t.key} onClick={() => setActiveTab(t.key)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-t-xl text-sm font-medium transition-colors ${
                  activeTab === t.key ? 'bg-white text-navy-800 shadow-sm' : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}>
                {t.icon}{t.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 no-print">
        {activeTab === 'students' && renderStudentsTab()}
        {activeTab === 'questions' && <QuestionBankDashboard />}
        {activeTab === 'exams' && renderExamsTab()}
      </main>

      {examToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 bg-navy-800 text-white px-5 py-3 rounded-xl shadow-2xl text-sm font-medium no-print">
          <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" />
          {examToast}
        </div>
      )}

      {renderConfirmDeleteModal()}
      {renderResultsModal()}
      {renderPrintOverlay()}

      {/* ── Entry Code Reveal Modal ───────────────────────────────── */}
      {createdCode && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-6 text-white text-center">
              <CheckCircle className="w-10 h-10 mx-auto mb-3 text-white" />
              <h3 className="text-xl font-bold">시험 생성 완료!</h3>
              <p className="text-blue-200 text-sm mt-1">{createdCode.examName}</p>
            </div>
            <div className="px-6 py-6 text-center space-y-4">
              <div>
                <p className="text-xs font-semibold text-navy-500 uppercase tracking-wide mb-2">학생 입장 코드</p>
                <div className="flex justify-center gap-3">
                  {createdCode.code.split('').map((d, i) => (
                    <div key={i}
                      className="w-14 h-16 bg-blue-50 border-2 border-blue-300 rounded-xl flex items-center justify-center text-3xl font-bold text-blue-800 font-mono">
                      {d}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-navy-400 mt-3">이 코드를 학생들에게 공지하세요. 시험 목록에서도 확인할 수 있습니다.</p>
              </div>
              <button
                onClick={() => setCreatedCode(null)}
                className="w-full py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-colors">
                확인
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
