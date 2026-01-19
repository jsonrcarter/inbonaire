import { DAYS_OF_WEEK } from "@/lib/utils/constants";

interface BusinessHoursProps {
  hours: Array<{
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    isClosed: boolean;
  }>;
  showAll?: boolean;
}

export function BusinessHours({ hours, showAll = false }: BusinessHoursProps) {
  const today = new Date().getDay();
  const sortedHours = [...hours].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  
  // Format time from 24h to 12h format
  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':');
    const h = parseInt(hours, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hour = h % 12 || 12;
    return `${hour}:${minutes} ${ampm}`;
  };
  
  // If not showing all, just show today's hours
  if (!showAll) {
    const todayHours = hours.find(h => h.dayOfWeek === today);
    
    if (!todayHours) {
      return <p className="text-sm font-medium text-muted-foreground">Call for hours</p>;
    }
    
    if (todayHours.isClosed) {
      return <p className="text-sm font-medium">Closed today</p>;
    }
    
    return (
      <p className="text-sm font-medium">
        {formatTime(todayHours.openTime)} - {formatTime(todayHours.closeTime)}
      </p>
    );
  }
  
  // Show full schedule
  return (
    <div className="space-y-1">
      {sortedHours.map((hour) => (
        <div key={hour.dayOfWeek} className="flex justify-between text-sm">
          <span className={hour.dayOfWeek === today ? "font-medium" : ""}>
            {DAYS_OF_WEEK[hour.dayOfWeek]}
          </span>
          <span>
            {hour.isClosed ? (
              <span className="text-gray-500">Closed</span>
            ) : (
              `${formatTime(hour.openTime)} - ${formatTime(hour.closeTime)}`
            )}
          </span>
        </div>
      ))}
    </div>
  );
}
