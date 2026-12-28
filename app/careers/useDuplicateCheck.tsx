// app/careers/useDuplicateCheck.tsx
"use client";

import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const LABELS: Record<string, string> = {
  email: "Email address",
  phone: "Mobile number",
  cnic: "CNIC number",
  details: "One or more of your details",
};

export function useDuplicateCheck() {
  const [matches, setMatches] = useState<string[]>([]);

  // Returns true (and opens the popup) if anything is already registered.
  // "blocked" means the database has already refused the application.
  const isDuplicate = async (
    isRider: boolean,
    form: { email: string; phone: string; cnic: string },
    blocked = false
  ) => {
    const { data, error } = await createClient().rpc("check_application_duplicate", {
      p_is_rider: isRider,
      p_email: form.email,
      p_phone: form.phone,
      p_cnic: isRider ? form.cnic : null,
    });
    if (error) console.error("Duplicate check failed:", error);
    let found = (data as string[] | null) ?? [];
    if (blocked && found.length === 0) found = ["details"];
    setMatches(found);
    return found.length > 0;
  };

  const popup = matches.length > 0 && (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div role="alertdialog" aria-modal="true" aria-labelledby="dup-title" className="w-full max-w-sm bg-[#242934] border border-[#FFD43B]/50 rounded-3xl p-6 space-y-4 text-center text-white">
        <AlertCircle className="w-12 h-12 text-amber-400 mx-auto" />
        <h2 id="dup-title" className="text-lg font-bold">Already registered</h2>
        <p className="text-sm">Your application was not submitted, because this is already on file:</p>
        <ul className="space-y-1.5">
          {matches.map((m) => (
            <li key={m} className="bg-[#2E3442] rounded-xl px-3 py-2 text-sm font-semibold text-[#FFD43B]">{LABELS[m] ?? m}</li>
          ))}
        </ul>
        <p className="text-xs">
          If you applied before, there is no need to apply again. If this is a mistake, or your details have changed, contact our hiring desk.
        </p>
        <div className="flex flex-col gap-2">
          <button type="button" autoFocus onClick={() => setMatches([])} className="bg-[#FF6B2B] text-sm font-bold py-2.5 rounded-full">
            Check my details
          </button>
          <a href="https://wa.me/923328600449" target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[#FFD43B] underline">
            WhatsApp hiring desk
          </a>
        </div>
      </div>
    </div>
  );

  return { isDuplicate, popup };
}