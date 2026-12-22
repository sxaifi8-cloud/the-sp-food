// components/AreaPicker.tsx
"use client";

import { useEffect } from "react";
import { MapPin } from "lucide-react";
import { FAISALABAD_AREAS } from "@/data/areas";

const KEY = "sp_food_area";

export default function AreaPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (area: string) => void;
}) {
  // Remember the customer's area between visits
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved && FAISALABAD_AREAS.includes(saved)) onChange(saved);
    } catch {}
  }, [onChange]);

  const select = (area: string) => {
    const next = area === value ? "" : area;
    onChange(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {}
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2.5">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-white mb-2">
        <MapPin className="w-4 h-4 text-[#FF8A50]" />
        {value ? `Delivering to ${value}` : "Where should we deliver?"}
      </p>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {FAISALABAD_AREAS.map((area) => (
          <button
            key={area}
            type="button"
            aria-pressed={value === area}
            onClick={() => select(area)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium ${
              value === area
                ? "bg-[#FF6B2B] border-[#FF6B2B] text-white"
                : "bg-[#2E3442] border-white/20 text-white hover:border-[#FFD43B]"
            }`}
          >
            {area}
          </button>
        ))}
      </div>
    </div>
  );
}