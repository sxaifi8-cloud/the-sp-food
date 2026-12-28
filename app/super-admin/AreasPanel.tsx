"use client";

import { useCallback, useEffect, useState } from "react";
import { MapPin, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface Area {
  id: string;
  name: string;
  is_active: boolean;
  lat: number | null;
  lng: number | null;
}

export default function AreasPanel() {
  const [areas, setAreas] = useState<Area[]>([]);
  const [name, setName] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await createClient()
      .from("service_areas")
      .select("*")
      .order("sort_order")
      .order("name");
    if (error) setMsg("Could not load areas: " + error.message);
    else setAreas(data as Area[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (a: Area) => {
    const { error } = await createClient()
      .from("service_areas")
      .update({ is_active: !a.is_active })
      .eq("id", a.id);
    setMsg(error ? error.message : a.name + (a.is_active ? " switched off." : " switched on."));
    load();
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await createClient().from("service_areas").insert({
      name: name.trim(),
      lat: lat ? Number(lat) : null,
      lng: lng ? Number(lng) : null,
      is_active: true,
      sort_order: areas.length + 1,
    });
    if (error) setMsg(error.message);
    else {
      setMsg(name.trim() + " added.");
      setName("");
      setLat("");
      setLng("");
    }
    load();
  };

  const remove = async (a: Area) => {
    if (!window.confirm("Delete " + a.name + "?")) return;
    const { error } = await createClient().from("service_areas").delete().eq("id", a.id);
    setMsg(error ? error.message : a.name + " deleted.");
    load();
  };

  return (
    <section className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
      <div className="px-5 py-4 border-b border-stone-200 bg-[#F3EFE6]/60">
        <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#D94E1F]" />
          Delivery Areas ({areas.filter((a) => a.is_active).length} active)
        </h2>
        <p className="text-xs text-zinc-600 mt-0.5">
          Active areas are where you deliver. Latitude and longitude set the delivery fee.
        </p>
      </div>
      {msg && <p className="mx-5 mt-4 text-xs font-bold text-zinc-800">{msg}</p>}
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {areas.map((a) => (
            <div key={a.id} className="flex items-center gap-1.5 bg-[#FAF7F2] border border-stone-200 rounded-full pl-3 pr-1.5 py-1">
              <span className="text-xs font-semibold text-zinc-900">{a.name}</span>
              <button
                type="button"
                onClick={() => toggle(a)}
                className={"text-[10px] font-extrabold px-2.5 py-1 rounded-full border cursor-pointer " + (a.is_active ? "bg-emerald-100 text-emerald-900 border-emerald-300" : "bg-zinc-200 text-zinc-800 border-zinc-300")}
              >
                {a.is_active ? "Active" : "Off"}
              </button>
              <button type="button" onClick={() => remove(a)} className="p-1 text-zinc-500 hover:text-rose-700 cursor-pointer" title="Delete area">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
        <form onSubmit={add} className="flex flex-col sm:flex-row gap-2">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="New area name" className="flex-1 bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-zinc-900 outline-none focus:border-[#D94E1F]" />
          <input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="Latitude" className="sm:w-28 bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-zinc-900 outline-none focus:border-[#D94E1F]" />
          <input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="Longitude" className="sm:w-28 bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-zinc-900 outline-none focus:border-[#D94E1F]" />
          <button type="submit" className="inline-flex items-center justify-center gap-1.5 bg-[#D94E1F] hover:bg-[#BD3F14] text-white text-xs font-extrabold px-4 py-2 rounded-xl cursor-pointer sa-on-dark">
            <Plus className="w-3.5 h-3.5" /> Add Area
          </button>
        </form>
      </div>
    </section>
  );
}
