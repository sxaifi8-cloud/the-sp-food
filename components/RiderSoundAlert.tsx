// FILE: components/RiderSoundAlert.tsx
"use client";
import { useEffect, useRef, useState } from "react";
import OneSignal from "react-onesignal";
import { createClient } from "@/lib/supabase/client";
import { initOneSignal } from "@/components/OneSignalInit";

export default function RiderSoundAlert() {
  const [on, setOn] = useState(false);
  const [pushStatus, setPushStatus] = useState<"idle" | "granted" | "denied">(
    "idle"
  );
  const audio = useRef<AudioContext | null>(null);
  const seen = useRef(new Set<string>());

  const beep = () => {
    const ctx = audio.current;
    if (!ctx) return;
    [0, 0.35, 0.7].forEach((d) => {
      const o = ctx.createOscillator();
      o.frequency.value = 880;
      o.connect(ctx.destination);
      o.start(ctx.currentTime + d);
      o.stop(ctx.currentTime + d + 0.2);
    });
  };

  useEffect(() => {
    if (!on) return;
    const check = async () => {
      const { data } = await createClient()
        .from("orders")
        .select("id")
        .eq("status", "ready");
      const fresh = (data ?? []).filter((o) => !seen.current.has(o.id));
      fresh.forEach((o) => seen.current.add(o.id));
      if (fresh.length) beep();
    };
    check();
    const timer = setInterval(check, 15000);
    return () => clearInterval(timer);
  }, [on]);

  const handleEnable = async () => {
    // 1. Turn on sound beep for when the page is open
    audio.current ||= new AudioContext();
    await audio.current.resume();
    beep();
    setOn(true);

    // 2. Ask for OneSignal push permission for locked-phone alerts
    const ready = await initOneSignal();
    if (!ready) return;

    await OneSignal.Notifications.requestPermission();
    const allowed =
      typeof Notification !== "undefined" &&
      Notification.permission === "granted";
    setPushStatus(allowed ? "granted" : "denied");
  };

  return (
    <button
      type="button"
      className="text-xs font-bold border border-white/25 bg-[#2E3442] text-white rounded-full px-3 py-2 hover:border-[#FFD43B] transition-colors cursor-pointer whitespace-nowrap"
      onClick={handleEnable}
    >
      {on
        ? pushStatus === "granted"
          ? "Alerts On"
          : "Sound On"
        : "Enable Alerts"}
    </button>
  );
}