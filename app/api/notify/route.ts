// app/api/notify/route.ts
import { NextResponse } from "next/server";

interface NotifyPayload {
  userId?: string;
  role?: "customer" | "rider" | "owner" | "admin";
  area?: string;
  title: string;
  message: string;
  url?: string;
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

    const body = (await req.json()) as NotifyPayload;
    const { userId, role, area, title, message, url } = body;

    if (!title || !message) {
      return NextResponse.json(
        { error: "Title and message are required" },
        { status: 400 }
      );
    }

    // Build OneSignal v16 notification payload
    const notificationPayload: Record<string, unknown> = {
      app_id: appId,
      target_channel: "push",
      headings: { en: title },
      contents: { en: message },
      url: url || "https://www.thespfood.pk/orders",
    };

    if (userId) {
      // Send to a specific logged-in user (linked via OneSignal.login(user.id))
      notificationPayload.include_aliases = {
        external_id: [userId],
      };
    } else if (role) {
      // Filter subscribers by role tag (and optional Faisalabad zone tag)
      const filters: Record<string, string>[] = [
        { field: "tag", key: "role", relation: "=", value: role },
      ];

      if (area) {
        filters.push(
          { operator: "AND" },
          { field: "tag", key: "area", relation: "=", value: area }
        );
      }

      notificationPayload.filters = filters;
    } else {
      return NextResponse.json(
        { error: "Provide either userId or role to target notifications" },
        { status: 400 }
      );
    }

    const response = await fetch("https://api.onesignal.com/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Key ${restApiKey}`,
      },
      body: JSON.stringify(notificationPayload),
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