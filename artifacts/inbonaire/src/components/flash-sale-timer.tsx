import { useState, useEffect } from 'react';
import { Zap, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface FlashSaleTimerProps {
  endTime: Date | string;
  className?: string;
  variant?: 'badge' | 'full' | 'compact';
  onExpire?: () => void;
  icon?: React.ComponentType<{ className?: string }>;
  hideOnExpire?: boolean;
  expiredLabel?: string;
}

function getTimeRemaining(endTime: Date) {
  const total = endTime.getTime() - Date.now();
  if (total <= 0) {
    return { total: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  
  const seconds = Math.floor((total / 1000) % 60);
  const minutes = Math.floor((total / 1000 / 60) % 60);
  const hours = Math.floor((total / (1000 * 60 * 60)) % 24);
  const days = Math.floor(total / (1000 * 60 * 60 * 24));
  
  return { total, days, hours, minutes, seconds };
}

export function FlashSaleTimer({ endTime, className, variant = 'full', onExpire, icon: IconComponent, hideOnExpire, expiredLabel }: FlashSaleTimerProps) {
  const [timeLeft, setTimeLeft] = useState(() => getTimeRemaining(new Date(endTime)));
  
  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = getTimeRemaining(new Date(endTime));
      setTimeLeft(remaining);
      
      if (remaining.total <= 0) {
        clearInterval(timer);
        onExpire?.();
      }
    }, 1000);
    
    return () => clearInterval(timer);
  }, [endTime, onExpire]);
  
  if (timeLeft.total <= 0) {
    if (hideOnExpire) return null;
    if (variant === 'badge') {
      const ExpiredIcon = IconComponent ?? Clock;
      const label = expiredLabel ?? 'Sale Ended';
      return (
        <Badge
          className={cn(
            "text-white border-0 p-[2px] bg-gradient-to-r from-slate-500 to-slate-400 animate-[pulse_3s_ease-in-out_infinite]",
            className
          )}
        >
          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold bg-slate-600 text-white whitespace-nowrap overflow-hidden">
            <ExpiredIcon className="h-3 w-3 flex-shrink-0" />
            {label}
          </span>
        </Badge>
      );
    }
    return (
      <Badge variant="secondary" className={cn("bg-gray-100 text-gray-500", className)}>
        {expiredLabel ?? 'Sale Ended'}
      </Badge>
    );
  }
  
  const pad = (n: number) => n.toString().padStart(2, '0');
  
  if (variant === 'badge') {
    const isUrgent = timeLeft.total < 24 * 60 * 60 * 1000;
    const isVeryUrgent = timeLeft.total < 60 * 60 * 1000;
    const displayTime = timeLeft.days > 0
      ? `${timeLeft.days}d ${pad(timeLeft.hours)}h`
      : timeLeft.hours > 0
        ? `${pad(timeLeft.hours)}:${pad(timeLeft.minutes)}:${pad(timeLeft.seconds)}`
        : `${pad(timeLeft.minutes)}:${pad(timeLeft.seconds)}`;
    const Icon = IconComponent ?? Zap;

    return (
      <Badge
        className={cn(
          "text-white border-0 p-[2px]",
          isUrgent
            ? "bg-gradient-to-r from-red-500 to-red-300 animate-[pulse_3s_ease-in-out_infinite]"
            : "bg-gradient-to-r from-pink-400 to-purple-400",
          className
        )}
      >
        <span className={cn(
          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
          isVeryUrgent ? "bg-red-600 animate-[pulse_2s_ease-in-out_infinite]" : "",
          isUrgent ? "bg-red-600 text-white" : "bg-purple-600 text-white"
        )}>
          <Icon className="h-3 w-3 mr-1" />
          {displayTime}
        </span>
      </Badge>
    );
  }
  
  if (variant === 'compact') {
    return (
      <div className={cn("flex items-center gap-1 text-red-600 dark:text-red-400 text-sm font-medium", className)}>
        <Clock className="h-3.5 w-3.5" />
        <span>
          {timeLeft.days > 0 && `${timeLeft.days}d `}
          {pad(timeLeft.hours)}:{pad(timeLeft.minutes)}:{pad(timeLeft.seconds)}
        </span>
      </div>
    );
  }
  
  return (
    <div className={cn(
      "bg-gradient-to-r from-red-500 via-orange-500 to-yellow-500 p-4 rounded-xl text-white",
      className
    )}>
      <div className="flex items-center gap-2 mb-2">
        <Zap className="h-5 w-5 animate-pulse" />
        <span className="font-bold text-lg">Flash Sale!</span>
      </div>
      
      <div className="flex items-center justify-center gap-2">
        {timeLeft.days > 0 && (
          <div className="flex flex-col items-center bg-white/20 rounded-lg p-2 min-w-[50px]">
            <span className="text-2xl font-bold">{timeLeft.days}</span>
            <span className="text-xs uppercase tracking-wide">Days</span>
          </div>
        )}
        <div className="flex flex-col items-center bg-white/20 rounded-lg p-2 min-w-[50px]">
          <span className="text-2xl font-bold">{pad(timeLeft.hours)}</span>
          <span className="text-xs uppercase tracking-wide">Hrs</span>
        </div>
        <span className="text-2xl font-bold">:</span>
        <div className="flex flex-col items-center bg-white/20 rounded-lg p-2 min-w-[50px]">
          <span className="text-2xl font-bold">{pad(timeLeft.minutes)}</span>
          <span className="text-xs uppercase tracking-wide">Min</span>
        </div>
        <span className="text-2xl font-bold">:</span>
        <div className="flex flex-col items-center bg-white/20 rounded-lg p-2 min-w-[50px]">
          <span className="text-2xl font-bold animate-pulse">{pad(timeLeft.seconds)}</span>
          <span className="text-xs uppercase tracking-wide">Sec</span>
        </div>
      </div>
      
      <p className="text-center text-sm mt-2 opacity-90">
        Hurry! Limited time offer
      </p>
    </div>
  );
}

export function FlashSaleBadge({ 
  discount, 
  endTime, 
  className 
}: { 
  discount: string; 
  endTime?: Date | string; 
  className?: string 
}) {
  return (
    <div className={cn("relative", className)}>
      <Badge className="bg-gradient-to-r from-red-500 to-orange-500 text-white text-xs px-2 py-1">
        <Zap className="h-3 w-3 mr-1 inline" />
        {discount}
      </Badge>
      {endTime && (
        <div className="absolute -bottom-4 left-0 right-0">
          <FlashSaleTimer endTime={endTime} variant="compact" className="text-[10px] justify-center" />
        </div>
      )}
    </div>
  );
}
