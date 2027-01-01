// components/OneSignalInit.tsx
"use client";

import { useEffect } from "react";
import OneSignal from "react-onesignal";
import { createClient } from "@/lib/supabase/client";

let initPromise: Promise<boolean> | null = null;

// Starts OneSignal once. Other components can await this before using OneSignal.
export function initOneSignal(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (initPromise) return initPromise;

  const host = window.location.hostname;
  const isProductionDomain =
    host === "www.thespfood.pk" || host === "thespfood.pk";

  // Separate dev App ID elsewhere (e.g. localhost); skipped if not configured
  const appId = isProductionDomain
    ? process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID
    : process.env.NEXT_PUBLIC_ONESIGNAL_DEV_APP_ID;

  if (!appId) return Promise.resolve(false);

  initPromise = OneSignal.init({
    appId,
    allowLocalhostAsSecureOrigin: true,
    serviceWorkerPath: "OneSignalSDKWorker.js", // change to "sw.js" if your file is public/sw.js
  })
    .then(() => true)
    .catch((error) => {
      console.warn("OneSignal initialization skipped:", error);
      return false;
    });

  return initPromise;
}

export default function OneSignalInit() {
  useEffect(() => {
    let cancelled = false;
    let authSubscription: { unsubscribe: () => void } | null = null;

    const setup = async () => {
      if (!(await initOneSignal()) || cancelled) return;

      const supabase = createClient();

      const syncUser = async () => {
        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (!user) return;

          // Link the Supabase user ID as the OneSignal External ID
          await OneSignal.login(user.id);

          const { data: profile } = await supabase
            .from("profiles")
            .select("role, area, is_admin, is_super_admin")
            .eq("id", user.id)
            .maybeSingle();

          const role =
            profile?.is_super_admin || profile?.is_admin
              ? "admin"
              : profile?.role || "customer";

          // Only two tags, to stay within the free plan's tag limit
          OneSignal.User.removeTag("email");
          OneSignal.User.addTags({
            role,
            area: profile?.area || "Faisalabad",
          });
        } catch (error) {
          console.warn("OneSignal user sync failed:", error);
        }
      };

      await syncUser();
      if (cancelled) return;

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event) => {
        // Deferred: calling Supabase directly inside this callback can hang
        setTimeout(() => {
          if (event === "SIGNED_IN") void syncUser();
          else if (event === "SIGNED_OUT") void OneSignal.logout();
        }, 0);
      });

      authSubscription = subscription;
    };

    void setup();

    return () => {
      cancelled = true;
      authSubscription?.unsubscribe();
    };
  }, []);

  return null;
}