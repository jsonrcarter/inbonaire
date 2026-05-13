import React from "react";

interface InbonaireLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function InbonaireLogo({ className = "", size = "md" }: InbonaireLogoProps) {
  // Set sizing based on the size prop
  const dimensions = {
    sm: { width: 24, height: 24 },
    md: { width: 32, height: 32 },
    lg: { width: 48, height: 48 },
  }[size];

  return (
    <div className={`inline-block ${className}`}>
      <img 
        src="/assets/Inbonaire-02 3d.png" 
        alt="InBonaire Logo" 
        width={dimensions.width} 
        height={dimensions.height} 
      />
    </div>
  );
}