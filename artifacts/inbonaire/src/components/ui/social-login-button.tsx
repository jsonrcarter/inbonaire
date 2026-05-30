import { Button } from "./button";
import { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip";

interface SocialLoginButtonProps {
  provider: 'google';
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  disabledReason?: string;
}

export function SocialLoginButton({ provider, onClick, children, disabled, disabledReason }: SocialLoginButtonProps) {
  const button = (
    <Button
      variant="outline"
      className="w-full bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-foreground dark:text-white transition-all hover:scale-105 active:scale-95 group relative overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
      type="button"
      onClick={onClick}
      disabled={disabled}
    >
      <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white to-transparent opacity-0 group-hover:opacity-20 group-hover:animate-shimmer"></span>
      {children}
    </Button>
  );

  if (disabled && disabledReason) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="w-full inline-block">{button}</span>
          </TooltipTrigger>
          <TooltipContent>
            <p>{disabledReason}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return button;
}
