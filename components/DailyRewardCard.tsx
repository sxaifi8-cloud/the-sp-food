// components/DailyRewardCard.tsx
"use client";

import Link from "next/link";
import { ArrowRight, Gift } from "lucide-react";

// Inline colours so the light/dark theme styles don't change them
const white = { color: "#ffffff" };
const gold = { color: "#FFD43B" };

export default function DailyRewardCard({ signedIn }: { signedIn: boolean }) {
  return (
    <Link
      href={signedIn ? "/profile" : "/login"}
      className="group relative overflow-hidden rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3 shadow-lg transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6B2B]"
      style={{
        background:
          "radial-gradient(circle at 90% 50%, rgba(255,107,43,0.55), transparent 55%), linear-gradient(120deg, #17140F, #3A1E0E)",
        border: "1px solid rgba(255,212,59,0.45)",
      }}
    >
      <div className="relative space-y-2 min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em]" style={gold}>
          Daily spin &amp; win
        </p>
        <h3 className="text-xl sm:text-2xl font-extrabold leading-tight" style={white}>
          Win up to <span style={gold}>Rs. 50 OFF</span>
        </h3>
        <p className="text-xs font-medium" style={{ color: "#E7DED3" }}>
          One free spin every 24 hours
        </p>
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold"
          style={{ background: "#FFD43B", color: "#17140F" }}
        >
          {signedIn ? "Spin now" : "Sign in to spin"}
          <ArrowRight className="w-3.5 h-3.5 motion-safe:transition-transform group-hover:translate-x-1" />
        </span>
      </div>

      {/* Prize wheel */}
      <div aria-hidden="true" className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0">
        <div
          className="w-full h-full rounded-full motion-safe:transition-transform motion-safe:duration-700 group-hover:rotate-180"
          style={{
            background:
              "repeating-conic-gradient(#FF6B2B 0deg 45deg, #FFD43B 45deg 90deg)",
            border: "4px solid #ffffff",
            boxShadow: "0 0 24px rgba(255,212,59,0.45)",
          }}
        />
        <div
          className="absolute inset-0 m-auto w-10 h-10 rounded-full flex items-center justify-center"
          style={{ background: "#17140F", border: "2px solid #ffffff" }}
        >
          <Gift className="w-5 h-5" style={gold} />
        </div>
        {/* Pointer */}
        <div
          className="absolute -top-1 left-1/2 -translate-x-1/2 w-3 h-4"
          style={{ background: "#ffffff", clipPath: "polygon(0 0, 100% 0, 50% 100%)" }}
        />
      </div>
    </Link>
  );
}