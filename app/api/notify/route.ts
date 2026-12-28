// app/api/notify/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type Role = "customer" | "rider" | "owner" | "admin";

interface NotifyPayload {
  userId?: string;
  role?: Role;
  area?: string;
  title: string;
  message: string;
  url?: string;
}

const BASE_URL = "https://www.thespfood.pk";

// Only links to our own site are allowed
function normalizeDestinationUrl(rawUrl?: string): string {
  const fallback = `${BASE_URL}/orders`;
  if (!rawUrl?.trim()) return fallback;

  try {
    const url = new URL(rawUrl.trim(), BASE_URL);
    return url.origin === BASE_URL ? url.toString() : fallback;
  } catch {
    return fallback;
  }
}

export async function POST(req: Request) {
  try {
    const appId = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;
    const restApiKey = process.env.ONESIGNAL_REST_API_KEY;

    if (!appId || !restApiKey) {
      return NextResponse.json(
        { error: "Missing OneSignal environment variables" },
        { status: 500 }
      );
    }

    // Only signed-in users may send notifications
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_admin, is_super_admin")
      .eq("id", user.id)
      .maybeSingle();

    const { userId, role, area, title, message, url } =
      (await req.json()) as NotifyPayload;

    if (!title || !message) {
      return NextResponse.json(
        { error: "Title and message are required" },
        { status: 400 }
      );
    }

    if (!userId && !role) {
      return NextResponse.json(
        { error: "Provide either userId or role to target notifications" },
        { status: 400 }
      );
    }

    // Owners/admins: anyone. Riders: one user, or owners/admins. Customers: owners/admins.
    const isStaff = Boolean(
      profile?.is_admin ||
        profile?.is_super_admin ||
        profile?.role === "owner" ||
        profile?.role === "admin"
    );
    const targetsStaff = !userId && (role === "owner" || role === "admin");
    const allowed =
      isStaff || targetsStaff || (profile?.role === "rider" && Boolean(userId));

    if (!allowed) {
      return NextResponse.json({ error: "Not allowed" }, { status: 403 });
    }

    const destinationUrl = normalizeDestinationUrl(url);

    const payload: Record<string, unknown> = {
      app_id: appId,
      target_channel: "push",
      headings: { en: title },
      contents: { en: message },
      web_url: destinationUrl, // do not also send "url"
      chrome_web_icon: `${BASE_URL}/logo.png?v=3`,
      data: { url: destinationUrl },
    };

    if (userId) {
      payload.include_aliases = { external_id: [userId] };
    } else {
      const filters: Record<string, string>[] = [
        { field: "tag", key: "role", relation: "=", value: role! },
      ];
      if (area) {
        filters.push(
          { operator: "AND" },
          { field: "tag", key: "area", relation: "=", value: area }
        );
      }
      payload.filters = filters;
    }

    const response = await fetch("https://api.onesignal.com/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Key ${restApiKey}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("OneSignal API route error:", error);
    return NextResponse.json(
      { error: "Failed to send push notification" },
      { status: 500 }
    );
  }
}