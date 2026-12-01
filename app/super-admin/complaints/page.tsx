// app/super-admin/complaints/page.tsx
"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldAlert,
  MessageSquareWarning,
  Search,
  X,
  Phone,
  MapPin,
  Receipt,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  ArrowLeft,
  Trash2,
  Save,
  Image as ImageIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface ComplaintRecord {
  id: string;
  ticket_number: string;
  user_id: string | null;
  order_id: string | null;
  restaurant_name: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  area: string;
  category: string;
  description: string;
  photo_url: string | null;
  status: "open" | "investigating" | "resolved" | "closed";
  admin_notes: string | null;
  created_at: string;
}

const SUPER_ADMIN_EMAIL = "sxaifi12@gmail.com";

const STATUS_STYLE: Record<ComplaintRecord["status"], string> = {
  open: "bg-red-500/20 text-red-200 border-red-400/40",
  investigating: "bg-[#FFD43B]/20 text-[#FFD43B] border-[#FFD43B]/40",
  resolved: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
  closed: "bg-slate-500/20 text-slate-300 border-slate-400/30",
};

export default function SuperAdminComplaintsPage() {
  const router = useRouter();
  const [authState, setAuthState] = useState<
    "checking" | "authorized" | "unauthorized"
  >("checking");
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedTicket, setSelectedTicket] = useState<ComplaintRecord | null>(
    null
  );
  const [editStatus, setEditStatus] =
    useState<ComplaintRecord["status"]>("open");
  const [editNotes, setEditNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const fetchComplaints = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("complaints")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      const list = data as ComplaintRecord[];
      setComplaints(list);
      setSelectedTicket((prev) =>
        prev ? list.find((item) => item.id === prev.id) || null : null
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    const verifySuperAdmin = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!user) {
        setAuthState("unauthorized");
        router.replace("/login?redirect=/super-admin/complaints");
        return;
      }

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("role, email")
        .eq("id", user.id)
        .maybeSingle();

      if (!active) return;

      const isAllowed =
        !error &&
        profile?.role === "admin" &&
        (user.email?.toLowerCase() === SUPER_ADMIN_EMAIL ||
          profile?.email?.toLowerCase() === SUPER_ADMIN_EMAIL);

      if (isAllowed) {
        setAuthState("authorized");
      } else {
        setAuthState("unauthorized");
        router.replace("/");
      }
    };

    verifySuperAdmin();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (authState !== "authorized") return;

    fetchComplaints();
    const supabase = createClient();
    const channel = supabase
      .channel("super-admin-complaints")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "complaints" },
        () => fetchComplaints()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [authState, fetchComplaints]);

  const openTicketModal = (ticket: ComplaintRecord) => {
    setSelectedTicket(ticket);
    setEditStatus(ticket.status);
    setEditNotes(ticket.admin_notes || "");
    setNotice("");
  };

  const handleSaveTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    setSaving(true);
    setNotice("");

    const supabase = createClient();
    const { error } = await supabase
      .from("complaints")
      .update({
        status: editStatus,
        admin_notes: editNotes.trim() || null,
      })
      .eq("id", selectedTicket.id);

    if (error) {
      setNotice(`Error: ${error.message}`);
    } else {
      setNotice("Ticket updated!");
      await fetchComplaints();
    }
    setSaving(false);
  };

  const handleDeleteTicket = async (id: string) => {
    const supabase = createClient();
    await supabase.from("complaints").delete().eq("id", id);
    if (selectedTicket?.id === id) setSelectedTicket(null);
    await fetchComplaints();
  };

  const filteredTickets = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return complaints.filter((c) => {
      const matchesStatus =
        statusFilter === "all" || c.status === statusFilter;
      const matchesQuery =
        !q ||
        c.ticket_number.toLowerCase().includes(q) ||
        c.customer_name.toLowerCase().includes(q) ||
        c.customer_phone.toLowerCase().includes(q) ||
        c.area.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.order_id && c.order_id.toLowerCase().includes(q)) ||
        (c.restaurant_name && c.restaurant_name.toLowerCase().includes(q));
      return matchesStatus && matchesQuery;
    });
  }, [complaints, searchQuery, statusFilter]);

  const counts = useMemo(
    () => ({
      open: complaints.filter((c) => c.status === "open").length,
      investigating: complaints.filter((c) => c.status === "investigating")
        .length,
      resolved: complaints.filter((c) => c.status === "resolved").length,
    }),
    [complaints]
  );

  if (authState === "checking") {
    return (
      <div className="min-h-screen bg-[#1C2029] flex items-center justify-center text-slate-100 text-sm">
        Verifying Super Admin access...
      </div>
    );
  }

  if (authState === "unauthorized") {
    return (
      <div className="min-h-screen bg-[#1C2029] text-white flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-[#242934] border border-white/15 rounded-2xl p-8 text-center space-y-4">
          <ShieldAlert className="w-12 h-12 text-[#FF8A50] mx-auto" />
          <h1 className="text-xl font-extrabold text-[#FFD43B]">
            Super Admin Access Only
          </h1>
          <Link
            href="/login?redirect=/super-admin/complaints"
            className="inline-block bg-[#FF6B2B] text-white text-sm font-bold px-5 py-2.5 rounded-full"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#1C2029] text-white tracking-[0.015em] antialiased">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#242934]/95 backdrop-blur-md border-b border-white/15 shadow-md">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/super-admin"
              className="inline-flex items-center gap-1.5 bg-[#2E3442] hover:bg-white/15 border border-white/20 text-xs font-bold text-white px-3 py-2 rounded-full transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#FFD43B]" />
              Control Tower
            </Link>
            <div>
              <h1 className="font-bold text-base sm:text-lg text-[#FFD43B] flex items-center gap-2">
                <MessageSquareWarning className="w-4 h-4 text-[#FF8A50]" />
                Customer Complaints Desk
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/complaints"
              target="_blank"
              className="hidden sm:inline-flex items-center gap-1.5 bg-[#2E3442] hover:bg-white/15 border border-white/20 text-xs font-bold text-white px-3.5 py-2 rounded-full transition-colors"
            >
              Public Form <ExternalLink className="w-3.5 h-3.5 text-[#FFD43B]" />
            </Link>
            <button
              type="button"
              onClick={fetchComplaints}
              className="inline-flex items-center gap-1.5 bg-[#2E3442] hover:bg-white/15 border border-white/20 text-xs font-bold text-white px-3.5 py-2 rounded-full transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#FFD43B]" />
              Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 w-full space-y-6 flex-1">
        {/* KPI Strip */}
        <section className="grid grid-cols-3 gap-4">
          <div className="bg-[#242934] border border-red-400/40 rounded-2xl p-4">
            <p className="text-xs font-bold text-red-300">Open Tickets</p>
            <p className="text-2xl font-extrabold text-red-200 mt-1">
              {counts.open}
            </p>
          </div>
          <div className="bg-[#242934] border border-[#FFD43B]/40 rounded-2xl p-4">
            <p className="text-xs font-bold text-[#FFD43B]">Investigating</p>
            <p className="text-2xl font-extrabold text-[#FFD43B] mt-1">
              {counts.investigating}
            </p>
          </div>
          <div className="bg-[#242934] border border-emerald-400/40 rounded-2xl p-4">
            <p className="text-xs font-bold text-emerald-300">Resolved</p>
            <p className="text-2xl font-extrabold text-emerald-200 mt-1">
              {counts.resolved}
            </p>
          </div>
        </section>

        {/* Search & Filter */}
        <section className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#FFD43B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ticket #CMP-..., customer name, phone, order ID, restaurant, or zone..."
              className="w-full bg-[#242934] border border-white/20 focus:border-[#FFD43B] rounded-2xl pl-11 pr-10 py-3 text-sm text-white placeholder:text-slate-300 outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#242934] border border-white/20 rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold text-white outline-none focus:border-[#FFD43B] cursor-pointer"
          >
            <option value="all">All Tickets ({complaints.length})</option>
            <option value="open">Open Only</option>
            <option value="investigating">Investigating</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </section>

        {/* Tickets List */}
        <section className="bg-[#242934] border border-white/15 rounded-2xl overflow-hidden shadow-xl">
          {loading ? (
            <div className="p-6">
              <div className="h-40 rounded-xl bg-[#2E3442] animate-pulse" />
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-200">
              No complaint tickets match your current filter.
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {filteredTickets.map((ticket) => (
                <div
                  key={ticket.id}
                  onClick={() => openTicketModal(ticket)}
                  className="p-5 hover:bg-white/[0.04] transition-colors cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#FFD43B]">
                        {ticket.ticket_number}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                          STATUS_STYLE[ticket.status]
                        }`}
                      >
                        {ticket.status}
                      </span>
                      <span className="text-xs font-bold text-white">
                        {ticket.category}
                      </span>
                      {ticket.photo_url && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-sky-500/20 text-sky-200 border border-sky-400/40 px-2 py-0.5 rounded-full">
                          <ImageIcon className="w-3 h-3" /> Photo
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-200 line-clamp-2">
                      {ticket.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300 pt-0.5">
                      <span>
                        Customer:{" "}
                        <strong className="text-white">
                          {ticket.customer_name}
                        </strong>{" "}
                        ({ticket.customer_phone})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#FF8A50]" />
                        {ticket.area}
                      </span>
                      {ticket.order_id && (
                        <span className="inline-flex items-center gap-1 text-[#FFD43B]">
                          <Receipt className="w-3 h-3" />
                          Order #{ticket.order_id}
                        </span>
                      )}
                      {ticket.restaurant_name && (
                        <span>Kitchen: {ticket.restaurant_name}</span>
                      )}
                      <span>
                        {new Date(ticket.created_at).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <a
                      href={`tel:${ticket.customer_phone}`}
                      className="inline-flex items-center gap-1.5 bg-[#2E3442] hover:bg-white/15 border border-white/20 text-xs font-bold text-white px-3 py-2 rounded-xl"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#FF8A50]" />
                      Call
                    </a>
                    <button
                      type="button"
                      onClick={() => openTicketModal(ticket)}
                      className="bg-[#FF6B2B] hover:bg-[#ff5714] text-white text-xs font-extrabold px-4 py-2 rounded-xl cursor-pointer"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTicket(ticket.id)}
                      className="bg-[#2E3442] hover:bg-red-500/20 border border-white/20 text-slate-200 hover:text-red-300 p-2 rounded-xl cursor-pointer"
                      title="Delete Ticket"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Ticket Resolution Modal */}
      {selectedTicket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setSelectedTicket(null)}
        >
          <div
            className="w-full max-w-lg bg-[#242934] border border-white/20 rounded-2xl p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
              <div>
                <span className="font-mono text-xs font-extrabold text-[#FFD43B]">
                  {selectedTicket.ticket_number}
                </span>
                <h2 className="text-lg font-bold text-white mt-0.5">
                  {selectedTicket.category}
                </h2>
                <p className="text-xs text-slate-200">
                  {selectedTicket.customer_name} •{" "}
                  {selectedTicket.customer_phone} • {selectedTicket.area}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="p-2 rounded-full bg-[#2E3442] border border-white/20 text-slate-200 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#1C2029] border border-white/15 rounded-xl p-4 space-y-2 text-xs">
              <p className="text-slate-100 leading-relaxed">
                {selectedTicket.description}
              </p>
              {selectedTicket.photo_url && (
                <a
                  href={selectedTicket.photo_url}
                  target="_blank"
                  rel="noreferrer"
                  className="block pt-2"
                >
                  <img
                    src={selectedTicket.photo_url}
                    alt="Evidence"
                    className="max-h-48 rounded-xl border border-white/20 object-cover"
                  />
                </a>
              )}
            </div>

            <form onSubmit={handleSaveTicket} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-white mb-1.5">
                  Ticket Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) =>
                    setEditStatus(e.target.value as ComplaintRecord["status"])
                  }
                  className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white outline-none focus:border-[#FFD43B]"
                >
                  <option value="open">Open</option>
                  <option value="investigating">Investigating</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-white mb-1.5">
                  Admin Resolution Notes
                </label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="e.g. Called customer, granted +50 apology points & warned kitchen..."
                  className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-slate-300 outline-none focus:border-[#FFD43B]"
                />
              </div>

              {notice && (
                <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  {notice}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <a
                  href={`https://wa.me/${selectedTicket.customer_phone.replace(
                    /^0/,
                    "92"
                  )}?text=${encodeURIComponent(
                    `Assalam-o-Alaikum ${selectedTicket.customer_name}, regarding your The SP Food complaint ticket ${selectedTicket.ticket_number}: `
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl"
                >
                  Reply on WhatsApp
                </a>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 bg-[#FF6B2B] hover:bg-[#ff5714] disabled:opacity-50 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {saving ? "Saving..." : "Save Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}