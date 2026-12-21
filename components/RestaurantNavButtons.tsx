// components/RestaurantNavButtons.tsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Home } from "lucide-react";

type NavButtonVariant = "overlay" | "header";

interface NavButtonProps {
  variant?: NavButtonVariant;
  className?: string;
}

// Two distinct looks, because the two places these buttons sit have very
// different backgrounds:
//  - "overlay": sits on top of the hero photo. A dark frosted-glass circle
//    reads clearly against any bright image. Uses text-[#ffffff] rather
//    than Tailwind's text-white class, because globals.css has a rule
//    that forces .text-white to a dark color whenever [data-theme="light"]
//    is active (for the home page's cream-mode mapping). This button
//    always sits on a dark overlay regardless of the site theme, so its
//    icon needs to stay white regardless of theme too — the arbitrary
//    hex class sidesteps that global override.
//  - "header": sits on the sticky header, which is itself near-black
//    (#0F1115). A dark circle there has almost no contrast against the
//    header and all but disappears. This variant uses a lighter,
//    gold-accented circle instead so it stays visible once scrolled.
const VARIANT_STYLES: Record<NavButtonVariant, string> = {
  overlay:
    "w-10 h-10 rounded-full bg-black/45 backdrop-blur-md border border-white/20 flex items-center justify-center text-[#ffffff] shadow-lg hover:bg-black/60 hover:border-[#FF5A1F] transition-colors",
  header:
    "w-9 h-9 rounded-full bg-white/10 border border-[#F5C542]/40 flex items-center justify-center text-[#F5C542] shadow-md hover:bg-[#FF5A1F]/20 hover:border-[#FF5A1F] hover:text-[#FF5A1F] transition-colors",
};

/**
 * True "Back" behavior: returns to whatever page the user actually came
 * from (search results, a filtered list, a shared link's previous page),
 * using the browser's own history — not a hardcoded route.
 *
 * Falls back to "/" only when there's nowhere to go back to (e.g. the
 * restaurant page was opened directly in a new tab, so history.length
 * is 1 and router.back() would do nothing).
 */
export function BackButton({ variant = "overlay", className }: NavButtonProps) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label="Go back"
      className={className ?? VARIANT_STYLES[variant]}
    >
      <ArrowLeft className="w-5 h-5" strokeWidth={2.5} />
    </button>
  );
}

/**
 * "Home" is intentionally a plain Link, not router logic — it always
 * takes the user to the homepage, regardless of browsing history.
 * Keeping it a Link (rather than a button + router.push) also means it
 * gets proper prefetching and works with middle-click / open-in-new-tab,
 * same as any other navigation link on the site.
 */
export function HomeButton({ variant = "overlay", className }: NavButtonProps) {
  return (
    <Link
      href="/"
      aria-label="Go to home"
      className={className ?? VARIANT_STYLES[variant]}
    >
      <Home className="w-5 h-5" strokeWidth={2.5} />
    </Link>
  );
}