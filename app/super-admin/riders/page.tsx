// app/super-admin/riders/page.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bike, Clock, Mail, MapPin, MessageCircle, Phone, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface Rider {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  zone?: string;
  vehicle?: string;
  shift?: string;
}

const button =
  "flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white py-2.5 text-xs font-bold hover:bg-[#F3EFE6]";

export default function RidersPage() {
  const [riders, setRiders] = useState<Rider[]>([]);
  const [status, setStatus] = useState("Loading riders...");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      const { data: me } = await supabase.from("profiles").select("role").eq("id", user?.id ?? "").maybeSingle();
      if (!["admin", "super_admin"].includes(me?.role))
        return setStatus("Sign in with an admin account to see riders.");

      const [profiles, apps] = await Promise.all([
        supabase.from("profiles").select("*").eq("role", "rider"),
        supabase.from("rider_applications").select("*").eq("status", "approved"),
      ]);
      if (profiles.error) return setStatus(profiles.error.message);

      setRiders((profiles.data as Rider[]).map((r) => {
        const a = apps.data?.find((x) => x.email?.toLowerCase() === r.email?.toLowerCase());
        return { ...r, zone: a?.preferred_zone, vehicle: a?.vehicle_type, shift: a?.shift_preference };
      }));
      setStatus("");
    };
    load();
  }, []);

  const q = query.trim().toLowerCase();
  const visible = riders.filter((r) =>
    [r.full_name, r.email, r.phone, r.zone].join(" ").toLowerCase().includes(q)
  );

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-zinc-900 antialiased">
      <header className="sticky top-0 z-40 bg-white border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img src="/logo.png?v=3" alt="The SP Food" className="w-10 h-10 rounded-full object-cover border-2 border-[#D94E1F]" />
            <div className="leading-tight">
              <p className="font-extrabold">The SP Food</p>
              <p className="text-[11px] text-zinc-600">Rider Management</p>
            </div>
          </div>
          <Link href="/super-admin" className="inline-flex items-center gap-1.5 rounded-full bg-[#F3EFE6] border border-stone-300 px-3.5 py-2 text-xs font-bold">
            <ArrowLeft className="w-3.5 h-3.5 text-[#D94E1F]" /> Dashboard
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">Riders</h1>
            <p className="text-sm text-zinc-600">{riders.length} with portal access</p>
          </div>
          <label className="relative block sm:w-80">
            <Search className="w-4 h-4 text-[#D94E1F] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, phone or zone" aria-label="Search riders"
              className="w-full rounded-2xl border border-stone-300 bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-[#D94E1F]" />
          </label>
        </div>

        {status || visible.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-zinc-600">
            {status || (q ? "No riders match your search." : "No riders yet.")}
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {visible.map((r) => {
              const wa = r.phone?.replace(/\D/g, "").replace(/^0/, "92");
              return (
                <li key={r.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm flex flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <span className="w-12 h-12 shrink-0 rounded-full bg-[#D94E1F] text-white text-lg font-extrabold flex items-center justify-center">
                      {(r.full_name || r.email || "R").charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="font-extrabold truncate">{r.full_name || "Name not set"}</p>
                      <span className="inline-block rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-bold px-2 py-0.5">Access active</span>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-zinc-700 flex-1">
                    <p className="flex gap-2 break-all"><Mail className="w-4 h-4 shrink-0 text-[#D94E1F]" />{r.email || "No email"}</p>
                    <p className="flex gap-2"><Phone className="w-4 h-4 shrink-0 text-[#D94E1F]" />{r.phone || "No phone"}</p>
                    {r.zone && <p className="flex gap-2"><MapPin className="w-4 h-4 shrink-0 text-[#D94E1F]" />{r.zone}</p>}
                    {r.vehicle && <p className="flex gap-2"><Bike className="w-4 h-4 shrink-0 text-[#D94E1F]" />{r.vehicle}</p>}
                    {r.shift && <p className="flex gap-2"><Clock className="w-4 h-4 shrink-0 text-[#D94E1F]" />{r.shift}</p>}
                  </div>

                  {r.phone && (
                    <div className="flex gap-2">
                      <a href={`tel:${r.phone}`} className={button}><Phone className="w-4 h-4" /> Call</a>
                      <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className={`${button} text-emerald-800`}>
                        <MessageCircle className="w-4 h-4" /> WhatsApp
                      </a>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}