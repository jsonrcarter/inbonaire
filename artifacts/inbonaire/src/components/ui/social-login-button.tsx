import { Button } from "./button";
import { ReactNode } from "react";

interface SocialLoginButtonProps {
  provider: 'google' | 'facebook';
  onClick: () => void;
  children: ReactNode;
}

export function SocialLoginButton({ provider, onClick, children }: SocialLoginButtonProps) {
  return (
    <Button
      variant="outline"
      className="bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-foreground dark:text-white transition-all hover:scale-105 active:scale-95 group relative overflow-hidden"
      type="button"
      onClick={onClick}
    >
      {/* Add subtle animation on hover */}
      <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white to-transparent opacity-0 group-hover:opacity-20 group-hover:animate-shimmer"></span>
      {children}
    </Button>
  );
}