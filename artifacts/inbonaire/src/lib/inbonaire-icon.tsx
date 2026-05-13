import React from "react";

interface InbonaireIconProps {
  className?: string;
  size?: number;
}

export function InbonaireIcon({ className = "", size = 24 }: InbonaireIconProps) {
  return (
    <div className={`inline-block ${className}`}>
      <img 
        src="/assets/Inbonaire-02 3d.png" 
        alt="InBonaire Icon" 
        width={size} 
        height={size} 
      />
    </div>
  );
}