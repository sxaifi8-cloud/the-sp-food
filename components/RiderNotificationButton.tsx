// components/RiderNotificationButton.tsx
"use client";

import { useEffect, useState } from "react";
import OneSignal from "react-onesignal";
import { initOneSignal } from "@/components/OneSignalInit";

type Status = "loading" | "off" | "on" | "blocked" | "unsupported";

function readStatus(): Status {
  if (!OneSignal.Notifications.isPushSupported()) return "unsupported";
  if (typeof Notification !== "undefined" && Notification.permission === "denied") {
    return "blocked";
  }
  return OneSignal.User.PushSubscription.optedIn ? "on" : "off";
}

export default function RiderNotificationButton() {
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (active) setStatus(readStatus());
    };

    initOneSignal().then((ready) => {
      if (!active) return;
      if (!ready) return setStatus("unsupported");
      refresh();
      OneSignal.User.PushSubscription.addEventListener("change", refresh);
    });

    return () => {
      active = false;
      OneSignal.User?.PushSubscription?.removeEventListener("change", refresh);
    };
  }, []);

  const enable = async () => {
    try {
      await OneSignal.User.PushSubscription.optIn(); // asks permission if needed
    } catch (error) {
      console.warn("Could not enable notifications:", error);
    }
    setStatus(readStatus());
  };

  if (status === "loading") return null;

  if (status === "on") {
    return <p className="text-sm text-green-600">Order alerts are on</p>;
  }

  if (status === "blocked") {
    return (
      <p className="text-sm text-red-600">
        Notifications are blocked. Allow them for this site in your browser settings, then reload.
      </p>
    );
  }

  if (status === "unsupported") {
    return (
      <p className="text-sm text-amber-600">
        Alerts are not available here. On iPhone, add this site to your Home Screen and open it from there.
      </p>
    );
  }

  return (
    <button
      type="button"
      onClick={enable}
      className="w-full rounded-lg bg-orange-600 px-4 py-3 font-semibold text-white"
    >
      Turn on new order alerts
    </button>
  );
}