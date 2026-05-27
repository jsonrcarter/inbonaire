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

  return (
    <span
      className={cn(
        'text-xs font-medium tabular-nums',
        isVeryUrgent ? 'text-red-600 animate-pulse' : isUrgent ? 'text-red-500' : 'text-muted-foreground',
        className,
      )}
    >
      {prefix ? `${prefix} ${label}` : label}
    </span>
  );
}
