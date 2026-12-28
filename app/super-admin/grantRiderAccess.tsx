import { createClient } from "@/lib/supabase/client";

/** Asks the server to give an approved applicant rider access */
export async function grantRiderAccess(app: { id: string }): Promise<string> {
  const { data: { session } } = await createClient().auth.getSession();
  try {
    const res = await fetch("/api/admin/invite-rider", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session?.access_token ?? ""}`,
      },
      body: JSON.stringify({ applicationId: app.id }),
    });
    const body = await res.json();
    return res.ok ? ` ${body.message}` : ` (Access not set: ${body.error})`;
  } catch {
    return " (Access not set: the server could not be reached.)";
  }
}