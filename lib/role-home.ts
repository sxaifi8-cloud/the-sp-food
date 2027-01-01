// lib/role-home.ts
import { createClient } from "@/lib/supabase/client";

// One place that decides where each user goes after signing in
export async function getHomePath(userId: string) {
  const { data: p } = await createClient()
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (p?.is_super_admin || p?.is_admin || p?.role === "admin" || p?.role === "super_admin")
    return "/super-admin";
  if (p?.role === "owner") return "/owner";
  if (p?.role === "rider") return "/rider";
  return "/";
}