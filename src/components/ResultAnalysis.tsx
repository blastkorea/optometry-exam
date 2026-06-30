import React, { useMemo, useState } from 'react';
import { Trophy, AlertTriangle, CheckCircle, XCircle, BookOpen, ArrowLeft, LogOut } from 'lucide-react';
import { User, Question, StudentAnswer, ExamResult } from '../types';
import { useAuth } from '../context/AuthContext';

interface ResultAnalysisProps {
  questions: Question[];
  answers: Map<number, number | null>;
  onExit: () => void;
  user: User;
  examName?: string;
  isReviewMode?: boolean;
}

export const ResultAnalysis: React.FC<ResultAnalysisProps> = ({
  questions,
  answers,
  onExit,
  user,
  examName,
  isReviewMode = false,
}) => {
  const [activeTab, setActiveTab] = useState<'summary' | 'wrong'>(isReviewMode ? 'wrong' : 'summary');
  const { logout } = useAuth();

  const result = useMemo(() => {
    let totalCorrect = 0;
    const periodResults: {
      period: number;
      correctCount: number;
      totalQuestions: number;
    }[] = [
      { period: 1, correctCount: 0, totalQuestions: 0 },
      { period: 2, correctCount: 0, totalQuestions: 0 },
      { period: 3, correctCount: 0, totalQuestions: 0 },
    ];

    questions.forEach((q, idx) => {
      const answer = answers.get(idx);
      const isCorrect = answer === q.correctAnswer;

      if (isCorrect) {
        totalCorrect++;
        periodResults[q.examPeriod - 1].correctCount++;
      }
      periodResults[q.examPeriod - 1].totalQuestions++;
    });

    const totalQuestions = questions.length;
    const percentage = totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0;

    const periodPercentages = periodResults.map((p) => ({
      period: p.period,
      correctCount: p.correctCount,
      totalQuestions: p.totalQuestions,
      percentage: p.totalQuestions > 0 ? (p.correctCount / p.totalQuestions) * 100 : 0,
      failed: p.totalQuestions > 0 && (p.correctCount / p.totalQuestions) * 100 < 40,
    }));

    const hasFailedPeriod = periodPercentages.some((p) => p.failed);
    const passed = percentage >= 60 && !hasFailedPeriod;

    return {
      totalCorrect,
      totalQuestions,
      percentage,
      passed,
      periodResults: periodPercentages,
      hasFailedPeriod,
    };
  }, [questions, answers]);

  const wrongQuestions = useMemo(() => {
    return questions.filter((q, idx) => {
      const answer = answers.get(idx);
      return answer !== q.correctAnswer;
    });
  }, [questions, answers]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-50 via-white to-blue-50">
      <header className="bg-gradient-to-r from-navy-800 to-optic-primary text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div>
              <h1 className="text-xl font-bold">시험 결과 분석</h1>
              <p className="text-sm text-blue-200">{user?.name} ({user?.id})</p>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={onExit}
                className="flex items-center space-x-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isReviewMode ? '기록으로' : '대시보드로'}</span>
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

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div
          className={`rounded-xl shadow-xl p-8 text-center mb-8 ${
            result.passed
              ? 'bg-gradient-to-r from-green-500 to-green-600 text-white'
              : 'bg-gradient-to-r from-red-500 to-red-600 text-white'
          }`}
        >
          <div className="flex justify-center mb-4">
            {result.passed ? (
              <Trophy className="w-16 h-16" />
            ) : (
              <AlertTriangle className="w-16 h-16" />
            )}
          </div>
          <h2 className="text-3xl font-bold mb-2">
            {result.passed ? '합격' : '불합격'}
          </h2>
          <p className="text-lg opacity-90">
            {examName || '모의고사'}
          </p>
          <div className="mt-6 text-5xl font-bold">
            {result.totalCorrect} / {result.totalQuestions}
          </div>
          <p className="text-2xl mt-2 opacity-90">
            {result.percentage.toFixed(1)}%
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-8">
          {result.periodResults.map((period) => (
            <div
              key={period.period}
              className={`bg-white rounded-xl shadow p-6 border-2 ${
                period.failed
                  ? 'border-red-400'
                  : period.correctCount / period.totalQuestions >= 0.6
                  ? 'border-green-400'
                  : 'border-yellow-400'
              }`}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-navy-800">
                  {period.period}교시
                </h3>
                {period.failed ? (
                  <XCircle className="w-6 h-6 text-red-500" />
                ) : (
                  <CheckCircle className="w-6 h-6 text-green-500" />
                )}
              </div>
              <div className="text-3xl font-bold text-navy-800 mb-2">
                {period.correctCount} / {period.totalQuestions}
              </div>
              <div className="text-navy-600">
                {period.percentage.toFixed(1)}%
              </div>
              <div className="mt-4 h-2 bg-navy-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    period.failed
                      ? 'bg-red-500'
                      : period.percentage >= 60
                      ? 'bg-green-500'
                      : 'bg-yellow-500'
                  }`}
                  style={{ width: `${Math.min(100, period.percentage)}%` }}
                />
              </div>
              {period.failed && (
                <p className=" mt-2 text-xs text-red-500">
                  과락 (40% 미만)
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="bg-navy-800 rounded-xl p-6 mb-8">
          <h3 className="text-lg font-bold text-white mb-4">국가고시 합격 기준</h3>
          <div className="grid md:grid-cols-2 gap-4 text-sm">
            <div
              className={`rounded-lg p-4 ${
                result.percentage >= 60 ? 'bg-green-500/20' : 'bg-red-500/20'
              }`}
            >
              <div className="font-semibold text-green-300 mb-2">총점 기준 (60% 이상)</div>
              <p className="text-white">
                현 성적: {result.percentage.toFixed(1)}%
                {result.percentage >= 60 ? ' (충족)' : ' (미달)'}
              </p>
            </div>
            <div
              className={`rounded-lg p-4 ${
                !result.hasFailedPeriod ? 'bg-green-500/20' : 'bg-red-500/20'
              }`}
            >
              <div className="font-semibold text-green-300 mb-2">과락 기준 (각 교시 40%)</div>
              <p className="text-white">
                {result.hasFailedPeriod ? '과락 과목 있음' : '모든 과목 이상 없음'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex space-x-2 mb-4">
          <button
            onClick={() => setActiveTab('summary')}
            className={`px-6 py-3 rounded-lg font-medium transition-colors ${
              activeTab === 'summary'
                ? 'bg-blue-500 text-white shadow'
                : 'bg-white text-navy-700 hover:bg-navy-50'
            }`}
          >
            {isReviewMode ? '점수 요약' : '요약'}
          </button>
          <button
            onClick={() => setActiveTab('wrong')}
            className={`px-6 py-3 rounded-lg font-medium transition-colors ${
              activeTab === 'wrong'
                ? 'bg-blue-500 text-white shadow'
                : 'bg-white text-navy-700 hover:bg-navy-50'
            }`}
          >
            <div className="flex items-center space-x-2">
              <BookOpen className="w-4 h-4" />
              <span>{isReviewMode ? `전체 복습 (${questions.length})` : `오답노트 (${wrongQuestions.length})`}</span>
            </div>
          </button>
        </div>

        {activeTab === 'wrong' && (
          <div className="bg-white rounded-xl shadow-lg">
            {(() => {
              const displayQuestions = isReviewMode ? questions : wrongQuestions;
              if (displayQuestions.length === 0) {
                return (
                  <div className="p-8 text-center">
                    <Trophy className="w-16 h-16 text-green-500 mx-auto mb-4" />
                    <h3 className="text-xl font-bold text-navy-800 mb-2">완벽한 점수!</h3>
                    <p className="text-navy-600">틀린 문제가 없습니다.</p>
                  </div>
                );
              }
              return (
                <div className="divide-y divide-navy-100">
                  {displayQuestions.map((q) => {
                    const questionIndex = questions.findIndex(question => question.id === q.id);
                    const userAnswer = answers.get(questionIndex);
                    const isCorrect = userAnswer === q.correctAnswer;

                    return (
                      <div key={q.id} className={`p-6 ${isReviewMode && isCorrect ? 'bg-green-50/30' : ''}`}>
                        <div className="flex items-center flex-wrap gap-2 mb-3">
                          {isReviewMode && (
                            <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${isCorrect ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                              {isCorrect ? '정답' : '오답'}
                            </span>
                          )}
                          <span className="px-3 py-1 bg-navy-100 text-navy-700 rounded-full text-sm font-medium">
                            {q.examPeriod}교시 / {q.subject}
                          </span>
                          {q.chapter && (
                            <span className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm">
                              {q.chapter}
                            </span>
                          )}
                          {q.source && (
                            <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm">
                              {q.source}
                            </span>
                          )}
                          <span className="text-sm text-navy-500">문항 {questionIndex + 1}</span>
                        </div>
                        <p className="text-lg text-navy-800 mb-4">{q.question}</p>
                        {q.imageUrl && (
                          <div className="mb-4 rounded-lg overflow-hidden border border-navy-200">
                            <img src={q.imageUrl} alt="문제 이미지" className="max-h-56 w-full object-contain bg-gray-50 p-2" />
                          </div>
                        )}
                        <div className="grid md:grid-cols-2 gap-3 mb-4">
                          {q.options.map((opt, optIdx) => (
                            <div
                              key={optIdx}
                              className={`p-3 rounded-lg border-2 ${
                                optIdx === q.correctAnswer
                                  ? 'border-green-500 bg-green-50 text-green-800'
                                  : optIdx === userAnswer
                                  ? 'border-red-500 bg-red-50 text-red-800'
                                  : 'border-navy-200 text-navy-600'
                              }`}
                            >
                              <div className="flex items-center space-x-2">
                                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                                  optIdx === q.correctAnswer ? 'bg-green-500 text-white'
                                  : optIdx === userAnswer ? 'bg-red-500 text-white'
                                  : 'bg-navy-100 text-navy-700'
                                }`}>
                                  {String.fromCharCode(65 + optIdx)}
                                </span>
                                <span className="text-sm">{opt}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                          <div className="text-sm font-semibold text-blue-800 mb-1">해설</div>
                          <p className="text-sm text-blue-700">{q.explanation || '해설이 등록되지 않았습니다.'}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}
      </main>
    </div>
  );
};
