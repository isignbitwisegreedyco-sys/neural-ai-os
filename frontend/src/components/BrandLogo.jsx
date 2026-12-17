import React, { useId } from "react";

const SIZE_MAP = {
  xs: "h-6 w-6",
  sm: "h-7 w-7",
  md: "h-8 w-8",
  lg: "h-10 w-10",
  xl: "h-12 w-12",
};

/**
 * NeuralJobs signature "Express Offer Pass" brand mark:
 * Midnight-indigo executive badge + animated emerald/cyan fast-track speed streaks.
 */
export default function BrandLogo({ size = "md", animated = true, className = "" }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `nj-bg-${uid}`;
  const streakId = `nj-streak-${uid}`;
  const barId = `nj-bar-${uid}`;
  const sizeCls = SIZE_MAP[size] || SIZE_MAP.md;

  return (
    <span
      className={`group relative inline-flex shrink-0 items-center justify-center rounded-xl transition-transform duration-300 ${
        animated ? "hover:scale-105" : ""
      } ${sizeCls} ${className}`}
    >
      <svg
        viewBox="0 0 40 40"
        className="h-full w-full drop-shadow-xs"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgId} x1="4" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="55%" stopColor="#1E1B4B" />
            <stop offset="100%" stopColor="#0B1324" />
          </linearGradient>
          <linearGradient id={streakId} x1="4" y1="14" x2="14" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
          <linearGradient id={barId} x1="17" y1="27" x2="29" y2="27" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#2DD4BF" />
          </linearGradient>
        </defs>

        <rect width="40" height="40" rx="10.5" fill={`url(#${bgId})`} />
        <rect
          x="0.75"
          y="0.75"
          width="38.5"
          height="38.5"
          rx="9.75"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1.2"
        />

        {/* Kinetic Fast-Track Speed Trails */}
        <path
          d="M6.5 15.2H11.8"
          stroke={`url(#${streakId})`}
          strokeWidth="2.4"
          strokeLinecap="round"
          className={animated ? "express-streak-1" : ""}
        />
        <path
          d="M5.2 20H11.2"
          stroke={`url(#${streakId})`}
          strokeWidth="2.4"
          strokeLinecap="round"
          className={animated ? "express-streak-2" : ""}
        />
        <path
          d="M7.5 24.8H11.8"
          stroke={`url(#${streakId})`}
          strokeWidth="2.4"
          strokeLinecap="round"
          className={animated ? "express-streak-3" : ""}
        />

        {/* Floating Corporate ID Credential Pass */}
        <rect x="14.2" y="9.2" width="18.2" height="21.6" rx="4" fill="#FFFFFF" />
        <rect x="20.1" y="11.4" width="6.4" height="2" rx="1" fill="#0F172A" />

        {/* Candidate Collar Silhouette */}
        <circle cx="23.3" cy="17.8" r="2.45" fill="#0F172A" />
        <path
          d="M18.4 24.9C19 22.3 20.8 21.1 23.3 21.1C25.8 21.1 27.6 22.3 28.2 24.9"
          fill="#0F172A"
        />

        {/* Verified Emerald Offer Status Bar */}
        <rect x="17.2" y="27.1" width="12.2" height="2" rx="1" fill={`url(#${barId})`} />

        {/* Top-Right Priority Pulse Dot */}
        <circle
          cx="30.2"
          cy="11.4"
          r="2.1"
          fill="#10B981"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          className={animated ? "animate-pulse" : ""}
        />
      </svg>
    </span>
  );
}
