import { Crown } from "lucide-react";

interface PremiumTagProps {
  isPremium: boolean;
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function PremiumTag({ isPremium, className = "", size = "md" }: PremiumTagProps) {
  if (!isPremium) return null;

  const sizeClasses = {
    sm: "h-4 w-4",
    md: "h-5 w-5", 
    lg: "h-6 w-6"
  };

  return (
    <div className={`inline-flex items-center gap-1 ${className}`}>
      <Crown 
        className={`${sizeClasses[size]} text-yellow-500 fill-yellow-500`}
        aria-label="Premium Business"
      />
    </div>
  );
}