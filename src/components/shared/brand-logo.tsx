"use client";

import { useState, useEffect } from "react";
import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";

export function BrandLogo({
  className,
  showText = true,
  variant = "light",
  onClick,
}: {
  className?: string;
  showText?: boolean;
  variant?: "light" | "dark";
  onClick?: () => void;
}) {
  const branding = useAppStore((s) => s.branding);
  const appName = branding.appName || "CourseLearn";
  const isDefaultName = appName === "CourseLearn";
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [branding.logoUrl]);

  const isDark = variant === "dark";

  return (
    <button
      onClick={onClick}
      className={cn("flex items-center gap-2.5 group text-start", className)}
      aria-label={`${appName} home`}
    >
      <span
        className={cn(
          "relative inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-full shadow-sm transition-transform group-hover:scale-105 shrink-0 ring-2",
          isDark
            ? "bg-[#2B3B3A] text-[#E5B349] ring-[#D49C2F]/80"
            : "bg-primary text-[#E5B349] ring-[#D49C2F]/45"
        )}
      >
        {branding.logoUrl && !imgFailed ? (
          <img
            key="brand-logo-img"
            src={branding.logoUrl}
            alt={appName}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain bg-card p-0.5"
          />
        ) : (
          <GraduationCap key="brand-logo-icon" className="h-5 w-5" />
        )}
      </span>
      {showText && (
        <span
          className={cn(
            "font-heading text-lg font-semibold tracking-tight truncate",
            isDark ? "text-white" : "text-foreground"
          )}
        >
          {isDefaultName ? (
            <span key="brand-default">
              Course
              <span className={isDark ? "text-[#E5B349]" : "text-accent"}>
                Learn
              </span>
            </span>
          ) : (
            <span key="brand-custom">{appName}</span>
          )}
        </span>
      )}
    </button>
  );
}
