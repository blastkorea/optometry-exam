import React, { useState } from 'react';
import { Eye, EyeOff, Glasses, Lock, User, X, HelpCircle, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const { login } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!id.trim() || !password.trim()) {
      setError('학번과 비밀번호를 모두 입력해주세요.');
      return;
    }

    setIsLoading(true);
    const result = await login(id.trim(), password.trim());
    if (!result.success) {
      setError(result.error ?? '로그인에 실패했습니다.');
    }
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-900 via-navy-800 to-optic-primary flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-blue-400 to-blue-600 rounded-2xl shadow-lg mb-4">
            <Glasses className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">안경사 국가고시</h1>
          <p className="text-navy-200 text-lg">CBT 모의고사 시스템</p>
        </div>

        <div className="bg-white/10 backdrop-blur-lg rounded-2xl shadow-2xl p-8 border border-white/20">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-navy-100">학번 (ID)</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-navy-300" />
                <input
                  type="text"
                  value={id}
                  onChange={e => setId(e.target.value)}
                  placeholder="학번을 입력하세요"
                  className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-navy-100">비밀번호</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-navy-300" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="비밀번호를 입력하세요"
                  className="w-full pl-10 pr-12 py-3 bg-white/5 border border-white/20 rounded-xl text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-navy-300 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-500/20 border border-red-500/40 rounded-lg p-3">
                <p className="text-red-200 text-sm text-center">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-semibold rounded-xl shadow-lg transform transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <span className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  로그인 중...
                </span>
              ) : '로그인'}
            </button>
          </form>

          {/* 비밀번호 분실 링크 */}
          <div className="mt-4 text-center">
            <button
              onClick={() => setShowForgotModal(true)}
              className="text-navy-300 hover:text-white text-sm transition-colors flex items-center gap-1.5 mx-auto"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              비밀번호를 잊으셨나요?
            </button>
          </div>
        </div>

        <div className="mt-6 bg-white/5 backdrop-blur rounded-xl p-4 border border-white/10">
          <h3 className="text-navy-200 text-sm font-medium mb-3 text-center">샘플 계정 안내</h3>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between px-3 py-2 bg-white/5 rounded-lg">
              <span className="text-navy-300">교수</span>
              <div className="text-right">
                <span className="text-blue-300 font-mono">professor</span>
                <span className="text-navy-400 mx-1">/</span>
                <span className="text-green-300 font-mono">1234</span>
              </div>
            </div>
            <div className="flex items-center justify-between px-3 py-2 bg-white/5 rounded-lg">
              <span className="text-navy-300">학생1 (홍길동)</span>
              <div className="text-right">
                <span className="text-blue-300 font-mono">202601001</span>
                <span className="text-navy-400 mx-1">/</span>
                <span className="text-green-300 font-mono">pass01</span>
              </div>
            </div>
            <div className="flex items-center justify-between px-3 py-2 bg-white/5 rounded-lg">
              <span className="text-navy-300">학생2 (성춘향)</span>
              <div className="text-right">
                <span className="text-blue-300 font-mono">202601002</span>
                <span className="text-navy-400 mx-1">/</span>
                <span className="text-green-300 font-mono">pass02</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 text-center">
          <p className="text-navy-300 text-sm">안경광학과 전용 모의고사 시스템</p>
          <p className="text-navy-400 text-xs mt-2">문의: 교무실</p>
        </div>
      </div>

      {/* 비밀번호 분실 모달 */}
      {showForgotModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-gradient-to-r from-navy-800 to-navy-700 px-6 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
                <h2 className="font-bold">비밀번호 분실 안내</h2>
              </div>
              <button onClick={() => setShowForgotModal(false)} className="p-1 hover:bg-white/20 rounded-lg transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-800 space-y-2">
                    <p className="font-semibold">비밀번호를 잊으신 경우</p>
                    <p>출제 교수님이나 학과 조교에게 요청하여 <strong>학번으로 초기화</strong>를 진행해 주세요.</p>
                    <p>초기화 후 <strong>학번으로 재로그인</strong>하여 비밀번호를 다시 변경하실 수 있습니다.</p>
                  </div>
                </div>
              </div>
              <div className="bg-navy-50 rounded-xl p-4 text-sm text-navy-600 space-y-1">
                <p className="font-semibold text-navy-800 mb-2">초기화 절차</p>
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">1</span>
                  <span>교수님께 학번과 이름을 알려주고 비밀번호 초기화 요청</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">2</span>
                  <span>교수 대시보드에서 해당 학생의 비밀번호를 학번으로 초기화</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">3</span>
                  <span>학번으로 로그인 후 학생 대시보드에서 비밀번호 직접 변경</span>
                </div>
              </div>
              <button
                onClick={() => setShowForgotModal(false)}
                className="w-full py-2.5 bg-navy-800 text-white rounded-xl hover:bg-navy-700 transition-colors text-sm font-medium"
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
