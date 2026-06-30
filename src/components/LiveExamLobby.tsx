import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft, Play, Clock, Users, AlertCircle, Loader,
  CheckCircle, KeyRound,
} from 'lucide-react';
import { useExam } from '../context/ExamContext';
import { useAuth } from '../context/AuthContext';
import { LiveExam } from '../types';

interface LiveExamLobbyProps {
  onJoinExam: (exam: LiveExam) => void;
  onBack: () => void;
}

export const LiveExamLobby: React.FC<LiveExamLobbyProps> = ({ onJoinExam, onBack }) => {
  const { liveExams, joinExamByEntryCode } = useExam();
  const { user } = useAuth();

  const [digits, setDigits] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [waitingExam, setWaitingExam] = useState<LiveExam | null>(null);

  const inputRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];

  const entryCode = digits.join('');
  const codeComplete = entryCode.length === 4;

  // ── Auto-enter when a waiting exam transitions to in-progress ─────────────
  useEffect(() => {
    if (!waitingExam) return;
    const updated = liveExams.find(e => e.id === waitingExam.id);
    if (updated?.status === 'in-progress') {
      onJoinExam(updated);
    }
  }, [liveExams, waitingExam, onJoinExam]);

  // ── Digit input handlers ──────────────────────────────────────────────────
  const handleDigitChange = (idx: number, value: string) => {
    if (!/^\d?$/.test(value)) return;
    const next = [...digits];
    next[idx] = value.slice(-1);
    setDigits(next);
    setError('');
    if (value && idx < 3) {
      inputRefs[idx + 1].current?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!digits[idx] && idx > 0) {
        const next = [...digits];
        next[idx - 1] = '';
        setDigits(next);
        inputRefs[idx - 1].current?.focus();
      }
    } else if (e.key === 'Enter' && codeComplete) {
      handleJoin();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    if (pasted.length === 4) {
      setDigits(pasted.split(''));
      setError('');
      inputRefs[3].current?.focus();
    }
  };

  // ── Join handler ──────────────────────────────────────────────────────────
  const handleJoin = async () => {
    if (!codeComplete || isJoining) return;
    setError('');
    setIsJoining(true);
    try {
      const exam = await joinExamByEntryCode(entryCode, user!.id, user!.name);
      if (!exam) {
        setError(`코드 "${entryCode}"에 해당하는 시험을 찾을 수 없습니다. 코드를 다시 확인하세요.`);
        return;
      }
      if (exam.status === 'in-progress') {
        onJoinExam(exam);
      } else if (exam.status === 'waiting') {
        setWaitingExam(exam);
      }
    } finally {
      setIsJoining(false);
    }
  };

  // ── Active exams list (read from Supabase-backed context) ─────────────────
  const activeExams = liveExams.filter(e => e.status !== 'completed');

  const getPeriodLabel = (exam: LiveExam) => {
    if (exam.examPeriod === 'all') return '전체 교시';
    if (exam.examPeriod === 'custom') return '커스텀';
    return `${exam.examPeriod}교시`;
  };

  // ── Waiting room view ─────────────────────────────────────────────────────
  if (waitingExam) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-navy-50 via-white to-blue-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-amber-400 to-amber-500 px-6 py-8 text-center text-white">
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <Clock className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold mb-1">대기실 입장 완료</h2>
              <p className="text-amber-100 text-sm">교수가 시험을 시작하면 자동으로 진입합니다</p>
            </div>
            <div className="px-6 py-6 space-y-4">
              <div className="bg-navy-50 rounded-xl p-4 text-center">
                <p className="text-xs text-navy-500 mb-1">대기 중인 시험</p>
                <p className="text-lg font-bold text-navy-800">{waitingExam.name}</p>
                <div className="flex items-center justify-center gap-3 mt-2 text-sm text-navy-500">
                  <span>{getPeriodLabel(waitingExam)}</span>
                  <span>·</span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />{waitingExam.durationMinutes}분
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                <Loader className="w-5 h-5 text-amber-500 animate-spin flex-shrink-0" />
                <span className="text-sm text-amber-700 font-medium">교수의 시험 시작 신호 대기 중...</span>
              </div>
              <p className="text-xs text-navy-400 text-center">이 화면을 닫지 마세요. 시험이 시작되면 자동으로 이동합니다.</p>
              <button
                onClick={() => { setWaitingExam(null); setDigits(['', '', '', '']); }}
                className="w-full py-2 text-sm text-navy-500 hover:text-navy-700 transition-colors"
              >
                취소하고 돌아가기
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Main lobby view ───────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-50 via-white to-blue-50">
      <header className="bg-gradient-to-r from-navy-800 to-optic-primary text-white shadow-lg">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="flex items-center gap-4 py-4">
            <button onClick={onBack}
              className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 transition-colors">
              <ArrowLeft className="w-5 h-5" />
              <span>뒤로</span>
            </button>
            <div>
              <h1 className="text-xl font-bold">라이브 모의고사</h1>
              <p className="text-sm text-blue-200">교수에게 공지받은 4자리 코드를 입력하세요</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 sm:px-6 py-10 space-y-6">

        {/* ── PIN Entry Card ─────────────────────────────────────────── */}
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 pt-8 pb-6 text-white text-center">
            <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <KeyRound className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-bold mb-1">시험 코드 입력</h2>
            <p className="text-blue-200 text-sm">교수에게 공지받은 4자리 숫자를 입력하세요</p>
          </div>

          <div className="px-6 py-8 space-y-6">
            {/* 4-box PIN input */}
            <div className="flex justify-center gap-3">
              {digits.map((d, idx) => (
                <input
                  key={idx}
                  ref={inputRefs[idx]}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={d}
                  onChange={e => handleDigitChange(idx, e.target.value)}
                  onKeyDown={e => handleKeyDown(idx, e)}
                  onPaste={idx === 0 ? handlePaste : undefined}
                  className={`w-16 h-20 text-center text-3xl font-bold border-2 rounded-xl focus:outline-none transition-all
                    ${d ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-navy-200 text-navy-300'}
                    focus:border-blue-500 focus:bg-blue-50 focus:ring-4 focus:ring-blue-100`}
                  placeholder="·"
                />
              ))}
            </div>

            {error && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                <span className="text-sm text-red-600">{error}</span>
              </div>
            )}

            <button
              onClick={handleJoin}
              disabled={!codeComplete || isJoining}
              className="w-full py-4 bg-blue-600 text-white rounded-xl font-bold text-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-3 shadow-md shadow-blue-200"
            >
              {isJoining
                ? <><Loader className="w-5 h-5 animate-spin" /> 확인 중...</>
                : <><Play className="w-5 h-5" /> 입장하기</>
              }
            </button>
          </div>
        </div>

        {/* ── Active exams list ──────────────────────────────────────── */}
        {activeExams.length > 0 && (
          <div className="bg-white rounded-2xl shadow overflow-hidden">
            <div className="px-5 py-4 bg-navy-50 border-b border-navy-100 flex items-center gap-2">
              <Users className="w-4 h-4 text-navy-500" />
              <span className="font-semibold text-navy-800 text-sm">현재 개설된 시험 ({activeExams.length}개)</span>
            </div>
            <div className="divide-y divide-navy-100">
              {activeExams.map(exam => (
                <div key={exam.id}
                  className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-navy-50 transition-colors cursor-pointer"
                  onClick={() => {
                    setDigits(exam.entryCode.split(''));
                    inputRefs[3].current?.focus();
                  }}>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-navy-800 truncate">{exam.name}</span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                        exam.status === 'in-progress'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-yellow-100 text-yellow-700'
                      }`}>
                        {exam.status === 'in-progress' ? '진행중' : '대기중'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-navy-400 mt-0.5">
                      <span>{getPeriodLabel(exam)}</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />{exam.durationMinutes}분
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3" />{exam.participants.length}명
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {exam.status === 'in-progress' && (
                      <span className="inline-flex items-center gap-1 text-xs text-green-600 font-semibold">
                        <CheckCircle className="w-3.5 h-3.5" /> 입장 가능
                      </span>
                    )}
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        setDigits(exam.entryCode.split(''));
                        setTimeout(handleJoin, 50);
                      }}
                      className="px-3 py-1.5 bg-blue-500 text-white rounded-lg text-xs font-medium hover:bg-blue-600 transition-colors">
                      코드 사용
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeExams.length === 0 && (
          <div className="bg-white rounded-2xl shadow p-8 text-center">
            <AlertCircle className="w-10 h-10 text-navy-300 mx-auto mb-3" />
            <p className="text-navy-500">현재 개설된 시험이 없습니다.</p>
            <p className="text-sm text-navy-400 mt-1">교수에게 시험 코드를 받아 직접 입력하세요.</p>
          </div>
        )}

      </main>
    </div>
  );
};
