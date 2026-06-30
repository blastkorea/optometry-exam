import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Upload, Trash2, Image as ImageIcon, Save, Loader, ClipboardPaste, CheckCircle, RefreshCw, MessageSquare } from 'lucide-react';
import { Question } from '../types';
import { examPeriods, getChaptersBySubject } from '../data/questions';
import { useClipboardImage } from '../hooks/useClipboardImage';

interface QuestionEditModalProps {
  question: Question | null;
  onSave: (q: Question) => Promise<void>;
  onClose: () => void;
}

export const QuestionEditModal: React.FC<QuestionEditModalProps> = ({ question, onSave, onClose }) => {
  const [form, setForm] = useState<Question>(() => question ?? {
    id: `q-${Date.now()}`,
    source: '',
    examPeriod: 1,
    subject: '',
    chapter: '',
    questionNumber: 1,
    question: '',
    options: ['', '', '', '', ''],
    correctAnswer: 0,
    explanation: '',
    imageUrl: undefined,
  });
  const [saving, setSaving] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | undefined>(question?.imageUrl);
  const [toast, setToast] = useState<string | null>(null);
  const [aiFeedback, setAiFeedback] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (question) {
      setForm(question);
      setImagePreview(question.imageUrl);
    }
  }, [question]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const applyImage = useCallback((base64: string) => {
    setImagePreview(base64);
    setForm(prev => ({ ...prev, imageUrl: base64 }));
    showToast('이미지가 클립보드로부터 성공적으로 복사되었습니다.');
  }, [showToast]);

  // Modal is always active for paste — listen while open
  useClipboardImage(true, applyImage);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = ev.target?.result as string;
      applyImage(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setImagePreview(undefined);
    setForm(prev => ({ ...prev, imageUrl: undefined }));
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const setOption = (idx: number, val: string) => {
    const next = [...form.options] as [string, string, string, string, string];
    next[idx] = val;
    setForm(prev => ({ ...prev, options: next }));
  };

  const handleRegenerateExplanation = async () => {
    setAiGenerating(true);
    try {
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-explanation`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            question: form.question,
            options: [...form.options],
            correctIndex: form.correctAnswer,
            feedback: aiFeedback,
          }),
        },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { explanation, error } = await res.json();
      if (error) throw new Error(error);
      setForm(prev => ({ ...prev, explanation }));
      setAiFeedback('');
      showToast('AI 해설이 갱신되었습니다.');
    } catch {
      showToast('AI 해설 생성에 실패했습니다. 다시 시도하세요.');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!form.question.trim()) { alert('문제 내용을 입력하세요.'); return; }
    if (!form.source?.trim()) { alert('출처를 입력하세요. (예: 2024 기출, 자체 제작 등)'); return; }
    if (form.options.some(o => !o.trim())) { alert('보기 5개를 모두 입력하세요.'); return; }
    setSaving(true);
    await onSave(form);
    setSaving(false);
  };

  const chapters = form.subject ? getChaptersBySubject(form.examPeriod, form.subject) : [];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-navy-100 bg-gradient-to-r from-navy-800 to-optic-primary text-white">
          <h2 className="text-lg font-bold">{question ? '문제 수정' : '새 문제 추가'}</h2>
          <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-6 space-y-5">
          {/* Meta row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-navy-600 mb-1">교시</label>
              <select
                value={form.examPeriod}
                onChange={e => setForm(prev => ({ ...prev, examPeriod: Number(e.target.value) as 1|2|3, subject: '', chapter: '' }))}
                className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value={1}>1교시</option>
                <option value={2}>2교시</option>
                <option value={3}>3교시</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-navy-600 mb-1">과목</label>
              <select
                value={form.subject}
                onChange={e => setForm(prev => ({ ...prev, subject: e.target.value, chapter: '' }))}
                className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="">선택</option>
                {examPeriods.find(p => p.period === form.examPeriod)?.subjects.map(s => (
                  <option key={s.name} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-navy-600 mb-1">소분류</label>
              <select
                value={form.chapter ?? ''}
                onChange={e => setForm(prev => ({ ...prev, chapter: e.target.value || undefined }))}
                className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="">전체</option>
                {chapters.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-navy-600 mb-1">출처 <span className="text-red-500">*</span></label>
              <input
                type="text"
                value={form.source ?? ''}
                onChange={e => setForm(prev => ({ ...prev, source: e.target.value || undefined }))}
                placeholder="예: 2024 기출 (필수)"
                className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 ${
                  !form.source?.trim() ? 'border-red-300 bg-red-50' : 'border-navy-200'
                }`}
              />
            </div>
          </div>

          {/* Question text */}
          <div>
            <label className="block text-xs font-medium text-navy-600 mb-1">문제 내용</label>
            <textarea
              value={form.question}
              onChange={e => setForm(prev => ({ ...prev, question: e.target.value }))}
              rows={3}
              className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              placeholder="문제 내용을 입력하세요 (특수문자, 수식 포함 가능)"
            />
          </div>

          {/* Image upload — supports file select AND Ctrl+V paste */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-navy-600">문제 이미지 (선택)</label>
              <span className="flex items-center gap-1 text-xs text-blue-500 bg-blue-50 px-2 py-0.5 rounded-full">
                <ClipboardPaste className="w-3 h-3" />
                어디서든 Ctrl+V로 붙여넣기 가능
              </span>
            </div>

            {imagePreview ? (
              <div className="relative border-2 border-navy-200 rounded-xl overflow-hidden bg-gray-50 group">
                <img
                  src={imagePreview}
                  alt="문제 이미지 미리보기"
                  className="max-h-72 w-full object-contain p-2"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                <div className="absolute top-2 right-2 flex gap-2">
                  <button
                    onClick={() => imageInputRef.current?.click()}
                    className="p-1.5 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors shadow"
                    title="파일로 교체"
                  >
                    <Upload className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleRemoveImage}
                    className="p-1.5 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors shadow"
                    title="이미지 삭제"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="absolute bottom-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="text-xs bg-black/60 text-white px-2 py-1 rounded-lg flex items-center gap-1">
                    <ClipboardPaste className="w-3 h-3" /> Ctrl+V로 교체 가능
                  </span>
                </div>
              </div>
            ) : (
              <div
                onClick={() => imageInputRef.current?.click()}
                className="w-full border-2 border-dashed border-navy-300 rounded-xl py-8 flex flex-col items-center text-navy-400 hover:border-blue-400 hover:text-blue-500 transition-colors cursor-pointer select-none"
              >
                <ImageIcon className="w-10 h-10 mb-2" />
                <span className="text-sm font-medium">그림 파일 업로드 또는 Ctrl+V 붙여넣기</span>
                <span className="text-xs mt-1 text-center leading-relaxed px-4">
                  JPEG · PNG · 캡처 도구 · HWP/PDF 스크린샷 모두 지원<br />
                  <strong className="text-blue-500">이 창이 열린 상태에서 언제든 Ctrl+V</strong>를 누르면 자동 적용
                </span>
                <div className="mt-3 flex items-center gap-2 px-4 py-2 bg-blue-50 rounded-xl text-blue-600 text-xs font-medium">
                  <ClipboardPaste className="w-4 h-4" />
                  Ctrl+V 클립보드 자동 감지 활성화됨
                </div>
              </div>
            )}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageUpload}
            />
          </div>

          {/* Options */}
          <div>
            <label className="block text-xs font-medium text-navy-600 mb-2">보기 (정답 라디오 버튼으로 선택)</label>
            <div className="space-y-2">
              {form.options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <label className="flex items-center gap-2 cursor-pointer min-w-[60px]">
                    <input
                      type="radio"
                      name="correct"
                      checked={form.correctAnswer === idx}
                      onChange={() => setForm(prev => ({ ...prev, correctAnswer: idx }))}
                      className="w-4 h-4 text-blue-500"
                    />
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold
                      ${form.correctAnswer === idx ? 'bg-green-500 text-white' : 'bg-navy-100 text-navy-700'}`}>
                      {String.fromCharCode(65 + idx)}
                    </span>
                  </label>
                  <input
                    type="text"
                    value={opt}
                    onChange={e => setOption(idx, e.target.value)}
                    className={`flex-1 px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2
                      ${form.correctAnswer === idx
                        ? 'border-green-400 bg-green-50 focus:ring-green-400'
                        : 'border-navy-200 focus:ring-blue-400'}`}
                    placeholder={`보기 ${idx + 1}`}
                  />
                  {form.correctAnswer === idx && (
                    <span className="text-xs text-green-600 font-semibold whitespace-nowrap">정답</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Explanation + AI regeneration */}
          <div className="space-y-3 rounded-xl border border-navy-200 p-4 bg-navy-50/40">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-navy-700">해설</label>
              <span className="text-xs text-navy-400">AI가 자동 생성하거나 직접 입력하세요</span>
            </div>
            <textarea
              value={form.explanation}
              onChange={e => setForm(prev => ({ ...prev, explanation: e.target.value }))}
              rows={4}
              className="w-full px-3 py-2 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
              placeholder="해설 내용을 입력하거나 아래 AI 버튼으로 자동 생성하세요"
            />

            {/* AI feedback + regenerate row */}
            <div className="flex items-start gap-2 pt-1 border-t border-navy-200">
              <div className="flex-1">
                <label className="block text-xs font-medium text-navy-600 mb-1 flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5" />
                  AI에게 줄 피드백 단서
                </label>
                <input
                  type="text"
                  value={aiFeedback}
                  onChange={e => setAiFeedback(e.target.value)}
                  placeholder="예: 굴절이상의 원리 위주로 설명해줘 / 오답 이유 더 구체적으로"
                  className="w-full px-3 py-2 border border-navy-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
                />
              </div>
              <button
                onClick={handleRegenerateExplanation}
                disabled={aiGenerating}
                className="mt-5 flex items-center gap-1.5 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 transition-colors text-xs font-medium flex-shrink-0"
              >
                {aiGenerating
                  ? <Loader className="w-3.5 h-3.5 animate-spin" />
                  : <RefreshCw className="w-3.5 h-3.5" />}
                AI 해설 다시 생성
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-navy-100 flex justify-end gap-3 bg-gray-50">
          <button
            onClick={onClose}
            className="px-5 py-2 border border-navy-200 text-navy-700 rounded-lg hover:bg-navy-50 transition-colors text-sm"
          >
            취소
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 transition-colors text-sm flex items-center gap-2"
          >
            {saving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            저장
          </button>
        </div>
      </div>

      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 bg-green-600 text-white px-5 py-3 rounded-xl shadow-2xl text-sm font-medium animate-fade-in">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          {toast}
        </div>
      )}
    </div>
  );
};
