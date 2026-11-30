// components/OneSignalInit.tsx
"use client";

import { useEffect } from "react";
import OneSignal from "react-onesignal";
import { createClient } from "@/lib/supabase/client";

let isOneSignalInitialized = false;

export default function OneSignalInit() {
  useEffect(() => {
    const appId = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;
    if (!appId || isOneSignalInitialized) return;
    isOneSignalInitialized = true;

    const setupOneSignal = async () => {
      try {
        await OneSignal.init({
          appId,
          allowLocalhostAsSecureOrigin: true,
          notifyButton: {
            enable: true,
          },
        });

        const supabase = createClient();

        const syncUserWithOneSignal = async () => {
          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (!user) return;

          // Link Supabase user ID as OneSignal External ID
          await OneSignal.login(user.id);

          // Fetch role and Faisalabad delivery zone from profiles
          const { data: profile } = await supabase
            .from("profiles")
            .select("role, area, is_admin, is_super_admin")
            .eq("id", user.id)
            .maybeSingle();

          const resolvedRole =
            profile?.is_super_admin || profile?.is_admin
              ? "admin"
              : profile?.role || "customer";

          OneSignal.User.addTags({
            role: resolvedRole,
            area: profile?.area || "Faisalabad",
            email: (user.email || "").toLowerCase(),
          });
        };

        await syncUserWithOneSignal();

        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange(async (event, session) => {
          if (event === "SIGNED_IN" && session?.user) {
            await syncUserWithOneSignal();
          } else if (event === "SIGNED_OUT") {
            await OneSignal.logout();
          }
        });

        return () => {
          subscription.unsubscribe();
        };
      } catch (error) {
        console.error("OneSignal initialization error:", error);
      }
    };

    setupOneSignal();
  }, []);

  return null;
}