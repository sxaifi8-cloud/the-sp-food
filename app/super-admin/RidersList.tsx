"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface Rider { id: string; full_name: string | null; email: string | null; phone: string | null; }

export default function RidersList() {
  const [riders, setRiders] = useState<Rider[]>([]);
  const [msg, setMsg] = useState("Loading riders...");

  useEffect(() => {
    createClient().from("profiles").select("*").eq("role", "rider").then(({ data, error }) => {
      setRiders((data as Rider[]) ?? []);
      setMsg(error ? error.message : data?.length ? "" : "No riders yet. Approve an application to add one.");
    });
  }, []);

  return (
    <section id="riders" className="bg-white border border-stone-200 rounded-2xl p-5 scroll-mt-24">
      <h2 className="font-bold">Riders ({riders.length})</h2>
      {msg && <p className="text-xs text-zinc-600 mt-2">{msg}</p>}
      <ul className="divide-y divide-stone-200 mt-2">
        {riders.map((r) => (
          <li key={r.id} className="py-2 text-sm flex flex-wrap gap-x-4">
            <strong>{r.full_name || "Name not set"}</strong>
            <span className="break-all">{r.email}</span>
            {r.phone && <a href={`tel:${r.phone}`} className="text-emerald-700">{r.phone}</a>}
          </li>
        ))}
      </ul>
    </section>
  );
}