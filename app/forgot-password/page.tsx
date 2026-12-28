"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim());
    setBusy(false);
    setMsg(error ? error.message : "If this email has an account, a reset link is on its way.");
  };

  return (
    <main className="min-h-screen bg-[#FAF7F2] text-zinc-900 flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-3">
        <h1 className="text-2xl font-bold">Reset your password</h1>
        <input type="email" required autoComplete="email" placeholder="Your email" value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full border border-stone-300 rounded-xl px-4 py-3 bg-white" />
        <button disabled={busy} className="w-full rounded-xl bg-[#D94E1F] text-white font-bold py-3 disabled:opacity-50">
          {busy ? "Sending..." : "Send reset link"}
        </button>
        {msg && <p role="status" className="text-sm">{msg}</p>}
      </form>
    </main>
  );
}