import React, { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, BookOpen } from 'lucide-react';
import { examPeriods } from '../data/questions';

interface SubjectSelectionProps {
  mode?: 'self-study' | 'subject-mock';
  onSelectSubject: (period: number, subject: string, chapter?: string) => void;
  onBack: () => void;
}

export const SubjectSelection: React.FC<SubjectSelectionProps> = ({
  mode = 'subject-mock',
  onSelectSubject,
  onBack,
}) => {
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);

  const toggleSubject = (key: string) => {
    setExpandedSubject(expandedSubject === key ? null : key);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-50 via-white to-blue-50">
      <header className="bg-gradient-to-r from-navy-800 to-optic-primary text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center py-4">
            <button
              onClick={onBack}
              className="flex items-center space-x-2 mr-6 px-3 py-2 rounded-lg hover:bg-white/10 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>뒤로</span>
            </button>
            <h1 className="text-xl font-bold">
              {mode === 'self-study' ? '개인 자습 — 과목 선택' : '세부과목별 모의고사'}
            </h1>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <p className="text-navy-600">
            {mode === 'self-study'
              ? '과목을 선택하면 해당 과목의 전체 문항이 완전히 무작위로 섞여 출제됩니다.'
              : '이전 오답 문항을 우선 출제하여 취약 부분을 집중적으로 보완할 수 있습니다.'}
          </p>
        </div>

        {examPeriods.map((period) => (
          <div key={period.period} className="mb-8">
            <h2 className="text-xl font-bold text-navy-800 mb-4 flex items-center">
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center mr-3 text-white text-sm font-bold ${
                  period.period === 1
                    ? 'bg-blue-500'
                    : period.period === 2
                    ? 'bg-green-500'
                    : 'bg-purple-500'
                }`}
              >
                {period.period}
              </span>
              {period.title}
            </h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {period.subjects.map((subject) => {
                const subjectKey = `${period.period}-${subject.name}`;
                const isExpanded = expandedSubject === subjectKey;

                return (
                  <div
                    key={subject.name}
                    className="bg-white rounded-xl shadow hover:shadow-lg transition-all duration-300 border-2 border-transparent hover:border-blue-400 overflow-hidden"
                  >
                    <div
                      onClick={() => subject.chapters && subject.chapters.length > 0 && toggleSubject(subjectKey)}
                      className={`p-5 ${!subject.chapters || subject.chapters.length === 0 ? 'cursor-pointer' : 'cursor-pointer'}`}
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-navy-800">{subject.name}</h3>
                        {subject.chapters && subject.chapters.length > 0 && (
                          <button className="p-1 hover:bg-blue-50 rounded-lg transition-colors">
                            {isExpanded ? (
                              <ChevronUp className="w-5 h-5 text-blue-500" />
                            ) : (
                              <ChevronDown className="w-5 h-5 text-navy-400" />
                            )}
                          </button>
                        )}
                      </div>
                      <div className="flex justify-between text-sm text-navy-600 mt-2">
                        <span>{subject.questionCount}문제</span>
                        <span>실전 모의고사</span>
                      </div>
                    </div>

                    {isExpanded && subject.chapters && subject.chapters.length > 0 && (
                      <div className="border-t border-navy-100 bg-gradient-to-b from-blue-50 to-white p-3">
                        <div className="text-xs text-navy-500 mb-2 flex items-center gap-1">
                          <BookOpen className="w-3 h-3" />
                          챕터별 집중 학습
                        </div>
                        <div className="space-y-2">
                          {subject.chapters.map((chapter) => (
                            <button
                              key={chapter.name}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectSubject(period.period, subject.name, chapter.name);
                              }}
                              className="w-full text-left px-3 py-2 bg-white rounded-lg text-sm text-navy-700 hover:bg-blue-100 hover:text-blue-700 transition-colors flex items-center justify-between group"
                            >
                              <span>{chapter.name}</span>
                              <span className="text-xs text-navy-400 group-hover:text-blue-500">
                                {chapter.questionCount}문제
                              </span>
                            </button>
                          ))}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectSubject(period.period, subject.name);
                            }}
                            className="w-full text-center px-3 py-2 bg-blue-500 rounded-lg text-sm text-white hover:bg-blue-600 transition-colors"
                          >
                            {mode === 'self-study' ? '전체 과목 자습' : '전체 과목 풀기'}
                          </button>
                        </div>
                      </div>
                    )}

                    {!isExpanded && (!subject.chapters || subject.chapters.length === 0) && (
                      <div
                        className="border-t border-navy-100 bg-blue-50 p-3 cursor-pointer hover:bg-blue-100 transition-colors"
                        onClick={() => onSelectSubject(period.period, subject.name)}
                      >
                        <span className="text-sm text-blue-600 font-medium hover:text-blue-700">
                          {mode === 'self-study' ? '자습 시작하기' : '시험 시작하기'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </main>
    </div>
  );
};
