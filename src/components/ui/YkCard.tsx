"use client";

import React, { useCallback } from "react";

export interface YkCardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevation?: 1 | 2 | 3;
  specular?: boolean;
  rounded?: "2xl" | "3xl";
  children: React.ReactNode;
}

const ELEVATION_CLASS: Record<1 | 2 | 3, string> = {
  1: "yk-glass-1",
  2: "yk-glass-2",
  3: "yk-glass-3",
};

export default function YkCard({
  elevation = 1,
  specular = false,
  rounded = "2xl",
  className = "",
  onMouseMove,
  children,
  ...rest
}: YkCardProps) {
  const handleMouseMove = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (specular) {
        const rect = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty("--yk-spot-x", `${event.clientX - rect.left}px`);
        event.currentTarget.style.setProperty("--yk-spot-y", `${event.clientY - rect.top}px`);
      }
      onMouseMove?.(event);
    },
    [specular, onMouseMove]
  );

  return (
    <div
      onMouseMove={handleMouseMove}
      className={[
        ELEVATION_CLASS[elevation],
        rounded === "3xl" ? "rounded-3xl" : "rounded-2xl",
        specular ? "yk-specular-card" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </div>
  );
}
