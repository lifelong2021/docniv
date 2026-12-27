"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface AdBannerProps {
  slot: string;
  className?: string;
}

export default function AdBanner({ slot, className = "" }: AdBannerProps) {
  const pushed = useRef(false);

  useEffect(() => {
    if (!slot || pushed.current) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      pushed.current = true;
    } catch {
      // Ignore duplicate push or ad-blocker errors
    }
  }, [slot]);

  // Stay completely hidden until a real AdSense slot ID is provided
  if (!slot) return null;

  return (
    <div
      className={`w-full max-w-4xl mx-auto my-6 px-2 flex flex-col items-center ${className}`}
      aria-label="Advertisement"
    >
      <span className="text-[10px] uppercase tracking-widest text-neutral-400 mb-1.5 select-none">
        Advertisement
      </span>
      <div className="w-full min-h-[100px] sm:min-h-[90px] flex items-center justify-center overflow-hidden rounded-lg bg-neutral-50/60 dark:bg-neutral-900/40">
        <ins
          className="adsbygoogle"
          style={{ display: "block", width: "100%" }}
          data-ad-client="ca-pub-2935877853323055"
          data-ad-slot={slot}
          data-ad-format="horizontal"
          data-full-width-responsive="true"
        />
      </div>
    </div>
  );
}