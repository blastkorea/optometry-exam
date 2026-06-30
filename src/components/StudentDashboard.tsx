import React, { useState } from 'react';
import {
  BookOpen, Clock, Users, FileText, LogOut, User, History, Trophy,
  XCircle, Eye, Trash2, Lock, X, CheckCircle, AlertCircle, EyeOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { examPeriods } from '../data/questions';
import { ExamResult } from '../types';

interface StudentDashboardProps {
  onSelectMode: (mode: 'self-study' | 'live-exam', period?: number | 'all' | 'subject') => void;
  onSelectSubject: () => void;
  examResults: ExamResult[];
  onReviewResult: (result: ExamResult) => void;
  onDeleteResult: (id: string) => void;
}

const PasswordChangeModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { changePassword } = useAuth();
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const showToast = (msg: string, ok: boolean) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  };

  const handleSubmit = async () => {
    if (!currentPw || !newPw || !confirmPw) { showToast('모든 항목을 입력해주세요.', false); return; }
    if (newPw !== confirmPw) { showToast('새 비밀번호가 일치하지 않습니다.', false); return; }
    if (newPw.length < 4) { showToast('비밀번호는 4자 이상이어야 합니다.', false); return; }
    setSaving(true);
    const result = await changePassword(currentPw, newPw);
    setSaving(false);
    if (result.success) {
      showToast('비밀번호가 변경되었습니다. 다음 로그인부터 적용됩니다.', true);
      setTimeout(onClose, 2000);
    } else {
      showToast(result.error ?? '변경에 실패했습니다.', false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
        <div className="bg-gradient-to-r from-navy-800 to-optic-primary px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5" />
            <h2 className="font-bold">비밀번호 변경</h2>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-lg transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Current password */}
          <div>
            <label className="block text-xs font-medium text-navy-600 mb-1">현재 비밀번호</label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPw}
                onChange={e => setCurrentPw(e.target.value)}
                className="w-full px-3 pr-10 py-2.5 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none"
                placeholder="현재 비밀번호"
              />
              <button type="button" onClick={() => setShowCurrent(!showCurrent)} className="absolute right-3 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600">
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* New password */}
          <div>
            <label className="block text-xs font-medium text-navy-600 mb-1">새 비밀번호</label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPw}
                onChange={e => setNewPw(e.target.value)}
                className="w-full px-3 pr-10 py-2.5 border border-navy-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none"
                placeholder="새 비밀번호 (4자 이상)"
              />
              <button type="button" onClick={() => setShowNew(!showNew)} className="absolute right-3 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600">
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Confirm new password */}
          <div>
            <label className="block text-xs font-medium text-navy-600 mb-1">새 비밀번호 확인</label>
            <input
              type="password"
              value={confirmPw}
              onChange={e => setConfirmPw(e.target.value)}
              className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:ring-2 focus:outline-none ${
                confirmPw && newPw !== confirmPw
                  ? 'border-red-300 bg-red-50 focus:ring-red-400'
                  : 'border-navy-200 focus:ring-blue-400'
              }`}
              placeholder="새 비밀번호 재입력"
            />
            {confirmPw && newPw !== confirmPw && (
              <p className="text-red-500 text-xs mt-1">비밀번호가 일치하지 않습니다.</p>
            )}
          </div>

          <button
            onClick={handleSubmit}
            disabled={saving}
            className="w-full py-3 bg-blue-500 text-white rounded-xl font-semibold hover:bg-blue-600 disabled:opacity-50 transition-colors text-sm flex items-center justify-center gap-2"
          >
            {saving ? (
              <><svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/></svg>변경 중...</>
            ) : (
              <><Lock className="w-4 h-4" />비밀번호 업데이트</>
            )}
          </button>
        </div>
      </div>

      {toast && (
        <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 px-5 py-3 rounded-xl shadow-2xl text-sm font-medium animate-fade-in ${
          toast.ok ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
        }`}>
          {toast.ok ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}
    </div>
  );
};

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  onSelectMode,
  onSelectSubject,
  examResults,
  onReviewResult,
  onDeleteResult,
}) => {
  const { user, logout } = useAuth();
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-50 via-white to-blue-50">
      <header className="bg-gradient-to-r from-navy-800 to-optic-primary text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <User className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold">학생 대시보드</h1>
                <p className="text-sm text-blue-200">{user?.name} ({user?.id})</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowPasswordModal(true)}
                className="flex items-center space-x-2 px-3 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors text-sm"
              >
                <Lock className="w-4 h-4" />
                <span className="hidden sm:inline">비밀번호 변경</span>
              </button>
              <button
                onClick={logout}
                className="flex items-center space-x-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>로그아웃</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">

        {/* ── 풀기 방식 ─────────────────────────────────────────── */}
        <section>
          <h2 className="text-2xl font-bold text-navy-800 mb-2">풀기 방식 선택</h2>
          <p className="text-navy-600 mb-5">원하는 학습 모드를 선택하세요.</p>
          <div className="grid md:grid-cols-2 gap-6">
            <div
              onClick={() => onSelectMode('self-study')}
              className="bg-white rounded-xl shadow-lg p-6 border border-navy-100 hover:border-blue-400 hover:shadow-xl transition-all duration-300 cursor-pointer group"
            >
              <div className="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center mb-4 group-hover:bg-blue-500 transition-colors">
                <BookOpen className="w-7 h-7 text-blue-600 group-hover:text-white" />
              </div>
              <h3 className="text-xl font-bold text-navy-800 mb-2">개인 자습 모드</h3>
              <p className="text-navy-600">과목별, 교시별로 자유롭게 문제를 선택하여 연습하는 모드입니다.</p>
            </div>

            <div
              onClick={() => onSelectMode('live-exam')}
              className="bg-white rounded-xl shadow-lg p-6 border border-navy-100 hover:border-blue-400 hover:shadow-xl transition-all duration-300 cursor-pointer group"
            >
              <div className="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center mb-4 group-hover:bg-blue-500 transition-colors">
                <Users className="w-7 h-7 text-blue-600 group-hover:text-white" />
              </div>
              <h3 className="text-xl font-bold text-navy-800 mb-2">라이브 모의고사 모드</h3>
              <p className="text-navy-600">교수가 개설한 시험방에 입장하여 실시간으로 동시에 시험을 치르는 모드입니다.</p>
            </div>
          </div>
        </section>

        {/* ── 시험 범위 선택 ────────────────────────────────────── */}
        <section>
          <h2 className="text-2xl font-bold text-navy-800 mb-2">시험 범위 선택</h2>
          <p className="text-navy-600 mb-5">안경사 국가고시 출제 규격에 맞춘 시험을 제공합니다.</p>
          <div className="grid md:grid-cols-3 gap-6">
            <div
              onClick={() => onSelectMode('self-study', 'all')}
              className="bg-white rounded-xl shadow-lg p-6 border border-navy-100 hover:border-blue-400 hover:shadow-xl transition-all duration-300 cursor-pointer group"
            >
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mb-4 group-hover:bg-green-500 transition-colors">
                <FileText className="w-6 h-6 text-green-600 group-hover:text-white" />
              </div>
              <h3 className="text-lg font-bold text-navy-800 mb-2">전체 모의고사</h3>
              <p className="text-sm text-navy-600 mb-3">1~3교시 전체 문항을 실전 타이머로 푸는 모드</p>
              <div className="bg-navy-50 rounded-lg p-3">
                <div className="text-xs text-navy-500">전체 문항 / 225분</div>
              </div>
            </div>

            {examPeriods.map(period => (
              <div
                key={period.period}
                onClick={() => onSelectMode('self-study', period.period)}
                className="bg-white rounded-xl shadow-lg p-6 border border-navy-100 hover:border-blue-400 hover:shadow-xl transition-all duration-300 cursor-pointer group"
              >
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mb-4 group-hover:bg-blue-500 transition-colors">
                  <Clock className="w-6 h-6 text-blue-600 group-hover:text-white" />
                </div>
                <h3 className="text-lg font-bold text-navy-800 mb-2">{period.title}</h3>
                <p className="text-sm text-navy-600 mb-3">{period.subjects.map(s => s.name).join(', ')}</p>
                <div className="bg-navy-50 rounded-lg p-3">
                  <div className="text-xs text-navy-500">{period.totalQuestions}문제 / {period.durationMinutes}분</div>
                </div>
              </div>
            ))}
          </div>

          <div
            onClick={onSelectSubject}
            className="mt-4 bg-white rounded-xl shadow-lg p-6 border border-navy-100 hover:border-blue-400 hover:shadow-xl transition-all duration-300 cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-navy-800 mb-2">세부과목별 모의고사</h3>
                <p className="text-sm text-navy-600">취약 과목만 골라 집중 학습하는 미니 퀴즈 모드</p>
              </div>
              <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <BookOpen className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </div>
        </section>

        {/* ── 나의 시험 기록 ────────────────────────────────────── */}
        <section>
          <div className="flex items-center gap-3 mb-5">
            <History className="w-6 h-6 text-navy-600" />
            <h2 className="text-2xl font-bold text-navy-800">나의 시험 기록</h2>
            {examResults.length > 0 && (
              <span className="px-2.5 py-0.5 bg-blue-100 text-blue-700 rounded-full text-sm font-semibold">
                {examResults.length}회
              </span>
            )}
          </div>

          {examResults.length === 0 ? (
            <div className="bg-white rounded-xl shadow p-8 text-center text-navy-400">
              <History className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>아직 응시한 시험이 없습니다. 위에서 시험을 선택해 시작하세요.</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-navy-50 border-b border-navy-200">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-navy-600">시험명</th>
                    <th className="px-5 py-3 text-center text-xs font-semibold text-navy-600">점수</th>
                    <th className="px-5 py-3 text-center text-xs font-semibold text-navy-600">결과</th>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-navy-600">응시일</th>
                    <th className="px-5 py-3 text-center text-xs font-semibold text-navy-600">작업</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-100">
                  {examResults.map((r, idx) => (
                    <tr key={r.id ?? `${r.examId}-${idx}`} className="hover:bg-navy-50 transition-colors">
                      <td className="px-5 py-3 font-medium text-navy-800">
                        <div className="flex items-center gap-2">
                          {r.examName}
                          {r.isLive && (
                            <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full font-semibold">라이브</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-center">
                        <span className="font-bold text-navy-800">{r.totalScore}/{r.totalQuestions}</span>
                        <span className="text-navy-500 ml-1 text-xs">({r.percentage.toFixed(1)}%)</span>
                      </td>
                      <td className="px-5 py-3 text-center">
                        {r.passed ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold">
                            <Trophy className="w-3 h-3" /> 합격
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold">
                            <XCircle className="w-3 h-3" /> 불합격
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-navy-500 text-xs">
                        {new Date(r.submittedAt).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="px-5 py-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          {r.questionIds && r.questionIds.length > 0 ? (
                            <button
                              onClick={() => onReviewResult(r)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors text-xs font-medium"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              다시 보기
                            </button>
                          ) : (
                            <span className="text-navy-300 text-xs">-</span>
                          )}
                          {!r.isLive && r.id && (
                            <button
                              onClick={() => {
                                if (confirm('이 기록을 완전히 삭제하시겠습니까?')) {
                                  onDeleteResult(r.id!);
                                }
                              }}
                              className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="기록 삭제"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ── 합격 기준 안내 ────────────────────────────────────── */}
        <div className="bg-navy-800 rounded-xl p-6 text-white">
          <h3 className="text-lg font-bold mb-4">안경사 국가고시 합격 기준</h3>
          <div className="grid md:grid-cols-2 gap-4 text-sm">
            <div className="bg-white/10 rounded-lg p-4">
              <div className="font-semibold text-blue-300 mb-2">과락 기준</div>
              <p>각 교시별 40% 미만 점수 시 과락</p>
            </div>
            <div className="bg-white/10 rounded-lg p-4">
              <div className="font-semibold text-green-300 mb-2">합격 기준</div>
              <p>총점 60% 이상, 과락 없음</p>
            </div>
          </div>
        </div>
      </main>

      {showPasswordModal && <PasswordChangeModal onClose={() => setShowPasswordModal(false)} />}
    </div>
  );
};
