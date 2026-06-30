import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, ArrowRight, AlertCircle, FileCheck, Image, Eye, EyeOff } from 'lucide-react';
import { Question, ExamPeriodInfo } from '../types';
import { Timer } from './Timer';
import { OMRCard } from './OMRCard';
import { examPeriods } from '../data/questions';
import { User } from '../types';

interface ExamContainerProps {
  questions: Question[];
  periodInfo: ExamPeriodInfo | null;
  onComplete: (answers: Map<number, number | null>) => void;
  user: User;
  examName?: string;
}

export const ExamContainer: React.FC<ExamContainerProps> = ({
  questions,
  periodInfo,
  onComplete,
  user,
  examName,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Map<number, number | null>>(new Map());
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [examStarted, setExamStarted] = useState(false);
  const [examEnded, setExamEnded] = useState(false);

  useEffect(() => {
    questions.forEach((_, idx) => {
      if (!answers.has(idx)) {
        setAnswers((prev) => new Map(prev).set(idx, null));
      }
    });
  }, [questions]);

  const handleTimeUp = useCallback(() => {
    setExamEnded(true);
    setShowConfirmModal(true);
  }, []);

  const handleAnswerSelect = (answerIndex: number) => {
    setAnswers((prev) => {
      const newAnswers = new Map(prev);
      newAnswers.set(currentIndex, answerIndex);
      return newAnswers;
    });
  };

  const handleSubmit = () => {
    const answeredCount = Array.from(answers.values()).filter((a) => a !== null).length;
    if (answeredCount < questions.length) {
      setShowConfirmModal(true);
    } else {
      onComplete(answers);
    }
  };

  const confirmSubmit = () => {
    onComplete(answers);
  };

  const currentQuestion = questions[currentIndex];

  const getPeriodDuration = (): number => {
    if (periodInfo) return periodInfo.durationMinutes;

    const totalQuestions = questions.length;
    const maxQuestions = Math.max(...examPeriods.map((p) => p.totalQuestions));
    const maxDuration = Math.max(...examPeriods.map((p) => p.durationMinutes));

    return Math.ceil((totalQuestions / maxQuestions) * maxDuration);
  };

  let relatedImage = '';
  if (currentQuestion?.imageUrl) {
    relatedImage = currentQuestion.imageUrl;
  } else if (currentQuestion?.subject.includes('실무') || currentQuestion?.examPeriod === 3) {
    relatedImage = 'placeholder';
  }

  const answeredCount = Array.from(answers.values()).filter((a) => a !== null).length;

  if (!currentQuestion) {
    return (
      <div className="min-h-screen bg-navy-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-2xl font-bold text-navy-800 mb-4">문제가 없습니다.</div>
          <p className="text-navy-600">선택한 시험 범위에 문제가 없습니다.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-50 via-white to-blue-50">
      <header className="bg-gradient-to-r from-navy-800 to-optic-primary text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-lg font-bold">
                {examName || periodInfo?.title || '모의고사'}
              </h1>
              <p className="text-xs text-blue-200">
                {user?.name} ({user?.id})
              </p>
            </div>
            <div className="flex items-center space-x-4">
              {examStarted && !examEnded && (
                <Timer
                  durationMinutes={getPeriodDuration()}
                  onTimeUp={handleTimeUp}
                  isRunning={true}
                />
              )}
              {!examStarted && (
                <button
                  onClick={() => setExamStarted(true)}
                  className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors flex items-center space-x-2"
                >
                  <FileCheck className="w-5 h-5" />
                  <span>시험 시작</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid lg:grid-cols-4 gap-6">
          <div className="lg:col-span-3">
            {!examStarted ? (
              <div className="bg-white rounded-xl shadow-lg p-8 text-center">
                <div className="mb-6">
                  <h2 className="text-2xl font-bold text-navy-800 mb-2">
                    {examName || periodInfo?.title || '모의고사'}
                  </h2>
                  <p className="text-navy-600">
                    총 {questions.length}문제 / 제한시간 {getPeriodDuration()}분
                  </p>
                </div>
                <div className="bg-navy-50 rounded-lg p-6 mb-6">
                  <h3 className="font-bold text-navy-800 mb-3">시험 안내</h3>
                  <ul className="text-sm text-navy-600 space-y-2 text-left max-w-md mx-auto">
                    <li>- 시험 시작 버튼을 클릭하면 타이머가 시작됩니다.</li>
                    <li>- 제한 시간이 종료되면 자동으로 제출됩니다.</li>
                    <li>- OMR 카드에서 응답 상태를 확인할 수 있습니다.</li>
                    <li>- 객관식 5지선다형으로 구성되어 있습니다.</li>
                  </ul>
                </div>
                <button
                  onClick={() => setExamStarted(true)}
                  className="px-8 py-4 bg-gradient-to-r from-blue-500 to-blue-600 text-white text-lg font-bold rounded-xl shadow-lg hover:from-blue-600 hover:to-blue-700 transform transition-all duration-200 hover:scale-105"
                >
                  시험 시작
                </button>
              </div>
            ) : (
              <>
                <div className="bg-white rounded-xl shadow-lg p-6 mb-4">
                  <div className="flex justify-between items-center mb-4 pb-4 border-b border-navy-100">
                    <div className="flex items-center flex-wrap gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-sm font-bold ${
                          currentQuestion.examPeriod === 1
                            ? 'bg-blue-100 text-blue-700'
                            : currentQuestion.examPeriod === 2
                            ? 'bg-green-100 text-green-700'
                            : 'bg-purple-100 text-purple-700'
                        }`}
                      >
                        {currentQuestion.examPeriod}교시
                      </span>
                      <span className="px-3 py-1 rounded-full text-sm bg-navy-100 text-navy-700">
                        {currentQuestion.subject}
                      </span>
                      {currentQuestion.chapter && (
                        <span className="px-3 py-1 rounded-full text-sm bg-purple-50 text-purple-600">
                          {currentQuestion.chapter}
                        </span>
                      )}
                      {currentQuestion.source && (
                        <span className="px-3 py-1 rounded-full text-sm bg-blue-50 text-blue-600">
                          {currentQuestion.source}
                        </span>
                      )}
                    </div>
                    <div className="text-lg font-bold text-navy-800">
                      문항 {currentIndex + 1} / {questions.length}
                    </div>
                  </div>

                  <div className="mb-6">
                    <div className="text-lg text-navy-800 leading-relaxed">
                      {currentQuestion.question}
                    </div>

                    {relatedImage && (
                      <div className="mt-4 bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <div className="flex items-center justify-center">
                          {currentQuestion.imageUrl ? (
                            <img
                              src={currentQuestion.imageUrl}
                              alt="문제 이미지"
                              className="max-h-72 max-w-full rounded-lg object-contain"
                            />
                          ) : (
                            <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-lg w-full max-w-md h-48 flex flex-col items-center justify-center text-gray-500">
                              <Image className="w-12 h-12 mb-2" />
                              <p className="text-sm">시각 참고 자료</p>
                              <p className="text-xs mt-1">(예: 렌즈미터 인점 사진, 세극등 피팅 등)</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    {currentQuestion.options.map((option, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleAnswerSelect(idx)}
                        className={`w-full text-left p-4 rounded-xl border-2 transition-all duration-200 ${
                          answers.get(currentIndex) === idx
                            ? 'border-blue-500 bg-blue-50 text-navy-800'
                            : 'border-navy-200 hover:border-navy-400 hover:bg-navy-50'
                        }`}
                      >
                        <div className="flex items-center space-x-3">
                          <span
                            className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${
                              answers.get(currentIndex) === idx
                                ? 'bg-blue-500 text-white'
                                : 'bg-navy-100 text-navy-700'
                            }`}
                          >
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span className="flex-1">{option}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <button
                    onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
                    disabled={currentIndex === 0}
                    className="px-6 py-3 bg-white border border-navy-300 rounded-lg hover:bg-navy-50 transition-colors flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ArrowLeft className="w-5 h-5" />
                    <span>이전</span>
                  </button>

                  <div className="flex items-center space-x-4">
                    <div className="text-sm text-navy-600">
                      응답: {answeredCount}/{questions.length}
                    </div>
                    <button
                      onClick={handleSubmit}
                      className="px-6 py-3 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white rounded-lg shadow-lg flex items-center space-x-2 transition-all"
                    >
                      <FileCheck className="w-5 h-5" />
                      <span>제출</span>
                    </button>
                  </div>

                  <button
                    onClick={() =>
                      setCurrentIndex(Math.min(questions.length - 1, currentIndex + 1))
                    }
                    disabled={currentIndex === questions.length - 1}
                    className="px-6 py-3 bg-navy-800 text-white rounded-lg hover:bg-navy-900 transition-colors flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span>다음</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="lg:col-span-1">
            <OMRCard
              totalQuestions={questions.length}
              answers={answers}
              currentQuestion={currentIndex}
              onQuestionSelect={setCurrentIndex}
            />
          </div>
        </div>
      </div>

      {showConfirmModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-md mx-4">
            <div className="flex items-center space-x-3 mb-4">
              <AlertCircle className="w-8 h-8 text-yellow-500" />
              <h3 className="text-xl font-bold text-navy-800">시험 제출 확인</h3>
            </div>
            <p className="text-navy-600 mb-6">
              {examEnded
                ? '제한 시간이 종료되었습니다. 제출하세요.'
                : answeredCount < questions.length
                ? `아직 ${questions.length - answeredCount}문제가 미응답 상태입니다. 제출하시겠습니까?`
                : '모든 문제에 응답했습니다. 제출하시겠습니까?'}
            </p>
            <div className="flex justify-end space-x-3">
              {!examEnded && (
                <button
                  onClick={() => setShowConfirmModal(false)}
                  className="px-4 py-2 border border-navy-300 rounded-lg hover:bg-navy-50 transition-colors"
                >
                  계속 응시
                </button>
              )}
              <button
                onClick={confirmSubmit}
                className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                제출하기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
