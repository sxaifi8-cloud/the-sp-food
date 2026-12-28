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

  const { data: me } = await admin.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!me || !(["admin", "super_admin"].includes(me.role) || me.is_admin || me.is_super_admin))
    return fail("Admins only.", 403);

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

  let id: string | undefined = existing?.id;
  if (!id) {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email);
    if (error) return fail(error.message);
    id = data.user.id;
  }

  const { error } = await admin.from("profiles").upsert({
    id, email, role: "rider",
    ...(existing ? {} : { full_name: app.full_name, phone: app.phone }),
  });
  if (error) return fail(error.message, 500);

  return Response.json({
    message: existing
      ? "Rider access granted. They sign in with their current password."
      : "Rider access granted. An email was sent so they can set a password.",
  });
}