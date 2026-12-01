// app/complaints/page.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Headphones,
  MessageSquareWarning,
  Phone,
  Receipt,
  Send,
  ShieldCheck,
  Upload,
  HelpCircle,
  ChevronDown,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { FAISALABAD_AREAS } from "@/data/areas";

interface RecentOrder {
  id: string;
  total_amount: number;
  created_at: string;
  restaurants: { name: string } | null;
}

interface SubmittedTicket {
  ticket_number: string;
  category: string;
  customer_name: string;
  customer_phone: string;
  order_id: string | null;
}

const COMPLAINT_CATEGORIES = [
  "Late Delivery (> 40 mins)",
  "Missing or Wrong Item",
  "Cold Food / Packaging Spill",
  "Rider Behavior / Delivery Issue",
  "Overcharged / Payment Issue",
  "App or Promo Code Issue",
  "Other Feedback",
];

const FAQS = [
  {
    q: "How fast does The SP Food resolve order complaints?",
    a: "Active delivery issues are reviewed within 10–15 minutes during operating hours (12:00 PM – 2:00 AM daily). Quality or missing-item claims are resolved within 2 hours.",
  },
  {
    q: "Can I get SP Spin Rewards points or a voucher for delayed orders?",
    a: "Yes. Verified delays over 25 minutes or missing items qualify for instant SP Rewards apology points or a discount voucher on your next Faisalabad order.",
  },
  {
    q: "What should I include when reporting a missing or damaged item?",
    a: "Include your Order ID (from your Orders page or SMS/email receipt) and attach a clear photo of the packaging or bill so our team can verify with the kitchen immediately.",
  },
];

export default function ComplaintsPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);

  // Form state
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [area, setArea] = useState("D Ground");
  const [orderId, setOrderId] = useState("");
  const [restaurantName, setRestaurantName] = useState("");
  const [category, setCategory] = useState(COMPLAINT_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");

  // UI state
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submittedTicket, setSubmittedTicket] =
    useState<SubmittedTicket | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const loadUserContext = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;
      setUserId(user.id);
      if (user.email) setCustomerEmail(user.email);

      const [{ data: profile }, { data: orders }] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name, phone, area")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("orders")
          .select("id, total_amount, created_at, restaurants ( name )")
          .eq("customer_id", user.id)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

      if (profile?.full_name) setCustomerName(profile.full_name);
      if (profile?.phone) setCustomerPhone(profile.phone);
      if (profile?.area) setArea(profile.area);

      if (orders && orders.length > 0) {
        const typedOrders = orders as unknown as RecentOrder[];
        setRecentOrders(typedOrders);
        setOrderId(typedOrders[0].id.slice(0, 8));
        if (typedOrders[0].restaurants?.name) {
          setRestaurantName(typedOrders[0].restaurants.name);
        }
      }
    };

    loadUserContext();
  }, []);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingPhoto(true);
    setErrorMsg("");

    try {
      const supabase = createClient();
      const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, "-");
      const filePath = `complaints/${Date.now()}-${cleanName}`;

      const { error: uploadErr } = await supabase.storage
        .from("food-images")
        .upload(filePath, file, { contentType: file.type });

      if (uploadErr) {
        setErrorMsg(`Photo upload failed: ${uploadErr.message}`);
        return;
      }

      const { data } = supabase.storage
        .from("food-images")
        .getPublicUrl(filePath);
      setPhotoUrl(data.publicUrl);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");

    const ticketNumber = `CMP-${Math.floor(100000 + Math.random() * 900000)}`;
    const supabase = createClient();

    const { error } = await supabase.from("complaints").insert({
      ticket_number: ticketNumber,
      user_id: userId,
      order_id: orderId.trim() || null,
      restaurant_name: restaurantName.trim() || null,
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim(),
      customer_email: customerEmail.trim() || null,
      area,
      category,
      description: description.trim(),
      photo_url: photoUrl || null,
      status: "open",
    });

    if (error) {
      setErrorMsg(`Could not submit complaint: ${error.message}`);
      setSubmitting(false);
      return;
    }

    setSubmittedTicket({
      ticket_number: ticketNumber,
      category,
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim(),
      order_id: orderId.trim() || null,
    });
    setSubmitting(false);
  };

  const whatsappText = submittedTicket
    ? encodeURIComponent(
        `Assalam-o-Alaikum The SP Food Support,\nTicket ID: ${submittedTicket.ticket_number}\nName: ${submittedTicket.customer_name}\nPhone: ${submittedTicket.customer_phone}\nOrder ID: ${submittedTicket.order_id || "N/A"}\nIssue: ${submittedTicket.category}`
      )
    : encodeURIComponent(
        "Assalam-o-Alaikum The SP Food Support, I need help with my order."
      );

  return (
    <div className="min-h-screen flex flex-col bg-[#1C2029] text-white tracking-[0.015em] antialiased">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#242934]/95 backdrop-blur-md border-b border-white/15 shadow-md">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/logo.png?v=3"
              alt="The SP Food"
              className="w-11 h-11 rounded-full object-cover border-2 border-[#FFD43B]"
            />
            <div className="leading-tight">
              <span className="font-bold text-base sm:text-lg text-[#FFD43B] block">
                The SP Food
              </span>
              <span className="text-[10px] uppercase tracking-widest text-slate-200 block">
                Signature Plates
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href="/orders"
              className="bg-[#2E3442] hover:bg-white/15 border border-white/20 text-xs font-bold text-white px-3.5 py-2 rounded-full transition-colors"
            >
              My Orders
            </Link>
            <Link
              href="/"
              className="bg-[#FF6B2B] hover:bg-[#ff5714] text-xs font-bold text-white px-4 py-2 rounded-full transition-colors"
            >
              Back to Menu
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 w-full flex-1 space-y-8">
        {/* Hero Banner */}
        <section className="bg-[#242934] border border-white/15 rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xl">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 bg-[#FFD43B]/15 border border-[#FFD43B]/40 text-[#FFD43B] text-xs font-bold px-3 py-1 rounded-full">
              <Headphones className="w-3.5 h-3.5" />
              Faisalabad Customer Care &amp; Resolution Desk
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Help Center &amp; Order Complaints
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              Had a delay, missing item, or packaging issue in D Ground,
              Kohinoor, People&apos;s Colony, Satiana Road, or Madina Town? Log
              a support ticket below for fast resolution.
            </p>
          </div>

          <div className="bg-[#2E3442] border border-white/15 rounded-2xl p-4 space-y-2 shrink-0 text-xs">
            <p className="font-bold text-[#FFD43B] flex items-center gap-1.5">
              <Clock className="w-4 h-4" /> Live Support Hours
            </p>
            <p className="text-white font-semibold">Daily: 12:00 PM – 2:00 AM</p>
            <a
              href="tel:+923328600449"
              className="inline-flex items-center gap-1.5 text-[#FF8A50] font-bold hover:underline pt-1"
            >
              <Phone className="w-3.5 h-3.5" /> +92 332 860 0449
            </a>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Columns: Complaint Submission Form */}
          <section className="lg:col-span-2 bg-[#242934] border border-white/15 rounded-3xl p-6 sm:p-8 shadow-xl">
            {submittedTicket ? (
              <div className="py-8 text-center space-y-5">
                <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-9 h-9 text-emerald-300" />
                </div>
                <div className="space-y-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#FFD43B]">
                    Complaint Logged Successfully
                  </span>
                  <h2 className="text-2xl font-extrabold text-white">
                    Ticket #{submittedTicket.ticket_number}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-200 max-w-md mx-auto">
                    Our Faisalabad operations team has received your report for{" "}
                    <strong className="text-white">
                      {submittedTicket.category}
                    </strong>{" "}
                    and will contact you on{" "}
                    <strong className="text-white">
                      {submittedTicket.customer_phone}
                    </strong>{" "}
                    shortly.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <a
                    href={`https://wa.me/923328600449?text=${whatsappText}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-extrabold px-5 py-3 rounded-xl transition-colors"
                  >
                    Fast-Track on WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedTicket(null);
                      setDescription("");
                      setPhotoUrl("");
                    }}
                    className="bg-[#2E3442] hover:bg-white/15 border border-white/20 text-white text-xs sm:text-sm font-bold px-5 py-3 rounded-xl transition-colors cursor-pointer"
                  >
                    Submit Another Issue
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="border-b border-white/15 pb-4">
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <MessageSquareWarning className="w-5 h-5 text-[#FF8A50]" />
                    Submit a Complaint Ticket
                  </h2>
                  <p className="text-xs text-slate-200 mt-0.5">
                    Fill in your order details below so our support desk can
                    investigate immediately.
                  </p>
                </div>

                {recentOrders.length > 0 && (
                  <div className="bg-[#2E3442] border border-[#FFD43B]/30 rounded-2xl p-3.5 space-y-2">
                    <label className="text-xs font-bold text-[#FFD43B] flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5" /> Quick-Select From Your
                      Recent Orders:
                    </label>
                    <select
                      value={orderId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setOrderId(val);
                        const found = recentOrders.find(
                          (o) => o.id.slice(0, 8) === val
                        );
                        if (found?.restaurants?.name) {
                          setRestaurantName(found.restaurants.name);
                        }
                      }}
                      className="w-full bg-[#1C2029] border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-[#FFD43B]"
                    >
                      {recentOrders.map((o) => (
                        <option key={o.id} value={o.id.slice(0, 8)}>
                          #{o.id.slice(0, 8)} —{" "}
                          {o.restaurants?.name || "Restaurant"} (Rs.{" "}
                          {o.total_amount})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-white mb-1.5">
                      Your Name *
                    </label>
                    <input
                      required
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Muhammad Ali"
                      className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-300 outline-none focus:border-[#FFD43B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white mb-1.5">
                      Mobile / WhatsApp Number *
                    </label>
                    <input
                      required
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0300-1234567"
                      className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-300 outline-none focus:border-[#FFD43B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-white mb-1.5">
                      Order ID (Optional)
                    </label>
                    <input
                      type="text"
                      value={orderId}
                      onChange={(e) => setOrderId(e.target.value)}
                      placeholder="e.g. #8A4F12"
                      className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-300 outline-none focus:border-[#FFD43B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white mb-1.5">
                      Restaurant Name
                    </label>
                    <input
                      type="text"
                      value={restaurantName}
                      onChange={(e) => setRestaurantName(e.target.value)}
                      placeholder="e.g. Flame & Bun"
                      className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-300 outline-none focus:border-[#FFD43B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white mb-1.5">
                      Faisalabad Zone *
                    </label>
                    <select
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FFD43B]"
                    >
                      {FAISALABAD_AREAS.map((z) => (
                        <option key={z} value={z} className="bg-[#242934]">
                          {z}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-white mb-1.5">
                    Issue Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-[#FFD43B]"
                  >
                    {COMPLAINT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat} className="bg-[#242934]">
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-white mb-1.5">
                    Describe What Happened *
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Please share details about the missing item, delay, or issue so we can fix it quickly..."
                    className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-300 outline-none focus:border-[#FFD43B]"
                  />
                </div>

                {/* Optional Photo Proof */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-white">
                    Attach Photo Proof (Optional — Receipt, Spill, or Missing
                    Item)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="cursor-pointer inline-flex items-center gap-2 bg-[#2E3442] hover:bg-white/15 border border-[#FFD43B]/40 text-xs font-bold text-[#FFD43B] px-4 py-2.5 rounded-xl transition-colors">
                      <Upload className="w-4 h-4" />
                      {uploadingPhoto ? "Uploading Photo..." : "Upload Photo"}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingPhoto}
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                    {photoUrl && (
                      <span className="text-xs font-semibold text-emerald-300">
                        Photo attached!
                      </span>
                    )}
                  </div>
                </div>

                {errorMsg && (
                  <div className="bg-red-500/15 border border-red-400/40 text-red-200 text-xs font-bold px-4 py-3 rounded-xl flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || uploadingPhoto}
                  className="w-full bg-[#FF6B2B] hover:bg-[#ff5714] disabled:opacity-50 text-white text-sm font-extrabold py-3.5 rounded-xl shadow-lg shadow-[#FF6B2B]/25 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? "Submitting Ticket..." : "Submit Complaint"}
                </button>
              </form>
            )}
          </section>

          {/* Right Column: FAQs & Direct Escalation */}
          <aside className="space-y-5">
            <div className="bg-[#242934] border border-white/15 rounded-3xl p-6 space-y-4 shadow-xl">
              <h3 className="text-base font-bold text-[#FFD43B] flex items-center gap-2">
                <HelpCircle className="w-4 h-4" />
                Quick Help &amp; FAQs
              </h3>

              <div className="space-y-2.5">
                {FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={item.q}
                      className="bg-[#2E3442] border border-white/15 rounded-xl overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="w-full px-4 py-3 text-left text-xs font-bold text-white flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#FFD43B] shrink-0 transition-transform ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="px-4 pb-3.5 text-xs text-slate-200 leading-relaxed border-t border-white/10 pt-2.5">
                          {item.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#242934] border border-[#FFD43B]/30 rounded-3xl p-6 space-y-3 shadow-xl">
              <div className="flex items-center gap-2 text-[#FFD43B] font-bold text-sm">
                <ShieldCheck className="w-5 h-5" />
                <span>The SP Food Quality Guarantee</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                Every order in Faisalabad is backed by our live delay monitor.
                Need urgent assistance with a live rider? Message our support
                desk directly on WhatsApp.
              </p>
              <a
                href={`https://wa.me/923328600449?text=${whatsappText}`}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold py-3 rounded-xl transition-colors"
              >
                Chat on WhatsApp (+92 332 860 0449)
              </a>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}