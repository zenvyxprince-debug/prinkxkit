import React from "react";

type PrinkxKitLogoProps = {
  showSubtitle?: boolean;
  compact?: boolean;
};

export default function PrinkxKitLogo({
  showSubtitle = false,
  compact = false,
}: PrinkxKitLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-xs ring-1 ring-black/10 dark:ring-white/15">
        <svg
          viewBox="0 0 36 36"
          className="h-5 w-5"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Outer frame with toolkit notch */}
          <rect
            x="4"
            y="6"
            width="28"
            height="24"
            rx="6"
            stroke="currentColor"
            strokeWidth="2.4"
          />
          {/* Minimalist P / Kit geometric mark */}
          <path
            d="M12 24V12H17.5C20.2614 12 22.5 13.7909 22.5 16C22.5 18.2091 20.2614 20 17.5 20H12"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Accent dot representing quick utility node */}
          <circle cx="25.5" cy="24" r="2.2" className="fill-blue-500" />
        </svg>
      </div>

      {!compact && (
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-sm sm:text-base font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
              PrinkxKit
            </span>
            <span className="rounded bg-blue-600/10 dark:bg-blue-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-300">
              PRO
            </span>
          </div>
          {showSubtitle && (
            <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
              Browser Utility Workstation
            </p>
          )}
        </div>
      )}
    </div>
  );
}