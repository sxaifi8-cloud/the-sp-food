// app/api/notify/new-order/route.ts
import { createClient } from "@supabase/supabase-js";

const SITE = "https://www.thespfood.pk";

// Alerts only the owner of the restaurant that received this order.
// The browser sends just the order ID; the message is written here.
export async function POST(req: Request) {
  const appId = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;
  const apiKey = process.env.ONESIGNAL_REST_API_KEY;
  if (!appId || !apiKey)
    return Response.json({ error: "OneSignal is not configured" }, { status: 500 });

  const { orderId } = await req.json().catch(() => ({}));
  if (typeof orderId !== "string")
    return Response.json({ error: "orderId is required" }, { status: 400 });

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } }
  );

  const { data: order, error } = await admin.from("orders")
    .select("restaurant_id, status, total_amount, created_at")
    .eq("id", orderId).maybeSingle();
  if (error) return Response.json({ error: error.message }, { status: 500 });

  // Only brand-new orders, so old ones cannot be used to send alerts
  if (!order || order.status !== "pending" || Date.now() - Date.parse(order.created_at) > 5 * 60_000)
    return Response.json({ error: "Not a new order" }, { status: 400 });

  const { data: restaurant, error: restError } = await admin.from("restaurants")
    .select("owner_id").eq("id", order.restaurant_id).maybeSingle();
  if (restError) return Response.json({ error: restError.message }, { status: 500 });
  if (!restaurant?.owner_id)
    return Response.json({ error: "Restaurant has no owner account" }, { status: 404 });

  const res = await fetch("https://api.onesignal.com/notifications", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Key ${apiKey}` },
    body: JSON.stringify({
      app_id: appId,
      target_channel: "push",
      include_aliases: { external_id: [restaurant.owner_id] },
      idempotency_key: orderId, // the same order is only announced once
      headings: { en: "New order received" },
      contents: { en: `Order #${orderId.slice(0, 8)}, Rs. ${order.total_amount}. Open your kitchen screen.` },
      web_url: `${SITE}/owner`,
    }),
  });

  return Response.json(await res.json(), { status: res.status });
}