import React, { useState, useEffect, useCallback } from 'react';
import { Clock, AlertTriangle } from 'lucide-react';

interface TimerProps {
  durationMinutes: number;
  onTimeUp: () => void;
  isRunning: boolean;
  isPaused?: boolean;
}

export const Timer: React.FC<TimerProps> = ({
  durationMinutes,
  onTimeUp,
  isRunning,
  isPaused = false,
}) => {
  const [timeLeft, setTimeLeft] = useState(durationMinutes * 60);

  useEffect(() => {
    setTimeLeft(durationMinutes * 60);
  }, [durationMinutes]);

  useEffect(() => {
    if (!isRunning || isPaused) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, isPaused]);

  useEffect(() => {
    if (timeLeft === 0 && isRunning) {
      onTimeUp();
    }
  }, [timeLeft, isRunning, onTimeUp]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  const isWarning = timeLeft < 300;
  const isCritical = timeLeft < 60;

  return (
    <div
      className={`flex items-center space-x-3 px-4 py-3 rounded-xl ${
        isCritical
          ? 'bg-red-500 text-white animate-pulse'
          : isWarning
          ? 'bg-yellow-500 text-white'
          : 'bg-white shadow-lg'
      }`}
    >
      <Clock
        className={`w-6 h-6 ${
          isCritical
            ? 'text-white'
            : isWarning
            ? 'text-white'
            : 'text-navy-600'
        }`}
      />
      <div className="text-right">
        <div className="text-xs opacity-70">남은 시간</div>
        <div className="text-2xl font-bold font-mono tracking-wider">
          {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
        </div>
      </div>
      {isWarning && !isCritical && (
        <AlertTriangle className="w-5 h-5 ml-2" />
      )}
    </div>
  );
};
