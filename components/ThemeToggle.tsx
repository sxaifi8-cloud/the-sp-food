// components/ThemeToggle.tsx
"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export default function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = localStorage.getItem("sp_food_theme");
    const initial = saved === "dark" ? "dark" : "light";
    setTheme(initial);
    document.documentElement.setAttribute("data-theme", initial);
  }, []);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("sp_food_theme", next);
    document.documentElement.setAttribute("data-theme", next);
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={
        theme === "light" ? "Switch to Dark Theme" : "Switch to Cream Theme"
      }
      title={
        theme === "light" ? "Switch to Dark Mode" : "Switch to Cream Mode"
      }
      className="flex items-center gap-1.5 bg-[#2E3442] hover:opacity-90 border border-white/15 text-white p-2 sm:px-3 sm:py-2 rounded-full transition-all shrink-0 cursor-pointer"
    >
      {theme === "light" ? (
        <>
          <Moon className="w-4 h-4 text-[#FF6B2B]" />
          <span className="hidden lg:inline text-xs font-semibold tracking-wide">
            Dark
          </span>
        </>
      ) : (
        <>
          <Sun className="w-4 h-4 text-[#FFD43B]" />
          <span className="hidden lg:inline text-xs font-semibold tracking-wide">
            Cream
          </span>
        </>
      )}
    </button>
  );
}