import React from 'react';
import { CheckCircle } from 'lucide-react';
import { StudentAnswer } from '../types';

interface OMRCardProps {
  totalQuestions: number;
  answers: Map<number, number | null>;
  currentQuestion: number;
  onQuestionSelect: (index: number) => void;
  submitted?: boolean;
}

export const OMRCard: React.FC<OMRCardProps> = ({
  totalQuestions,
  answers,
  currentQuestion,
  onQuestionSelect,
  submitted = false,
}) => {
  const getAnswerLabel = (index: number): string => {
    const answer = answers.get(index);
    if (answer === null || answer === undefined) return '';
    return String.fromCharCode(65 + answer);
  };

  const isAnswered = (index: number): boolean => {
    return answers.has(index) && answers.get(index) !== null;
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-4 max-h-[calc(100vh-200px)] overflow-y-auto">
      <h3 className="text-lg font-bold text-navy-800 mb-4 flex items-center justify-between">
        <span>OMR 답안표</span>
        <div className="text-sm font-normal text-navy-500">
          {answers.size} / {totalQuestions} 응답
        </div>
      </h3>

      <div className="grid grid-cols-5 gap-1 text-xs">
        {Array.from({ length: totalQuestions }, (_, i) => (
          <button
            key={i}
            onClick={() => onQuestionSelect(i)}
            disabled={submitted}
            className={`relative p-1.5 rounded border transition-all ${
              currentQuestion === i
                ? 'border-blue-500 bg-blue-100 ring-2 ring-blue-400'
                : isAnswered(i)
                ? 'border-green-400 bg-green-50'
                : 'border-navy-200 hover:border-navy-400 hover:bg-navy-50'
            } ${submitted ? 'cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <div className="font-bold text-navy-800">{i + 1}</div>
            <div
              className={`mt-0.5 text-xs ${
                isAnswered(i) ? 'text-green-600 font-bold' : 'text-navy-400'
              }`}
            >
              {getAnswerLabel(i) || '-'}
            </div>
            {isAnswered(i) && (
              <CheckCircle className="absolute -top-1 -right-1 w-3 h-3 text-green-500 bg-white rounded-full" />
            )}
          </button>
        ))}
      </div>

      <div className="mt-4 pt-4 border-t border-navy-200">
        <div className="flex flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-green-100 border border-green-400 rounded" />
            <span className="text-navy-600">응답완료</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-white border border-navy-200 rounded" />
            <span className="text-navy-600">미응답</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-blue-100 border border-blue-500 rounded" />
            <span className="text-navy-600">현재 문항</span>
          </div>
        </div>
      </div>
    </div>
  );
};
