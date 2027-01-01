// app/set-password/page.tsx
"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getHomePath } from "@/lib/role-home";

export default function SetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [home, setHome] = useState("");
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

    const { data, error } = await supabase.auth.updateUser({ password });
    if (error) {
      setBusy(false);
      return setMsg(error.message);
    }
    setHome(await getHomePath(data.user.id));
    setBusy(false);
  };

  const input =
    "w-full border border-stone-300 rounded-xl px-4 py-3 bg-[#FAF7F2] text-zinc-900 outline-none focus:border-[#D94E1F]";

  return (
    <main className="min-h-screen bg-[#FAF7F2] text-zinc-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 shadow-sm">
        {home ? (
          <div className="text-center space-y-4">
            <h1 className="text-2xl font-extrabold">Password saved</h1>
            <Link href={home} className="inline-block bg-[#D94E1F] hover:bg-[#BD3F14] text-white font-bold px-6 py-3 rounded-xl">
              Continue to your account
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <h1 className="text-2xl font-extrabold">Set your password</h1>
            <input type="password" required autoComplete="new-password" placeholder="New password"
              value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
            <input type="password" required autoComplete="new-password" placeholder="Repeat password"
              value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
            {msg && <p role="alert" className="text-sm text-rose-700">{msg}</p>}
            <button disabled={busy} className="w-full rounded-xl bg-[#D94E1F] hover:bg-[#BD3F14] text-white font-bold py-3 disabled:opacity-50 cursor-pointer">
              {busy ? "Saving..." : "Save password"}
            </button>
            <Link href="/forgot-password" className="block text-center text-sm underline">
              Send me a new link
            </Link>
          </form>
        )}
      </div>
    </main>
  );
}