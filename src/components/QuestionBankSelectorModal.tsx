import React, { useState, useMemo } from 'react';
import { X, Search, Check, Filter, Plus, Loader, BookOpen } from 'lucide-react';
import { Question } from '../types';
import { examPeriods } from '../data/questions';
import { QuestionEditModal } from './QuestionEditModal';

interface QuestionBankSelectorModalProps {
  questions: Question[];
  selectedIds: string[];
  onConfirm: (ids: string[], inlineQuestions: Question[]) => void;
  onClose: () => void;
}

export const QuestionBankSelectorModal: React.FC<QuestionBankSelectorModalProps> = ({
  questions,
  selectedIds: initialIds,
  onConfirm,
  onClose,
}) => {
  const [selected, setSelected] = useState<Set<string>>(new Set(initialIds));
  const [filterPeriod, setFilterPeriod] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [searchText, setSearchText] = useState('');
  const [inlineQuestions, setInlineQuestions] = useState<Question[]>([]);
  const [showInlineForm, setShowInlineForm] = useState(false);
  const [addingInline, setAddingInline] = useState(false);

  const subjectOptions = useMemo(() => {
    if (!filterPeriod) return examPeriods.flatMap(p => p.subjects.map(s => s.name));
    return examPeriods.find(p => p.period === Number(filterPeriod))?.subjects.map(s => s.name) ?? [];
  }, [filterPeriod]);

  const filtered = useMemo(() => {
    return questions.filter(q => {
      if (filterPeriod && String(q.examPeriod) !== filterPeriod) return false;
      if (filterSubject && q.subject !== filterSubject) return false;
      if (searchText && !q.question.toLowerCase().includes(searchText.toLowerCase())) return false;
      return true;
    });
  }, [questions, filterPeriod, filterSubject, searchText]);

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    const filteredIds = filtered.map(q => q.id);
    const allSelected = filteredIds.every(id => selected.has(id));
    setSelected(prev => {
      const next = new Set(prev);
      if (allSelected) filteredIds.forEach(id => next.delete(id));
      else filteredIds.forEach(id => next.add(id));
      return next;
    });
  };

  const handleSaveInline = async (q: Question) => {
    setAddingInline(true);
    setInlineQuestions(prev => [...prev, { ...q, id: `inline-${Date.now()}` }]);
    setShowInlineForm(false);
    setAddingInline(false);
  };

  const removeInline = (id: string) => setInlineQuestions(prev => prev.filter(q => q.id !== id));

  const totalSelected = selected.size + inlineQuestions.length;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-navy-100 bg-gradient-to-r from-navy-800 to-optic-primary text-white">
          <div>
            <h2 className="text-lg font-bold">문제 선택</h2>
            <p className="text-xs text-blue-200 mt-0.5">문제 은행에서 선택하거나 직접 추가하세요</p>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col">
          {/* Filters */}
          <div className="px-6 py-3 border-b border-navy-100 bg-navy-50 flex flex-wrap gap-3 items-center">
            <Filter className="w-4 h-4 text-navy-400" />
            <select
              value={filterPeriod}
              onChange={e => { setFilterPeriod(e.target.value); setFilterSubject(''); }}
              className="px-3 py-1.5 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
            >
              <option value="">전체 교시</option>
              {examPeriods.map(p => <option key={p.period} value={p.period}>{p.title}</option>)}
            </select>
            <select
              value={filterSubject}
              onChange={e => setFilterSubject(e.target.value)}
              className="px-3 py-1.5 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
            >
              <option value="">전체 과목</option>
              {subjectOptions.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <div className="flex items-center gap-2 flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-navy-400" />
              <input
                type="text"
                value={searchText}
                onChange={e => setSearchText(e.target.value)}
                placeholder="문제 검색..."
                className="flex-1 px-3 py-1.5 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {/* Bank questions */}
            <div className="px-6 py-3 border-b border-navy-100 flex items-center justify-between">
              <span className="text-sm font-semibold text-navy-700">
                문제 은행 ({filtered.length}문제)
              </span>
              {filtered.length > 0 && (
                <button onClick={toggleAll} className="text-xs text-blue-600 hover:text-blue-800">
                  {filtered.every(q => selected.has(q.id)) ? '전체 선택 해제' : '전체 선택'}
                </button>
              )}
            </div>

            {filtered.length === 0 ? (
              <div className="px-6 py-8 text-center text-navy-400 text-sm">
                {questions.length === 0
                  ? '문제 은행이 비어있습니다. 아래 직접 추가를 이용하세요.'
                  : '검색 결과가 없습니다.'}
              </div>
            ) : (
              <div className="divide-y divide-navy-50">
                {filtered.map(q => {
                  const isSelected = selected.has(q.id);
                  return (
                    <label
                      key={q.id}
                      className={`flex items-start gap-3 px-6 py-3 cursor-pointer transition-colors
                        ${isSelected ? 'bg-blue-50' : 'hover:bg-navy-50'}`}
                    >
                      <div className={`mt-0.5 w-5 h-5 rounded flex items-center justify-center flex-shrink-0 border-2 transition-colors
                        ${isSelected ? 'bg-blue-500 border-blue-500' : 'border-navy-300'}`}>
                        {isSelected && <Check className="w-3 h-3 text-white" />}
                      </div>
                      <input type="checkbox" className="hidden" checked={isSelected} onChange={() => toggle(q.id)} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <span className={`px-1.5 py-0.5 rounded text-xs font-bold
                            ${q.examPeriod === 1 ? 'bg-blue-100 text-blue-700'
                              : q.examPeriod === 2 ? 'bg-green-100 text-green-700'
                              : 'bg-orange-100 text-orange-700'}`}>
                            {q.examPeriod}교시
                          </span>
                          <span className="text-xs text-navy-600">{q.subject}</span>
                          {q.chapter && <span className="text-xs text-navy-400">{q.chapter}</span>}
                          {q.source && <span className="text-xs text-blue-400">{q.source}</span>}
                        </div>
                        <p className="text-sm text-navy-700 line-clamp-2">{q.question}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Inline added questions */}
            {inlineQuestions.length > 0 && (
              <>
                <div className="px-6 py-3 border-t border-navy-200 bg-green-50">
                  <span className="text-sm font-semibold text-green-700">
                    <BookOpen className="w-4 h-4 inline mr-1" />
                    직접 추가 문제 ({inlineQuestions.length}개)
                  </span>
                </div>
                {inlineQuestions.map(q => (
                  <div key={q.id} className="flex items-start gap-3 px-6 py-3 bg-green-50 border-b border-green-100">
                    <div className="w-5 h-5 rounded bg-green-500 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-navy-700 line-clamp-2">{q.question}</p>
                      <p className="text-xs text-green-600 mt-0.5">직접 입력 문제</p>
                    </div>
                    <button onClick={() => removeInline(q.id)} className="text-navy-400 hover:text-red-500 flex-shrink-0">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-navy-100 bg-gray-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowInlineForm(true)}
                className="flex items-center gap-2 px-4 py-2 border border-blue-300 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors text-sm"
              >
                <Plus className="w-4 h-4" />
                직접 문항 추가
              </button>
              <span className="text-sm text-navy-600">
                선택된 문제: <strong className="text-blue-600">{totalSelected}개</strong>
              </span>
            </div>
            <div className="flex gap-2">
              <button onClick={onClose} className="px-4 py-2 border border-navy-200 text-navy-700 rounded-lg hover:bg-navy-50 transition-colors text-sm">
                취소
              </button>
              <button
                onClick={() => onConfirm(Array.from(selected), inlineQuestions)}
                disabled={totalSelected === 0}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 transition-colors text-sm"
              >
                {totalSelected}문제 선택 완료
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Inline question form modal */}
      {showInlineForm && (
        <QuestionEditModal
          question={null}
          onSave={handleSaveInline}
          onClose={() => setShowInlineForm(false)}
        />
      )}
    </div>
  );
};
