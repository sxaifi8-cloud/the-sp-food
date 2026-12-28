import { createClient } from "@supabase/supabase-js";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: Request) {
  // Server only: never expose the secret key to the browser
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return fail("Please sign in.", 401);
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return fail("Please sign in.", 401);

  const { data: me, error: meErr } = await admin.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!me || !(["admin", "super_admin"].includes(me.role) || me.is_admin || me.is_super_admin))
    return fail(
      `Admins only. Signed in as ${user.email}, role: ${me?.role ?? "no profile"}. ${meErr?.message ?? ""}`,
      403
    );

  const { applicationId } = await req.json();
  const { data: app } = await admin.from("rider_applications")
    .select("*").eq("id", applicationId).maybeSingle();
  if (!app || app.status !== "approved") return fail("Approve the application first.");

  const email = app.email.trim().toLowerCase();
  const { data: existing, error: findErr } = await admin.from("profiles")
    .select("id, role").eq("email", email).maybeSingle();
  if (findErr) return fail(findErr.message, 500);

  if (["admin", "super_admin", "owner"].includes(existing?.role))
    return fail("This account has another staff role, so it was not changed.");

  const site = process.env.SITE_URL?.replace(/\/$/, "");
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RIDER_FROM_EMAIL;
  if (!site || !key || !from)
    return fail("Set SITE_URL, RESEND_API_KEY and RIDER_FROM_EMAIL on the server.", 500);

  // Creates the link without Supabase sending any email.
  // New applicants get an invite; existing accounts get a password link.
  const type = existing ? "recovery" : "invite";
  const { data, error: linkErr } = await admin.auth.admin.generateLink({ type, email });
  if (linkErr) return fail(linkErr.message);

  const { error } = await admin.from("profiles").upsert({
    id: data.user.id, email, role: "rider",
    ...(existing ? {} : { full_name: app.full_name, phone: app.phone }),
  });
  if (error) return fail(error.message, 500);

  const link = `${site}/set-password?token_hash=${data.properties.hashed_token}&type=${type}`;
  const name = String(app.full_name).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  const sent = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: email,
      subject: "Your SP Food rider application is approved",
      html: `<p>Assalam o Alaikum ${name},</p>
        <p>Your rider application is approved.</p>
        <p><a href="${link}">Set your password</a></p>
        <p>Then sign in at <a href="${site}/rider">${site}/rider</a> with this email address.</p>
        <p>If the link has expired, use <a href="${site}/forgot-password">Forgot password</a>.</p>`,
    }),
  });
  if (!sent.ok)
    return fail(`Role set, but the email failed (Resend ${sent.status}). Use Forgot password.`, 502);

  return Response.json({ message: `Rider access granted. Email sent to ${email}.` });
}