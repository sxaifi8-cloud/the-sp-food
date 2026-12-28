"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function SetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const verified = useRef(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setMsg("Use at least 8 characters.");
    if (password !== confirm) return setMsg("The passwords do not match.");
    setBusy(true);
    setMsg("");
    const supabase = createClient();

    // The email link is only used when the button is pressed
    if (!verified.current) {
      const q = new URLSearchParams(window.location.search);
      const type = q.get("type") === "invite" ? "invite" : "recovery";
      const { error } = await supabase.auth.verifyOtp({ token_hash: q.get("token_hash") ?? "", type });
      if (error) {
        setBusy(false);
        return setMsg("This link has expired or was already used. Request a new one below.");
      }
      verified.current = true;
    }

    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setMsg(error.message);
    setDone(true);
  };

  const input = "w-full border border-stone-300 rounded-xl px-4 py-3 bg-white text-zinc-900";

  return (
    <main className="min-h-screen bg-[#FAF7F2] text-zinc-900 flex items-center justify-center p-4">
      {done ? (
        <p className="text-center">
          Password saved. <Link href="/rider" className="underline font-bold">Open Rider Portal</Link>
        </p>
      ) : (
        <form onSubmit={submit} className="w-full max-w-sm space-y-3">
          <h1 className="text-2xl font-bold">Set your password</h1>
          <input type="password" required autoComplete="new-password" placeholder="New password"
            value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
          <input type="password" required autoComplete="new-password" placeholder="Repeat password"
            value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
          {msg && <p role="alert" className="text-sm text-rose-700">{msg}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-[#D94E1F] text-white font-bold py-3 disabled:opacity-50">
            {busy ? "Saving..." : "Save password"}
          </button>
          <Link href="/forgot-password" className="block text-sm underline">Send me a new link</Link>
        </form>
      )}
    </main>
  );
}