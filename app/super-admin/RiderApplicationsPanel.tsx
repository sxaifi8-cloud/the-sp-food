// app/super-admin/RiderApplicationsPanel.tsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bike,
  Phone,
  Mail,
  MapPin,
  Clock,
  IdCard,
  CheckCircle2,
  XCircle,
  PhoneCall,
  Trash2,
  BellRing,
  X,
  MessageCircle,
  ShieldCheck,
  ShieldAlert,
  UserCheck,
  UserX,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface RiderApplication {
  id: string;
  user_id: string | null;
  full_name: string;
  phone: string;
  email: string;
  cnic: string | null;
  preferred_zone: string;
  vehicle_type: string;
  has_license: boolean;
  shift_preference: string | null;
  notes: string | null;
  status: "pending" | "contacted" | "approved" | "rejected" | string;
  created_at: string;
}

interface AccountInfo {
  id: string;
  role: string | null;
}

interface Props {
  /** Shares the page's global search box */
  searchQuery?: string;
  /** Lets the parent page show a pending badge / KPI */
  onPendingCountChange?: (count: number) => void;
}

type Filter = "pending" | "contacted" | "approved" | "rejected" | "all";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-900 border-amber-300",
  contacted: "bg-sky-100 text-sky-900 border-sky-300",
  approved: "bg-emerald-100 text-emerald-900 border-emerald-300",
  rejected: "bg-rose-100 text-rose-900 border-rose-300",
};

/** 03001234567 -> 923001234567 for wa.me links */
function toWhatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("92")) return digits;
  if (digits.startsWith("0")) return `92${digits.slice(1)}`;
  return digits;
}

export default function RiderApplicationsPanel({
  searchQuery = "",
  onPendingCountChange,
}: Props) {
  const [applications, setApplications] = useState<RiderApplication[]>([]);
  const [accounts, setAccounts] = useState<Record<string, AccountInfo>>({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("pending");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [newAlert, setNewAlert] = useState<string | null>(null);

  const fetchApplications = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("rider_applications")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error(
        "rider_applications fetch failed:",
        error.code,
        error.message,
        error.details,
        error.hint
      );
      setNotice({
        type: "error",
        text: `Could not load rider applications (${
          error.code || "no code"
        }): ${error.message}`,
      });
    } else if (data) {
      setApplications(data as RiderApplication[]);
    }
    setLoading(false);
  }, []);

  // Looks up which applicant emails already have a Supabase Auth / profiles
  // account, and what role that account currently has. This lets the panel
  // show "Account exists" vs "No account yet" before you click Approve, and
  // lets you re-sync rider access later if they sign up after you approved.
  const fetchAccounts = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, role");

    if (error) {
      console.error("profiles lookup failed:", error.message);
      return;
    }
    if (data) {
      const map: Record<string, AccountInfo> = {};
      for (const p of data as { id: string; email: string | null; role: string | null }[]) {
        if (p.email) {
          map[p.email.trim().toLowerCase()] = { id: p.id, role: p.role };
        }
      }
      setAccounts(map);
    }
  }, []);

  // Initial load + realtime updates (new application = instant alert)
  useEffect(() => {
    fetchApplications();
    fetchAccounts();

    const supabase = createClient();
    const channel = supabase
      .channel("rider-applications-feed")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "rider_applications" },
        (payload) => {
          const row = payload.new as RiderApplication;
          setNewAlert(
            `New rider application from ${row.full_name} (${row.preferred_zone})`
          );
          fetchApplications();
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "rider_applications" },
        () => fetchApplications()
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "rider_applications" },
        () => fetchApplications()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        () => fetchAccounts()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchApplications, fetchAccounts]);

  const counts = useMemo(() => {
    const c = { pending: 0, contacted: 0, approved: 0, rejected: 0 };
    for (const a of applications) {
      if (a.status in c) c[a.status as keyof typeof c] += 1;
    }
    return c;
  }, [applications]);

  // Needs attention = still waiting for a decision
  const needsAttention = counts.pending + counts.contacted;

  useEffect(() => {
    onPendingCountChange?.(counts.pending);
  }, [counts.pending, onPendingCountChange]);

  const visible = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return applications.filter((a) => {
      if (filter !== "all" && a.status !== filter) return false;
      if (!q) return true;
      return (
        a.full_name.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        (a.cnic || "").toLowerCase().includes(q) ||
        a.preferred_zone.toLowerCase().includes(q) ||
        a.vehicle_type.toLowerCase().includes(q)
      );
    });
  }, [applications, filter, searchQuery]);

  /**
   * Tries to find a Supabase account matching this applicant's email and,
   * if one exists and isn't already admin/super_admin/owner, sets its role
   * to "rider". Returns a human-readable status string to show in the
   * notice banner. Does NOT touch rider_applications.status — callers do
   * that separately so this can be re-run safely at any time (e.g. the
   * applicant signs up for an account after you already approved them).
   */
  const grantRiderAccess = useCallback(
    async (app: RiderApplication): Promise<string> => {
      const supabase = createClient();
      let targetId: string | null = app.user_id;

      if (!targetId && app.email) {
        const { data: matched } = await supabase
          .from("profiles")
          .select("id")
          .ilike("email", app.email.trim())
          .limit(1)
          .maybeSingle();
        targetId = matched?.id ?? null;
      }

      if (!targetId) {
        return ` No account found for ${app.email} yet. Ask them to sign up at /login with that exact email, then click Grant Portal Access again.`;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", targetId)
        .maybeSingle();

      const protectedRoles = ["admin", "super_admin", "owner"];
      if (profile?.role && protectedRoles.includes(profile.role)) {
        return " (Account already has a higher role, so it was not changed.)";
      }

      const { error: roleErr } = await supabase
        .from("profiles")
        .update({ role: "rider" })
        .eq("id", targetId);

      return roleErr
        ? ` (Could not set rider role: ${roleErr.message})`
        : " Rider portal access granted.";
    },
    []
  );

  const updateStatus = async (
    app: RiderApplication,
    status: "contacted" | "approved" | "rejected"
  ) => {
    setBusyId(app.id);
    setNotice(null);
    const supabase = createClient();

    const { error } = await supabase
      .from("rider_applications")
      .update({ status })
      .eq("id", app.id);

    if (error) {
      setNotice({
        type: "error",
        text: `Could not update ${app.full_name}: ${error.message}`,
      });
      setBusyId(null);
      return;
    }

    let extra = "";
    if (status === "approved") {
      extra = await grantRiderAccess(app);
    }

    setNotice({
      type: "success",
      text: `${app.full_name} marked as ${status}.${extra}`,
    });
    await fetchApplications();
    await fetchAccounts();
    setBusyId(null);
  };

  // Re-runs the role grant for an applicant who was already approved
  // earlier, in case they only created their account afterwards. Doesn't
  // change rider_applications.status (it's already "approved").
  const syncAccess = async (app: RiderApplication) => {
    setBusyId(app.id);
    setNotice(null);
    const extra = await grantRiderAccess(app);
    setNotice({
      type: extra.includes("granted") ? "success" : "error",
      text: `${app.full_name}:${extra}`,
    });
    await fetchAccounts();
    setBusyId(null);
  };

  const deleteApplication = async (app: RiderApplication) => {
    if (
      !window.confirm(
        `Delete the application from ${app.full_name}? This cannot be undone.`
      )
    )
      return;

    setBusyId(app.id);
    setNotice(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("rider_applications")
      .delete()
      .eq("id", app.id);

    if (error) {
      setNotice({ type: "error", text: error.message });
    } else {
      setNotice({ type: "success", text: "Application deleted." });
      await fetchApplications();
    }
    setBusyId(null);
  };

  const tabs: { key: Filter; label: string; count: number }[] = [
    { key: "pending", label: "Pending", count: counts.pending },
    { key: "contacted", label: "Contacted", count: counts.contacted },
    { key: "approved", label: "Approved", count: counts.approved },
    { key: "rejected", label: "Rejected", count: counts.rejected },
    { key: "all", label: "All", count: applications.length },
  ];

  return (
    <section
      id="rider-applications"
      className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs scroll-mt-32 lg:scroll-mt-24"
    >
      <div className="px-5 py-4 border-b border-stone-200 bg-[#F3EFE6]/60 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
            <Bike className="w-4 h-4 text-[#D94E1F]" />
            Rider Applications ({visible.length})
            {needsAttention > 0 && (
              <span className="bg-rose-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full leading-none sa-on-dark">
                {needsAttention} need action
              </span>
            )}
          </h2>
          <p className="text-xs text-zinc-600 mt-0.5">
            Applications from the{" "}
            <code className="text-zinc-900 font-semibold bg-stone-200/70 px-1.5 py-0.5 rounded">
              /careers
            </code>{" "}
            page appear here instantly. Call the applicant, then approve or
            reject.
          </p>
        </div>

        <div className="flex w-full sm:w-auto items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"> {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              aria-pressed={filter === t.key}
              className={`shrink-0 whitespace-nowrap text-xs font-bold px-3.5 py-2 sm:py-1.5 rounded-full border transition-colors cursor-pointer ${
                filter === t.key
                  ? "bg-[#D94E1F] border-[#D94E1F]"
                  : "bg-white hover:bg-stone-100 border-stone-300"
              }`}
            >
              <span
                style={{ color: filter === t.key ? "#ffffff" : "#27272a" }}
              >
                {t.label} ({t.count})
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Live new-application alert */}
      {newAlert && (
        <div
          role="status"
          className="mx-5 mt-4 flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-xs font-bold border bg-orange-50 border-[#D94E1F]/40 text-[#9A3412]"
        >
          <span className="inline-flex items-center gap-2">
            <BellRing className="w-4 h-4 text-[#D94E1F]" />
            {newAlert}
          </span>
          <button
            type="button"
            onClick={() => {
              setNewAlert(null);
              setFilter("pending");
            }}
            className="inline-flex items-center gap-1 text-zinc-700 hover:text-zinc-900 cursor-pointer"
            aria-label="Dismiss alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {notice && (
        <div
          className={`mx-5 mt-4 px-4 py-3 rounded-xl text-xs font-bold border ${
            notice.type === "success"
              ? "bg-emerald-50 border-emerald-300 text-emerald-900"
              : "bg-rose-50 border-rose-300 text-rose-900"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="p-3 sm:p-5">
        {loading ? (
          <div className="h-24 rounded-xl bg-[#F3EFE6] animate-pulse" />
        ) : visible.length === 0 ? (
          <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-6 text-center text-xs font-medium text-zinc-600">
            No {filter === "all" ? "" : filter} rider applications found.
          </div>
        ) : (
          <div className="space-y-3.5">
            {visible.map((app) => {
              const isBusy = busyId === app.id;
              const statusStyle =
                STATUS_STYLE[app.status] ||
                "bg-stone-100 text-stone-800 border-stone-300";
              const accountInfo = accounts[app.email.trim().toLowerCase()];
              const hasRiderAccess = accountInfo?.role === "rider";
              const needsSync =
                app.status === "approved" && !hasRiderAccess;

              return (
                <div
                  key={app.id}
                  className="bg-[#FAF7F2] border border-stone-200 rounded-2xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-extrabold text-base text-zinc-900">
                        {app.full_name}
                      </h3>
                      <span
                        className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${statusStyle}`}
                      >
                        {app.status}
                      </span>

                      {/* Account status badge */}
                      {hasRiderAccess ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border bg-emerald-100 text-emerald-900 border-emerald-300">
                          <UserCheck className="w-3 h-3" />
                          Rider Access Live
                        </span>
                      ) : accountInfo ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border bg-sky-100 text-sky-900 border-sky-300">
                          <UserCheck className="w-3 h-3" />
                          Account Exists ({accountInfo.role || "customer"})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border bg-stone-200 text-stone-700 border-stone-300">
                          <UserX className="w-3 h-3" />
                          No Account Yet
                        </span>
                      )}

                      <span className="text-[11px] text-zinc-500">
                        {new Date(app.created_at).toLocaleString()}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-700">
                      <a
                        href={`tel:${app.phone}`}
                        className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {app.phone}
                      </a>
                      <span className="inline-flex items-center gap-1 break-all"> <Mail className="w-3.5 h-3.5 text-[#D94E1F] shrink-0" /> {app.email}
                      </span>
                      {app.cnic && (
                        <span className="inline-flex items-center gap-1">
                          <IdCard className="w-3.5 h-3.5 text-zinc-500" />
                          {app.cnic}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-700">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#D94E1F]" />
                        {app.preferred_zone}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Bike className="w-3.5 h-3.5 text-sky-700" />
                        {app.vehicle_type}
                      </span>
                      {app.shift_preference && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-zinc-500" />
                          {app.shift_preference}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          app.has_license ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {app.has_license ? (
                          <ShieldCheck className="w-3.5 h-3.5" />
                        ) : (
                          <ShieldAlert className="w-3.5 h-3.5" />
                        )}
                        {app.has_license ? "License confirmed" : "No license"}
                      </span>
                    </div>

                    {app.notes && (
                      <p className="text-xs text-zinc-600 whitespace-pre-line line-clamp-3">
                        {app.notes}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 xl:shrink-0">
                    <a
                      href={`https://wa.me/${toWhatsAppNumber(app.phone)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-emerald-50 border border-stone-300 text-emerald-800 text-xs font-bold px-3 py-2.5 rounded-xl transition-colors"
                      title="Message on WhatsApp"
                    >
                      <MessageCircle className="w-4 h-4" />
                      WhatsApp
                    </a>

                    {app.status === "pending" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateStatus(app, "contacted")}
                        className="inline-flex items-center justify-center gap-1.5 bg-sky-50 hover:bg-sky-100 disabled:opacity-50 border border-sky-300 text-sky-900 text-xs font-bold px-3 py-2.5 rounded-xl transition-colors cursor-pointer"
                      >
                        <PhoneCall className="w-4 h-4" />
                        Mark Contacted
                      </button>
                    )}

                    {app.status !== "approved" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateStatus(app, "approved")}
                        className="inline-flex items-center justify-center col-span-2 sm:col-span-1 gap-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl transition-colors cursor-pointer sa-on-dark"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {isBusy ? "Saving..." : "Approve Rider"}
                      </button>
                    )}

                    {needsSync && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => syncAccess(app)}
                        className="inline-flex items-center justify-center col-span-2 sm:col-span-1 gap-1.5 bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl transition-colors cursor-pointer sa-on-dark"
                        title="Re-check for an account now that they may have signed up"
                      >
                        <UserCheck className="w-4 h-4" />
                        {isBusy ? "Checking..." : "Grant Portal Access"}
                      </button>
                    )}

                    {app.status !== "rejected" && app.status !== "approved" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateStatus(app, "rejected")}
                        className="inline-flex items-center justify-center gap-1 bg-white hover:bg-rose-50 border border-stone-300 hover:border-rose-300 text-rose-700 text-xs font-bold px-3.5 py-2.5 rounded-xl transition-colors cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        Reject
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => deleteApplication(app)}
                      className="inline-flex items-center justify-center bg-white hover:bg-rose-50 border border-stone-300 hover:border-rose-300 text-zinc-600 hover:text-rose-700 p-2.5 rounded-xl transition-colors cursor-pointer"
                      title="Delete Application"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}