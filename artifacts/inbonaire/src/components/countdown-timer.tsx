import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface CountdownTimerProps {
  targetDate: string | Date;
  className?: string;
  prefix?: string;
}

function getTimeLeft(target: Date): { total: number; days: number; hours: number; minutes: number; seconds: number } {
  const total = target.getTime() - Date.now();
  if (total <= 0) return { total: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
  const seconds = Math.floor((total / 1000) % 60);
  const minutes = Math.floor((total / 1000 / 60) % 60);
  const hours = Math.floor((total / (1000 * 60 * 60)) % 24);
  const days = Math.floor(total / (1000 * 60 * 60 * 24));
  return { total, days, hours, minutes, seconds };
}

export function CountdownTimer({ targetDate, className, prefix }: CountdownTimerProps) {
  const target = new Date(targetDate);
  const [timeLeft, setTimeLeft] = useState(() => getTimeLeft(target));

  useEffect(() => {
    setTimeLeft(getTimeLeft(target));
    const id = setInterval(() => {
      const remaining = getTimeLeft(target);
      setTimeLeft(remaining);
      if (remaining.total <= 0) clearInterval(id);
    }, 1_000);
    return () => clearInterval(id);
  }, [targetDate]);

  if (timeLeft.total <= 0) return null;

  const isUrgent = timeLeft.total < 24 * 60 * 60 * 1000;
  const isVeryUrgent = timeLeft.total < 60 * 60 * 1000;

  let label: string;
  if (timeLeft.days > 0) {
    label = `${timeLeft.days}d ${timeLeft.hours}h ${timeLeft.minutes}m`;
  } else if (timeLeft.hours > 0) {
    label = `${timeLeft.hours}h ${timeLeft.minutes}m ${timeLeft.seconds}s`;
  } else {
    label = `${timeLeft.minutes}m ${timeLeft.seconds}s`;
  }

  /*
    Gradient-stroke border achieved with an outer gradient wrapper (p-[2px])
    and an inner solid-colour span. Normal = purple bg + pink→purple border.
    Urgent (< 24 h) = red bg + red gradient border.
  */
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full p-[2px] shadow-sm',
        isUrgent
          ? 'bg-gradient-to-r from-red-500 to-red-300 animate-[pulse_3s_ease-in-out_infinite]'
          : 'bg-gradient-to-r from-pink-400 to-purple-400',
        className,
      )}
    >
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
          isVeryUrgent ? 'animate-[pulse_2s_ease-in-out_infinite]' : '',
          isUrgent ? 'bg-red-600 text-white' : 'bg-purple-600 text-white',
        )}
      >
        {prefix && <span className="opacity-90">{prefix}</span>}
        {label}
      </span>
    </span>
  );
}
