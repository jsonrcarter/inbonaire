
import React from "react";
import { cn } from "./utils";

interface InbonaireLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function InbonaireLogo({ className = "", size = "md" }: InbonaireLogoProps) {
  const dimensions = {
    sm: "h-8 w-8",
    md: "h-12 w-12",
    lg: "h-16 w-16"
  }[size];

  return (
    <div className={cn("flex items-center", className)}>
      <img 
        src="/assets/Inbonaire-02 3d.png" 
        alt="InBonaire Logo"
        className={cn(dimensions, "object-contain")}
      />
    </div>
  );
}
