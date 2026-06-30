import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import {
  Search, Plus, Edit2, Trash2, Image as ImageIcon, RotateCcw,
  ChevronDown, Filter, AlertTriangle, Loader, Check, X, ImageOff,
  ClipboardPaste, CheckCircle, Zap, Database, RefreshCw, BookOpen,
  FileText,
} from 'lucide-react';
import { Question } from '../types';
import { examPeriods } from '../data/questions';
import { QuestionEditModal } from './QuestionEditModal';
import { useQuestions } from '../hooks/useQuestions';
import { useClipboardImage } from '../hooks/useClipboardImage';
import { parseQuestionsAndMerge, ParsedQuestion } from '../utils/questionParser';
import { mapNationalExamQuestion, MAX_QUESTION } from '../utils/nationalExamMapping';
import { getChapterOptions } from '../utils/subjectUtils';

// ── Image helpers ─────────────────────────────────────────────────────────────

const IMAGE_KEYWORDS = [
  '다음 그림', '다음 도표', '그림에서', '그림과 같이',
  '아래 그림', '위 그림', '그림을', '그림의', '그림',
  '이미지', '사진', '도표에서', '도표의',
];

function detectsImageNeeded(question: string): boolean {
  return IMAGE_KEYWORDS.some(kw => question.toLowerCase().includes(kw));
}

function isMissingImage(q: Question): boolean {
  return detectsImageNeeded(q.question) && !q.imageUrl;
}

// ── parsedToQuestions (with national exam mapping) ────────────────────────────

function parsedToQuestions(
  parsed: ParsedQuestion[],
  period: 1 | 2 | 3,
  fallbackSubject: string,
  fallbackChapter?: string,
  source?: string,
  useNationalMapping = true,
): Question[] {
  return parsed.map((p, idx) => {
    const opts = p.options.slice(0, 5);
    while (opts.length < 5) opts.push('');
    const mapping = useNationalMapping ? mapNationalExamQuestion(period, p.num) : null;
    return {
      id: `ai-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 5)}`,
      source: source || undefined,
      examPeriod: period,
      subject: mapping?.subject ?? fallbackSubject,
      chapter: mapping?.chapter ?? fallbackChapter ?? undefined,
      questionNumber: p.num,
      question: p.questionText,
      options: opts as [string, string, string, string, string],
      correctAnswer: p.answer,
      explanation: '',
    };
  });
}

// ── Parse preview sub-component ───────────────────────────────────────────────

const ParsePreview: React.FC<{
  parsed: ParsedQuestion[];
  period: 1 | 2 | 3;
  useMapping: boolean;
  fallbackChapter?: string;
  onClear: () => void;
}> = ({ parsed, period, useMapping, fallbackChapter, onClear }) => {
  const unconfirmed = parsed.filter(p => !p.answerConfirmed).length;
  return (
    <div className="border border-blue-200 rounded-xl overflow-hidden">
      <div className="bg-blue-50 px-4 py-2.5 flex items-center justify-between">
        <span className="text-sm font-semibold text-blue-800">
          파싱 결과: <strong>{parsed.length}문항</strong>
          {unconfirmed > 0 && (
            <span className="ml-2 text-amber-600 font-medium">⚠ {unconfirmed}문항 정답 미확인</span>
          )}
        </span>
        <button onClick={onClear} className="text-xs text-blue-500 hover:underline">초기화</button>
      </div>
      <div className="max-h-52 overflow-y-auto divide-y divide-navy-100">
        {parsed.slice(0, 40).map(p => {
          const mapping = useMapping ? mapNationalExamQuestion(period, p.num) : null;
          const chapterLabel = mapping?.chapter ?? fallbackChapter ?? null;
          return (
            <div
              key={p.num}
              className={`flex items-center gap-2 px-4 py-1.5 text-xs ${!p.answerConfirmed ? 'bg-amber-50' : ''}`}
            >
              <span className="text-navy-400 w-8 flex-shrink-0 font-mono">{p.num}번</span>
              {chapterLabel ? (
                <span className="flex-shrink-0 px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded font-medium">
                  {chapterLabel}
                </span>
              ) : (
                <span className="flex-shrink-0 px-1.5 py-0.5 bg-gray-100 text-gray-400 rounded">범위외</span>
              )}
              <span className="flex-1 text-navy-700 truncate">{p.questionText}</span>
              <span className={`flex-shrink-0 font-bold ${p.answerConfirmed ? 'text-green-600' : 'text-amber-500'}`}>
                {['①','②','③','④','⑤'][p.answer]}{!p.answerConfirmed && ' ?'}
              </span>
            </div>
          );
        })}
        {parsed.length > 40 && (
          <div className="px-4 py-1.5 text-xs text-navy-400 text-center">이하 {parsed.length - 40}문항…</div>
        )}
      </div>
    </div>
  );
};

// ── Registration panel sub-component ─────────────────────────────────────────

type RegisterMode = 'national' | 'single';

const RegisterPanel: React.FC<{
  addQuestions: (qs: Question[]) => Promise<{ inserted: number; updated: number; errors: string[] }>;
  onSuccess: (msg: string) => void;
}> = ({ addQuestions, onSuccess }) => {
  const [mode, setMode] = useState<RegisterMode>('national');

  // Shared
  const [qText, setQText] = useState('');
  const [aText, setAText] = useState('');
  const [source, setSource] = useState('');
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [parsed, setParsed] = useState<ParsedQuestion[]>([]);

  // National-mode period
  const [natPeriod, setNatPeriod] = useState<1|2|3>(1);

  // Single-subject mode
  const [singPeriod, setSingPeriod] = useState<1|2|3>(1);
  const [singChapter, setSingChapter] = useState('');
  const singChapterOpts = useMemo(() => getChapterOptions(singPeriod), [singPeriod]);
  const singSubjectForChapter = useMemo(() => {
    return singChapterOpts.find(o => o.name === singChapter)?.subjectGroup ?? '';
  }, [singChapterOpts, singChapter]);

  const resetParse = () => { setQText(''); setAText(''); setParsed([]); };

  const handleParse = () => {
    if (!qText.trim()) return;
    if (!source.trim()) { onSuccess('출처(회차)를 먼저 입력하세요.'); return; }
    setParsing(true);
    setTimeout(() => {
      setParsed(parseQuestionsAndMerge(qText, aText));
      setParsing(false);
    }, 0);
  };

  const handleSave = async () => {
    if (parsed.length === 0) return;
    setSaving(true);
    let qs: Question[];
    if (mode === 'national') {
      qs = parsedToQuestions(parsed, natPeriod, '미분류', undefined, source, true);
    } else {
      if (!singChapter) { onSuccess('소분류를 선택해 주세요.'); setSaving(false); return; }
      qs = parsedToQuestions(parsed, singPeriod, singSubjectForChapter, singChapter, source, false);
    }
    const { inserted, updated, errors } = await addQuestions(qs);
    setSaving(false);
    if (errors.length > 0) {
      onSuccess(`저장 오류: ${errors[0]}`);
    } else {
      onSuccess(`저장 완료 — 신규 ${inserted}문항, 업데이트 ${updated}문항`);
      resetParse();
    }
  };

  const tabs: { key: RegisterMode; label: string; desc: string; icon: React.ReactNode }[] = [
    {
      key: 'national',
      label: '국시 전범위 AI 파싱',
      desc: '번호 → 과목/소분류 자동 분류',
      icon: <FileText className="w-4 h-4" />,
    },
    {
      key: 'single',
      label: '단일 과목 AI 파싱',
      desc: '선택한 소분류로 일괄 매핑',
      icon: <Zap className="w-4 h-4" />,
    },
  ];

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-navy-100 overflow-hidden">
      {/* Tab bar */}
      <div className="flex border-b border-navy-100">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => { setMode(t.key); resetParse(); }}
            className={`flex-1 flex flex-col items-center gap-0.5 px-3 py-3 text-xs font-semibold transition-colors border-b-2 ${
              mode === t.key
                ? 'border-blue-500 text-blue-700 bg-blue-50/60'
                : 'border-transparent text-navy-500 hover:text-navy-700 hover:bg-navy-50'
            }`}
          >
            <span className="flex items-center gap-1.5">{t.icon}{t.label}</span>
            <span className={`text-xs font-normal ${mode === t.key ? 'text-blue-500' : 'text-navy-400'}`}>{t.desc}</span>
          </button>
        ))}
      </div>

      <div className="p-5 space-y-4">

        {/* ── Mode: national ── */}
        {(mode === 'national' || mode === 'single') && (
          <>
            {/* Config row */}
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">교시 *</label>
                {mode === 'national' ? (
                  <select
                    value={natPeriod}
                    onChange={e => setNatPeriod(Number(e.target.value) as 1|2|3)}
                    className="px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none"
                  >
                    {examPeriods.map(p => (
                      <option key={p.period} value={p.period}>{p.period}교시 (총 {MAX_QUESTION[p.period as 1|2|3]}문항)</option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={singPeriod}
                    onChange={e => { setSingPeriod(Number(e.target.value) as 1|2|3); setSingChapter(''); }}
                    className="px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none"
                  >
                    {examPeriods.map(p => <option key={p.period} value={p.period}>{p.period}교시</option>)}
                  </select>
                )}
              </div>

              {mode === 'single' && (
                <div>
                  <label className="block text-xs font-medium text-navy-600 mb-1">소분류 (세부과목) *</label>
                  <select
                    value={singChapter}
                    onChange={e => setSingChapter(e.target.value)}
                    className="px-3 py-2 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none min-w-[160px]"
                  >
                    <option value="">-- 소분류 선택 --</option>
                    {singChapterOpts.map(opt => (
                      <option key={opt.key} value={opt.name}>{opt.name}</option>
                    ))}
                  </select>
                  {singChapter && (
                    <p className="text-xs text-navy-400 mt-1">과목: <strong>{singSubjectForChapter}</strong></p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">회차 / 출처 <span className="text-red-500">*</span></label>
                <input
                  value={source}
                  onChange={e => setSource(e.target.value)}
                  placeholder="예: 2024년 1회 (필수)"
                  className={`px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none w-40 ${
                    !source.trim() ? 'border-red-300 bg-red-50' : 'border-navy-200'
                  }`}
                />
              </div>
            </div>

            {/* National mapping hint */}
            {mode === 'national' && (
              <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
                <BookOpen className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
                <div className="text-xs text-blue-700 space-y-0.5">
                  <p className="font-semibold">국시 번호 자동 분류 규칙 ({natPeriod}교시)</p>
                  {[
                    { period: 1 as const, rules: [
                      '1–13: 시기해부학', '14–27: 시기생리학', '28–40: 안질환',
                      '41–50: 안경재료학', '51–68: 안경광학', '69–80: 기하광학', '81–85: 물리광학',
                    ]},
                    { period: 2 as const, rules: [
                      '1–20: 의료관계법규', '21–50: 안경조제 및 가공', '51–70: 굴절검사',
                      '71–80: 시기능검사', '81–100: 콘택트렌즈', '101–105: 안광학기기',
                    ]},
                    { period: 3 as const, rules: [
                      '1–24: 조제 가공 실무', '25–36: 굴절 검사 실무', '37–41: 시기능 검사 실무',
                      '42–48: 콘택트렌즈 실무', '49–60: 안경 상품 지식',
                    ]},
                  ].find(r => r.period === natPeriod)?.rules.map(r => (
                    <span key={r} className="inline-block mr-2">{r}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Text areas */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">
                  문항 텍스트 붙여넣기 <span className="text-navy-400">(한글/HWP/메모장)</span>
                </label>
                <textarea
                  value={qText}
                  onChange={e => setQText(e.target.value)}
                  rows={7}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-xs font-mono focus:ring-2 focus:ring-blue-400 focus:outline-none bg-white resize-y"
                  placeholder={"1. 다음 중 시기해부학에 관한 설명으로 옳은 것은?\n① 보기1\n② 보기2\n③ 보기3\n④ 보기4\n⑤ 보기5\n\n2. (계속...)"}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-navy-600 mb-1">
                  정답지 텍스트 <span className="text-navy-400">(선택 — 있으면 정답 자동 매칭)</span>
                </label>
                <textarea
                  value={aText}
                  onChange={e => setAText(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-xs font-mono focus:ring-2 focus:ring-blue-400 focus:outline-none bg-white"
                  placeholder="1번 ③  2번 ①  3번 ④  ..."
                />
              </div>
            </div>

            {/* Parse button */}
            <button
              onClick={handleParse}
              disabled={parsing || !qText.trim() || !source.trim()}
              className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 text-white rounded-xl hover:bg-amber-600 disabled:opacity-50 transition-colors text-sm font-semibold shadow-sm"
            >
              {parsing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
              문항 파싱
            </button>

            {/* Preview */}
            {parsed.length > 0 && (
              <ParsePreview
                parsed={parsed}
                period={mode === 'national' ? natPeriod : singPeriod}
                useMapping={mode === 'national'}
                fallbackChapter={mode === 'single' ? singChapter : undefined}
                onClear={resetParse}
              />
            )}

            {/* Save button */}
            {parsed.length > 0 && (
              <button
                onClick={handleSave}
                disabled={saving || (mode === 'single' && !singChapter)}
                className="w-full py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 disabled:opacity-50 transition-colors text-sm flex items-center justify-center gap-2 shadow-sm"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                문제 은행에 {parsed.length}문항 저장
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

// ── Main component ────────────────────────────────────────────────────────────

export const QuestionBankDashboard: React.FC = () => {
  const { questions, loading, error, addQuestion, addQuestions, updateQuestion, deleteQuestion, clearAllQuestions } = useQuestions();

  const [filterPeriod, setFilterPeriod] = useState<string>('');
  const [filterSubject, setFilterSubject] = useState<string>('');
  const [filterChapter, setFilterChapter] = useState<string>('');
  const [filterSource, setFilterSource] = useState<string>('');
  const [filterImageMissing, setFilterImageMissing] = useState(false);
  const [searchText, setSearchText] = useState('');

  const [editTarget, setEditTarget] = useState<Question | null | 'new'>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [inlineEdit, setInlineEdit] = useState<{ id: string; field: 'correctAnswer' | 'chapter'; value: string } | null>(null);

  const [showRegister, setShowRegister] = useState(false);

  const [pasteTargetId, setPasteTargetId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  useEffect(() => {
    if (!pasteTargetId) return;
    const handle = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-paste-zone]')) setPasteTargetId(null);
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [pasteTargetId]);

  const handlePastedImage = useCallback(async (base64: string) => {
    if (!pasteTargetId) return;
    const q = questions.find(x => x.id === pasteTargetId);
    if (!q) return;
    await updateQuestion({ ...q, imageUrl: base64 });
    setPasteTargetId(null);
    showToast('이미지가 클립보드에서 저장되었습니다.');
  }, [pasteTargetId, questions, updateQuestion, showToast]);

  useClipboardImage(!!pasteTargetId, handlePastedImage);

  const subjectOptions = useMemo(() => {
    if (!filterPeriod) return examPeriods.flatMap(p => p.subjects.map(s => s.name));
    const period = examPeriods.find(p => p.period === Number(filterPeriod));
    return period?.subjects.map(s => s.name) ?? [];
  }, [filterPeriod]);

  const chapterOptions = useMemo(() => {
    if (!filterSubject || !filterPeriod) return [];
    const period = examPeriods.find(p => p.period === Number(filterPeriod));
    return period?.subjects.find(s => s.name === filterSubject)?.chapters?.map(c => c.name) ?? [];
  }, [filterPeriod, filterSubject]);

  const sourceOptions = useMemo(() => {
    const set = new Set<string>();
    questions.forEach(q => { if (q.source) set.add(q.source); });
    return Array.from(set).sort();
  }, [questions]);

  const filtered = useMemo(() => {
    const result = questions.filter(q => {
      if (filterPeriod && String(q.examPeriod) !== filterPeriod) return false;
      if (filterSubject && q.subject !== filterSubject) return false;
      if (filterChapter && q.chapter !== filterChapter) return false;
      if (filterSource && q.source !== filterSource) return false;
      if (filterImageMissing && !isMissingImage(q)) return false;
      if (searchText && !q.question.toLowerCase().includes(searchText.toLowerCase())) return false;
      return true;
    });
    result.sort((a, b) =>
      a.examPeriod !== b.examPeriod
        ? a.examPeriod - b.examPeriod
        : a.questionNumber - b.questionNumber
    );
    return result;
  }, [questions, filterPeriod, filterSubject, filterChapter, filterSource, filterImageMissing, searchText]);

  const imageMissingTotal = useMemo(() => questions.filter(isMissingImage).length, [questions]);

  const handleSaveModal = async (q: Question) => {
    if (editTarget === 'new') await addQuestion(q);
    else await updateQuestion(q);
    setEditTarget(null);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('이 문제를 삭제하시겠습니까?')) return;
    await deleteQuestion(id);
  };

  const handleClear = async () => {
    setClearing(true);
    await clearAllQuestions();
    setClearing(false);
    setConfirmClear(false);
  };

  const handleInlineCorrectAnswer = async (q: Question, val: number) => {
    await updateQuestion({ ...q, correctAnswer: val });
    setInlineEdit(null);
  };

  const handleInlineChapter = async (q: Question, val: string) => {
    await updateQuestion({ ...q, chapter: val || undefined });
    setInlineEdit(null);
  };

  const handleToggleAllCorrect = async (q: Question) => {
    await updateQuestion({ ...q, allCorrect: !q.allCorrect, excluded: false });
    showToast(!q.allCorrect ? `Q${q.questionNumber} — 모두 정답 처리로 설정` : `Q${q.questionNumber} — 모두 정답 처리 해제`);
  };

  const handleToggleExcluded = async (q: Question) => {
    await updateQuestion({ ...q, excluded: !q.excluded, allCorrect: false });
    showToast(!q.excluded ? `Q${q.questionNumber} — 성적 반영 제외로 설정` : `Q${q.questionNumber} — 성적 반영 제외 해제`);
  };

  const handleBulkSave = useCallback(async (qs: Question[]) => {
    return addQuestions(qs);
  }, [addQuestions]);

  const periodName = (p: number) => `${p}교시`;
  const answerLabel = (n: number) => ['①','②','③','④','⑤'][n] ?? String(n + 1);

  const hasActiveFilter = filterPeriod || filterSubject || filterChapter || filterSource || filterImageMissing || searchText;

  const clearFilters = () => {
    setFilterPeriod(''); setFilterSubject(''); setFilterChapter('');
    setFilterSource(''); setFilterImageMissing(false); setSearchText('');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader className="w-8 h-8 text-blue-500 animate-spin" />
        <span className="ml-3 text-navy-600">문제 은행 로딩 중...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* ── Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy-800">문제 은행 관리</h2>
          <p className="text-sm text-navy-500 mt-0.5">
            총 <strong className="text-navy-800">{questions.length}</strong>문항 등록됨
            {imageMissingTotal > 0 && (
              <span className="ml-2 inline-flex items-center gap-1 text-orange-600 font-medium">
                <ImageOff className="w-3.5 h-3.5" />
                그림 미삽입 의심 {imageMissingTotal}개
              </span>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowRegister(v => !v)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              showRegister
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100'
            }`}
          >
            <Database className="w-4 h-4" />
            {showRegister ? '등록 패널 닫기' : '문항 등록'}
          </button>
          <button
            onClick={() => setEditTarget('new')}
            className="flex items-center gap-2 px-4 py-2 bg-navy-100 text-navy-700 border border-navy-200 rounded-lg hover:bg-navy-200 transition-colors text-sm"
          >
            <Plus className="w-4 h-4" />
            단일 추가
          </button>
          <button
            onClick={() => setConfirmClear(true)}
            className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 border border-red-200 rounded-lg hover:bg-red-100 transition-colors text-sm"
          >
            <RotateCcw className="w-4 h-4" />
            전체 초기화
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2 text-red-700 text-sm">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {/* ── Registration panel (collapsible) ── */}
      {showRegister && (
        <RegisterPanel
          addQuestions={handleBulkSave}
          onSuccess={msg => {
            showToast(msg);
            if (msg.includes('완료')) setShowRegister(false);
          }}
        />
      )}

      {/* ── Filters ── */}
      <div className="bg-white rounded-xl shadow-sm border border-navy-100 p-4 space-y-3">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-navy-400" />
            <span className="text-sm text-navy-600 font-medium">필터:</span>
          </div>

          {sourceOptions.length > 0 && (
            <select
              value={filterSource}
              onChange={e => setFilterSource(e.target.value)}
              className="px-3 py-1.5 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              <option value="">전체 회차</option>
              {sourceOptions.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          )}

          <select
            value={filterPeriod}
            onChange={e => { setFilterPeriod(e.target.value); setFilterSubject(''); setFilterChapter(''); }}
            className="px-3 py-1.5 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="">전체 교시</option>
            {examPeriods.map(p => <option key={p.period} value={p.period}>{p.title}</option>)}
          </select>

          <select
            value={filterSubject}
            onChange={e => { setFilterSubject(e.target.value); setFilterChapter(''); }}
            className="px-3 py-1.5 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="">전체 과목</option>
            {subjectOptions.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          {chapterOptions.length > 0 && (
            <select
              value={filterChapter}
              onChange={e => setFilterChapter(e.target.value)}
              className="px-3 py-1.5 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              <option value="">전체 소분류</option>
              {chapterOptions.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          )}

          <div className="flex items-center gap-2 flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-navy-400 flex-shrink-0" />
            <input
              type="text"
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              placeholder="문제 내용 검색..."
              className="flex-1 px-3 py-1.5 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          </div>

          {hasActiveFilter && (
            <button
              onClick={clearFilters}
              className="text-xs text-navy-500 hover:text-navy-800 flex items-center gap-1 px-2 py-1.5 rounded hover:bg-navy-50"
            >
              <X className="w-3 h-3" /> 초기화
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 pt-1 border-t border-navy-100">
          <label className={`flex items-center gap-2.5 cursor-pointer select-none px-3 py-1.5 rounded-lg border transition-colors ${
            filterImageMissing
              ? 'bg-orange-50 border-orange-300 text-orange-700'
              : 'border-navy-200 text-navy-600 hover:border-orange-300 hover:bg-orange-50'
          }`}>
            <input
              type="checkbox"
              checked={filterImageMissing}
              onChange={e => setFilterImageMissing(e.target.checked)}
              className="w-4 h-4 accent-orange-500"
            />
            <ImageOff className="w-4 h-4" />
            <span className="text-sm font-medium">그림 필요 문항 (AI 추정)</span>
            {imageMissingTotal > 0 && (
              <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold ${
                filterImageMissing ? 'bg-orange-200 text-orange-800' : 'bg-orange-100 text-orange-600'
              }`}>
                {imageMissingTotal}
              </span>
            )}
          </label>
          <span className="text-xs text-navy-400">— 그림 관련 키워드 포함 + 이미지 미등록 문항</span>
        </div>

        <p className="text-xs text-navy-400">{filtered.length}개 표시</p>
      </div>

      {/* ── Table ── */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-navy-100 p-12 text-center text-navy-400">
          {questions.length === 0 ? (
            <div className="space-y-3">
              <Database className="w-12 h-12 text-navy-200 mx-auto" />
              <p className="font-medium text-navy-500">문제 은행이 비어있습니다.</p>
              <p className="text-sm">위의 <strong>문항 등록</strong> 버튼을 눌러 AI 파싱 또는 직접 입력으로 문항을 추가하세요.</p>
            </div>
          ) : (
            <p>필터 조건에 맞는 문제가 없습니다.</p>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-navy-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-navy-50 border-b border-navy-200">
                <tr>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-navy-600 w-12">번호</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-navy-600 w-16">교시</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-navy-600 w-28">소분류</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-navy-600">문제 요약</th>
                  <th className="px-3 py-2.5 text-center text-xs font-semibold text-navy-600 w-16">정답</th>
                  <th className="px-3 py-2.5 text-center text-xs font-semibold text-navy-600 w-20">이미지</th>
                  <th className="px-3 py-2.5 text-center text-xs font-semibold text-green-700 w-20" title="모두 정답 처리">전원정답</th>
                  <th className="px-3 py-2.5 text-center text-xs font-semibold text-gray-500 w-20" title="성적 반영 제외">반영제외</th>
                  <th className="px-3 py-2.5 text-center text-xs font-semibold text-navy-600 w-20">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100">
                {filtered.map(q => {
                  const missing = isMissingImage(q);
                  const isEditingAnswer = inlineEdit?.id === q.id && inlineEdit.field === 'correctAnswer';
                  const isEditingChapter = inlineEdit?.id === q.id && inlineEdit.field === 'chapter';
                  const qChapters = q.subject
                    ? (examPeriods.find(p => p.period === q.examPeriod)?.subjects.find(s => s.name === q.subject)?.chapters ?? [])
                    : [];

                  return (
                    <tr key={q.id} className={`hover:bg-navy-50 transition-colors ${missing ? 'bg-orange-50/40' : ''}`}>
                      <td className="px-3 py-2 text-center">
                        <span className="text-xs font-bold text-navy-600">{q.questionNumber}</span>
                      </td>

                      <td className="px-3 py-2">
                        <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold ${
                          q.examPeriod === 1 ? 'bg-blue-100 text-blue-700'
                            : q.examPeriod === 2 ? 'bg-green-100 text-green-700'
                            : 'bg-orange-100 text-orange-700'
                        }`}>
                          {periodName(q.examPeriod)}
                        </span>
                      </td>

                      <td className="px-3 py-2">
                        {isEditingChapter ? (
                          <div className="flex items-center gap-1">
                            <select
                              value={inlineEdit.value}
                              onChange={e => setInlineEdit({ ...inlineEdit, value: e.target.value })}
                              className="px-2 py-1 border border-blue-400 rounded text-xs focus:outline-none"
                              autoFocus
                            >
                              <option value="">-</option>
                              {qChapters.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                            </select>
                            <button onClick={() => handleInlineChapter(q, inlineEdit.value)} className="text-green-600 hover:text-green-700">
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => setInlineEdit(null)} className="text-navy-400 hover:text-navy-600">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setInlineEdit({ id: q.id, field: 'chapter', value: q.chapter ?? '' })}
                            className="text-xs text-navy-500 hover:text-blue-600 flex items-center gap-1 group"
                          >
                            <span className="truncate max-w-[100px]">{q.chapter ?? <span className="text-navy-300">-</span>}</span>
                            <ChevronDown className="w-3 h-3 flex-shrink-0 opacity-0 group-hover:opacity-100" />
                          </button>
                        )}
                      </td>

                      <td className="px-3 py-2 max-w-xs">
                        <div className="flex items-start gap-1.5">
                          {missing && (
                            <span title="그림 누락 의심" className="flex-shrink-0 mt-0.5">
                              <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-navy-700 truncate text-xs leading-relaxed" title={q.question}>
                              <span className="font-semibold text-navy-500 mr-1">{q.questionNumber}.</span>
                              {q.question}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              {q.source && <span className="text-xs text-navy-400">{q.source}</span>}
                              {missing && (
                                <span className="text-xs text-orange-600 font-medium flex items-center gap-0.5">
                                  <ImageOff className="w-3 h-3" /> 그림 누락 의심
                                </span>
                              )}
                              {q.isHidden && <span className="text-xs bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded-full font-semibold">초안</span>}
                              {q.allCorrect && <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full font-semibold">전원정답</span>}
                              {q.excluded && <span className="text-xs bg-gray-200 text-gray-600 px-1.5 py-0.5 rounded-full font-semibold">반영제외</span>}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-2 text-center">
                        {isEditingAnswer ? (
                          <div className="flex flex-col items-center gap-1">
                            {[0,1,2,3,4].map(n => (
                              <button key={n}
                                onClick={() => handleInlineCorrectAnswer(q, n)}
                                className={`w-6 h-6 rounded-full text-xs font-bold transition-colors ${
                                  n === q.correctAnswer ? 'bg-green-500 text-white' : 'bg-navy-100 text-navy-700 hover:bg-green-200'
                                }`}
                              >
                                {['①','②','③','④','⑤'][n]}
                              </button>
                            ))}
                            <button onClick={() => setInlineEdit(null)} className="text-xs text-navy-400 mt-0.5">취소</button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setInlineEdit({ id: q.id, field: 'correctAnswer', value: String(q.correctAnswer) })}
                            className="w-7 h-7 rounded-full bg-green-100 text-green-700 text-xs font-bold hover:bg-green-200 transition-colors mx-auto flex items-center justify-center"
                            title="클릭하여 정답 변경"
                          >
                            {answerLabel(q.correctAnswer)}
                          </button>
                        )}
                      </td>

                      <td className="px-3 py-2 text-center">
                        {q.imageUrl ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-600" title="이미지 있음">
                            <ImageIcon className="w-3.5 h-3.5" />
                          </span>
                        ) : missing ? (
                          <div data-paste-zone className="relative">
                            {pasteTargetId === q.id ? (
                              <div
                                data-paste-zone
                                className="absolute right-0 top-1/2 -translate-y-1/2 z-20 w-64 bg-white border-2 border-blue-400 rounded-xl shadow-2xl p-3 text-left"
                              >
                                <div className="flex items-center gap-2 mb-2">
                                  <ClipboardPaste className="w-4 h-4 text-blue-500 flex-shrink-0" />
                                  <p className="text-xs font-semibold text-blue-700">이미지 붙여넣기 대기 중</p>
                                  <button
                                    onClick={e => { e.stopPropagation(); setPasteTargetId(null); }}
                                    className="ml-auto text-navy-400 hover:text-navy-700"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <p className="text-xs text-navy-500 leading-relaxed">
                                  캡처 도구 또는 파일을 복사 후<br />
                                  <strong className="text-blue-600">Ctrl+V</strong>를 누르세요
                                </p>
                                <div className="mt-2 h-1 bg-blue-100 rounded-full overflow-hidden">
                                  <div className="h-full bg-blue-400 animate-pulse" style={{ width: '60%' }} />
                                </div>
                              </div>
                            ) : (
                              <button
                                data-paste-zone
                                onClick={() => setPasteTargetId(q.id)}
                                title="클릭 후 Ctrl+V로 이미지 붙여넣기"
                                className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-orange-100 text-orange-500 hover:bg-orange-200 hover:scale-110 transition-all"
                              >
                                <ImageOff className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-navy-300 text-xs">-</span>
                        )}
                      </td>

                      <td className="px-3 py-2 text-center">
                        <button
                          onClick={() => handleToggleAllCorrect(q)}
                          title={q.allCorrect ? '모두 정답 처리 해제' : '모두 정답 처리로 설정'}
                          className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 transition-colors duration-200 focus:outline-none ${
                            q.allCorrect ? 'bg-green-500 border-green-500' : 'bg-navy-200 border-navy-200'
                          }`}
                        >
                          <span className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform duration-200 ${
                            q.allCorrect ? 'translate-x-4' : 'translate-x-0'
                          }`} />
                        </button>
                      </td>

                      <td className="px-3 py-2 text-center">
                        <button
                          onClick={() => handleToggleExcluded(q)}
                          title={q.excluded ? '성적 반영 제외 해제' : '성적 반영에서 제외'}
                          className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 transition-colors duration-200 focus:outline-none ${
                            q.excluded ? 'bg-gray-500 border-gray-500' : 'bg-navy-200 border-navy-200'
                          }`}
                        >
                          <span className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform duration-200 ${
                            q.excluded ? 'translate-x-4' : 'translate-x-0'
                          }`} />
                        </button>
                      </td>

                      <td className="px-3 py-2">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => setEditTarget(q)}
                            className="p-1.5 text-navy-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="수정"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(q.id)}
                            className="p-1.5 text-navy-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editTarget !== null && (
        <QuestionEditModal
          question={editTarget === 'new' ? null : editTarget}
          onSave={handleSaveModal}
          onClose={() => setEditTarget(null)}
        />
      )}

      {/* Clear Confirm */}
      {confirmClear && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
            <h3 className="text-lg font-bold text-navy-800 mb-2">문제 은행 전체 초기화</h3>
            <p className="text-navy-600 text-sm mb-6">
              등록된 <strong>{questions.length}개</strong>의 문제가 모두 삭제됩니다.<br />
              이 작업은 되돌릴 수 없습니다.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmClear(false)}
                className="flex-1 px-4 py-2 border border-navy-200 text-navy-700 rounded-lg hover:bg-navy-50 transition-colors"
              >
                취소
              </button>
              <button
                onClick={handleClear}
                disabled={clearing}
                className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                {clearing ? <Loader className="w-4 h-4 animate-spin" /> : null}
                전체 삭제
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 bg-green-600 text-white px-5 py-3 rounded-xl shadow-2xl text-sm font-medium">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          {toast}
        </div>
      )}
    </div>
  );
};
