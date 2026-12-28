// app/careers/page.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle, ArrowLeft, Bike, CheckCircle2, ChevronDown, Clock, Code2,
  Headset, Loader2, Mail, MapPin, Megaphone, Phone, Send,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { FAISALABAD_AREAS } from "@/data/areas";
import { useDuplicateCheck } from "./useDuplicateCheck";

/* -------------------------------------------------------------------------- */
/*  Edit your openings here. Delete any position you are not hiring for.      */
/* -------------------------------------------------------------------------- */

type CategoryId = "delivery" | "technology" | "marketing" | "operations";

const CATEGORIES = [
  { id: "delivery", label: "Delivery", icon: Bike, blurb: "Riders who bring orders to our customers." },
  { id: "technology", label: "Technology (IT)", icon: Code2, blurb: "Build and look after our website and ordering system." },
  { id: "marketing", label: "Marketing", icon: Megaphone, blurb: "Grow our brand, customers and restaurant partners." },
  { id: "operations", label: "Operations & Support", icon: Headset, blurb: "Keep orders, customers and accounts running smoothly." },
] as const;

interface Position {
  title: string;
  category: CategoryId;
  type: string;
  summary: string;
  skills: string[];
}

const POSITIONS: Position[] = [
  { title: "Delivery Rider", category: "delivery", type: "Full time / Part time",
    summary: "Pick up orders from restaurants and deliver them across Faisalabad.",
    skills: ["Own bike or bicycle", "Valid CNIC", "Smartphone"] },
  { title: "Web Developer", category: "technology", type: "Full time / Part time",
    summary: "Improve our ordering website, rider portal and restaurant dashboard.",
    skills: ["Next.js / React", "TypeScript", "Supabase"] },
  { title: "IT Support Assistant", category: "technology", type: "Part time",
    summary: "Help staff and restaurant partners with devices, accounts and alerts.",
    skills: ["Troubleshooting", "Android & iPhone", "Clear communication"] },
  { title: "Social Media & Content Creator", category: "marketing", type: "Full time / Part time",
    summary: "Plan posts, shoot food photos and short videos, and reply to followers.",
    skills: ["Facebook, Instagram, TikTok", "Canva or CapCut", "Urdu & English"] },
  { title: "Digital Marketing Executive", category: "marketing", type: "Full time",
    summary: "Run online campaigns and report which ones bring in orders.",
    skills: ["Meta Ads", "Google Ads", "Basic analytics"] },
  { title: "Restaurant Partnership Executive", category: "marketing", type: "Full time",
    summary: "Visit restaurants, sign up new partners and keep them happy.",
    skills: ["Sales", "Negotiation", "Knows Faisalabad"] },
  { title: "Customer Support Representative", category: "operations", type: "Shift based",
    summary: "Answer customer calls and WhatsApp messages and resolve order issues.",
    skills: ["Phone manners", "Patience", "Typing"] },
  { title: "Dispatch Coordinator", category: "operations", type: "Shift based",
    summary: "Watch live orders, coordinate riders and prevent delays.",
    skills: ["Organised", "Area knowledge", "Calm under pressure"] },
  { title: "Accounts Assistant", category: "operations", type: "Part time",
    summary: "Track cash collections, rider payouts and restaurant settlements.",
    skills: ["Excel / Google Sheets", "Bookkeeping", "Attention to detail"] },
];

const VEHICLES = ["Motorcycle (70cc / 125cc)", "Electric Bike / Scooter", "Bicycle"];
const SHIFTS = ["Full Day (12:00 PM – 12:00 AM)", "Lunch & Evening (12:00 PM – 8:00 PM)", "Night Shift (6:00 PM – 2:00 AM)"];
const RIDER_EXPERIENCE = ["No delivery experience", "Less than 6 months", "6 months – 2 years", "2+ years"];
const STAFF_EXPERIENCE = ["Fresh / Student", "Less than 1 year", "1 – 3 years", "3+ years"];
const AVAILABILITY = ["Full time", "Part time", "Internship"];

const RIDER_REQUIREMENTS = [
  "Age 18 or older with a valid CNIC",
  "Own motorcycle, electric bike or bicycle in good condition",
  "Valid driving license (required for motorcycles)",
  "Android or iPhone with mobile data",
  "Good knowledge of your preferred zone",
];

const STEPS = [
  ["Apply online", "Choose a position and fill in the form."],
  ["Screening call", "We phone shortlisted applicants."],
  ["Interview or document check", "Riders bring CNIC, license and vehicle papers."],
  ["Join the team", "Get your access and start work."],
];

const FAQS = [
  ["How do riders get paid?", "Riders earn a delivery fee on every completed order, plus peak-hour bonuses where applicable. Rates are explained during onboarding."],
  ["Can I apply without experience?", "Yes, you can apply. Tell us about your skills or any projects you have done."],
  ["How do I share my CV?", "Paste a link to it (Google Drive, LinkedIn or portfolio). Make sure anyone with the link can view it."],
  ["Can I choose my shift and area?", "You can request them on the form. We match them where order volume allows."],
  ["I already applied — can I apply again?", "No need. An email address or mobile number (and, for riders, a CNIC) can only be used once per role type. If your plans or details changed, contact our hiring desk and we'll update your application."],
];

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

function formatCnic(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 13);
  if (d.length <= 5) return d;
  if (d.length <= 12) return `${d.slice(0, 5)}-${d.slice(5)}`;
  return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
}

function normalizePkMobile(value: string): string | null {
  let d = value.replace(/[\s\-()]/g, "");
  if (d.startsWith("+92")) d = "0" + d.slice(3);
  else if (d.startsWith("0092")) d = "0" + d.slice(4);
  else if (d.startsWith("92") && d.length === 12) d = "0" + d.slice(2);
  else if (d.startsWith("3") && d.length === 10) d = "0" + d;
  return /^03\d{9}$/.test(d) ? d : null;
}

const inputClass =
  "w-full bg-[#2E3442] border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none focus:border-[#FFD43B] focus:ring-2 focus:ring-[#FFD43B]/30";
const cardClass = "bg-[#242934] border border-white/15 rounded-3xl p-6 shadow-xl";

const EMPTY = {
  fullName: "", phone: "", email: "", cnic: "", zone: String(FAISALABAD_AREAS[0] ?? "D Ground"),
  vehicle: VEHICLES[0], shift: SHIFTS[0], riderExperience: RIDER_EXPERIENCE[0],
  staffExperience: STAFF_EXPERIENCE[0], availability: AVAILABILITY[0],
  portfolio: "", notes: "", website: "" /* spam trap */,
};

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold mb-1.5">{label}</span>
      {children}
      {error && <span className="block text-[11px] font-semibold text-red-300 mt-1">{error}</span>}
    </label>
  );
}

function Select({ value, options, onChange }: { value: string; options: readonly string[]; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
      {options.map((o) => <option key={o} value={o} className="bg-[#242934]">{o}</option>)}
    </select>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function CareersPage() {
  const [category, setCategory] = useState<CategoryId>("delivery");
  const [positionTitle, setPositionTitle] = useState(POSITIONS[0]?.title ?? "");
  const [form, setForm] = useState(EMPTY);
  const [hasLicense, setHasLicense] = useState(false);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedFor, setSubmittedFor] = useState("");
  const [year, setYear] = useState<number | null>(null);
  // Popup shown when the email, phone or CNIC is already registered
  const { isDuplicate, popup } = useDuplicateCheck();

  useEffect(() => setYear(new Date().getFullYear()), []);

  const position = POSITIONS.find((p) => p.title === positionTitle) ?? POSITIONS[0];
  const isRider = position.category === "delivery";
  const isBicycle = form.vehicle === "Bicycle";
  const activeCategory = CATEGORIES.find((c) => c.id === category)!;

  const set = (key: keyof typeof EMPTY) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
  };

  const scrollToForm = () =>
    document.getElementById("apply")?.scrollIntoView({ behavior: "smooth" });

  const choosePosition = (title: string) => {
    setPositionTitle(title);
    setSubmittedFor("");
    setErrors({});
    setErrorMsg("");
    setTimeout(scrollToForm, 50);
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (form.fullName.trim().length < 3) e.fullName = "Enter your full name.";
    if (!normalizePkMobile(form.phone)) e.phone = "Enter a valid mobile number, e.g. 0300 1234567.";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = "Enter a valid email address.";
    if (isRider) {
      if (form.cnic.replace(/\D/g, "").length !== 13) e.cnic = "CNIC must be 13 digits.";
      if (!isBicycle && !hasLicense) e.license = "A driving license is required for this vehicle.";
    } else if (form.portfolio.trim() && !/^https?:\/\/\S+$/i.test(form.portfolio.trim())) {
      e.portfolio = "Enter a full link starting with https://";
    }
    if (!consent) e.consent = "Please confirm to continue.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setErrorMsg("");
    if (form.website) return setSubmittedFor(position.title);
    if (!validate()) {
      setErrorMsg("Please correct the highlighted fields.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      // Stop here (and show the popup) if any detail is already registered
      if (await isDuplicate(isRider, form)) return;

      const common = {
        user_id: user?.id ?? null,
        full_name: form.fullName.trim().replace(/\s+/g, " "),
        phone: normalizePkMobile(form.phone),
        email: form.email.trim().toLowerCase(),
      };

      const { error } = isRider
        ? await supabase.from("rider_applications").insert({
            ...common,
            cnic: form.cnic.trim(),
            preferred_zone: form.zone,
            vehicle_type: form.vehicle,
            has_license: isBicycle ? hasLicense : true,
            shift_preference: form.shift,
            notes: [
              `Experience: ${form.riderExperience}`,
              form.notes.trim() && `Notes: ${form.notes.trim()}`,
            ].filter(Boolean).join("\n"),
          })
        : await supabase.from("job_applications").insert({
            ...common,
            category: position.category,
            position: position.title,
            area: form.zone,
            experience: form.staffExperience,
            availability: form.availability,
            portfolio_url: form.portfolio.trim() || null,
            message: form.notes.trim() || null,
          });

      if (error) {
        console.error("Application insert failed:", error);
        // 23505 = the database refused a duplicate
        if (error.code === "23505") {
          await isDuplicate(isRider, form, true);
        } else {
          setErrorMsg(
            `We couldn't submit your application. Please contact our hiring desk. Ref: ${error.code || "unknown"}`
          );
        }
        return;
      }

      setSubmittedFor(position.title);
      setForm(EMPTY);
      setHasLicense(false);
      setConsent(false);
      setTimeout(scrollToForm, 50);
    } catch {
      setErrorMsg("Connection problem. Check your internet and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#1C2029] text-white antialiased">
      <header className="sticky top-0 z-40 bg-[#242934]/95 backdrop-blur-md border-b border-white/15">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/logo.png?v=3" alt="The SP Food" className="w-10 h-10 rounded-full object-cover border-2 border-[#FFD43B]" />
            <span className="leading-tight">
              <span className="block font-bold text-[#FFD43B]">The SP Food</span>
              <span className="block text-[10px] font-semibold uppercase tracking-widest">Careers • Faisalabad</span>
            </span>
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 bg-[#2E3442] border border-white/15 text-xs font-semibold px-3.5 py-2 rounded-full">
            <ArrowLeft className="w-3.5 h-3.5 text-[#FFD43B]" /> Storefront
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-10 space-y-12">
        <section className="text-center space-y-3">
          <h1 className="text-3xl sm:text-4xl font-extrabold">
            Build your career with <span className="text-[#FFD43B]">The SP Food</span>
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Join the team that connects Faisalabad&apos;s kitchens with its customers, on the road,
            behind the screen or on the phone.
          </p>
        </section>

        <section aria-labelledby="openings" className="space-y-5">
          <h2 id="openings" className="text-xl font-bold">Open positions</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {CATEGORIES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={category === id}
                onClick={() => setCategory(id)}
                className={`text-left rounded-2xl border p-4 transition-colors ${
                  category === id ? "bg-[#FFD43B] text-[#1C2029] border-[#FFD43B]" : "bg-[#242934] border-white/15 hover:border-[#FFD43B]"
                }`}
              >
                <Icon className="w-5 h-5 mb-2" />
                <span className="block text-sm font-bold">{label}</span>
                <span className="block text-[11px] opacity-75">
                  {POSITIONS.filter((p) => p.category === id).length} position(s)
                </span>
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-300">{activeCategory.blurb}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {POSITIONS.filter((p) => p.category === category).map((p) => (
              <article key={p.title} className={`${cardClass} flex flex-col gap-3`}>
                <div>
                  <h3 className="font-bold">{p.title}</h3>
                  <p className="text-[11px] text-[#FF8A50] font-semibold">{p.type} • Faisalabad</p>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed flex-1">{p.summary}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {p.skills.map((s) => (
                    <li key={s} className="text-[11px] bg-[#2E3442] border border-white/10 rounded-full px-2.5 py-1">{s}</li>
                  ))}
                </ul>
                <button type="button" onClick={() => choosePosition(p.title)} className="self-start bg-[#FF6B2B] hover:bg-[#ff5714] text-xs font-bold px-5 py-2.5 rounded-full">
                  Apply now
                </button>
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold">How hiring works</h2>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="bg-[#242934] border border-white/15 rounded-2xl p-4 space-y-2">
                <span className="w-7 h-7 rounded-full bg-[#FFD43B] text-[#1C2029] text-xs font-extrabold flex items-center justify-center">{i + 1}</span>
                <h3 className="text-sm font-bold">{title}</h3>
                <p className="text-[11px] text-slate-300">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <div id="apply" className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <section className={`${cardClass} lg:col-span-2`}>
            {submittedFor ? (
              <div role="status" className="py-10 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
                <h2 className="text-xl font-bold">Application received</h2>
                <p className="text-sm text-slate-300">
                  Thank you for applying for <strong>{submittedFor}</strong>. We will contact you if you are shortlisted.
                </p>
                <button type="button" onClick={() => setSubmittedFor("")} className="text-xs font-bold text-[#FFD43B] underline">
                  Submit another application
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <h2 className="text-lg font-bold border-b border-white/15 pb-3">Apply: {position.title}</h2>

                <input type="text" name="hp_field_do_not_fill" tabIndex={-1} autoComplete="new-password" aria-hidden="true"
                  value={form.website} onChange={(e) => set("website")(e.target.value)}
                  className="absolute -left-[9999px]" style={{ opacity: 0, height: 0, width: 0, pointerEvents: "none" }} />

                <Field label="Position *">
                  <Select value={position.title} options={POSITIONS.map((p) => p.title)} onChange={setPositionTitle} />
                </Field>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Full name *" error={errors.fullName}>
                    <input autoComplete="name" value={form.fullName} onChange={(e) => set("fullName")(e.target.value)} className={inputClass} />
                  </Field>
                  <Field label="Mobile / WhatsApp *" error={errors.phone}>
                    <input type="tel" autoComplete="tel" placeholder="0300 1234567" value={form.phone} onChange={(e) => set("phone")(e.target.value)} className={inputClass} />
                  </Field>
                  <Field label="Email *" error={errors.email}>
                    <input type="email" autoComplete="email" value={form.email} onChange={(e) => set("email")(e.target.value)} className={inputClass} />
                  </Field>
                  <Field label={isRider ? "Preferred zone *" : "Your area"}>
                    <Select value={form.zone} options={FAISALABAD_AREAS} onChange={set("zone")} />
                  </Field>

                  {isRider ? (
                    <>
                      <Field label="CNIC number *" error={errors.cnic}>
                        <input inputMode="numeric" placeholder="33100-1234567-1" value={form.cnic} onChange={(e) => set("cnic")(formatCnic(e.target.value))} className={inputClass} />
                      </Field>
                      <Field label="Vehicle type *"><Select value={form.vehicle} options={VEHICLES} onChange={set("vehicle")} /></Field>
                      <Field label="Preferred shift"><Select value={form.shift} options={SHIFTS} onChange={set("shift")} /></Field>
                      <Field label="Delivery experience"><Select value={form.riderExperience} options={RIDER_EXPERIENCE} onChange={set("riderExperience")} /></Field>
                    </>
                  ) : (
                    <>
                      <Field label="Experience"><Select value={form.staffExperience} options={STAFF_EXPERIENCE} onChange={set("staffExperience")} /></Field>
                      <Field label="Availability"><Select value={form.availability} options={AVAILABILITY} onChange={set("availability")} /></Field>
                    </>
                  )}
                </div>

                {!isRider && (
                  <Field label="CV / LinkedIn / portfolio link" error={errors.portfolio}>
                    <input type="url" placeholder="https://" maxLength={500} value={form.portfolio} onChange={(e) => set("portfolio")(e.target.value)} className={inputClass} />
                  </Field>
                )}

                <Field label={isRider ? "Additional details" : "Why are you a good fit?"}>
                  <textarea rows={3} maxLength={500} value={form.notes} onChange={(e) => set("notes")(e.target.value)} className={inputClass} />
                </Field>

                {isRider && (
                  <div>
                    <label className="flex items-start gap-2.5 text-xs">
                      <input type="checkbox" checked={hasLicense} onChange={(e) => setHasLicense(e.target.checked)} className="mt-0.5 accent-[#FF6B2B]" />
                      I have a valid driving license (motorcycle / e-bike riders)
                    </label>
                    {errors.license && <p className="text-[11px] font-semibold text-red-300 mt-1">{errors.license}</p>}
                  </div>
                )}

                <div>
                  <label className="flex items-start gap-2.5 text-xs">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#FF6B2B]" />
                    I am 18 or older, my details are accurate, and The SP Food may contact me.
                  </label>
                  {errors.consent && <p className="text-[11px] font-semibold text-red-300 mt-1">{errors.consent}</p>}
                </div>

                {errorMsg && (
                  <div role="alert" className="flex gap-2 bg-red-500/10 border border-red-400/30 rounded-xl p-3 text-xs font-semibold text-red-200">
                    <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
                  </div>
                )}

                <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 bg-[#FF6B2B] hover:bg-[#ff5714] disabled:opacity-60 text-sm font-bold px-7 py-3 rounded-full">
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {submitting ? "Submitting…" : "Submit application"}
                </button>
              </form>
            )}
          </section>

          <aside className="space-y-6">
            {isRider && (
              <div className={`${cardClass} space-y-3`}>
                <h2 className="font-bold text-[#FFD43B]">Rider requirements</h2>
                <ul className="space-y-2">
                  {RIDER_REQUIREMENTS.map((r) => (
                    <li key={r} className="flex gap-2 text-xs text-slate-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /> {r}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className={`${cardClass} space-y-3 text-xs`}>
              <h2 className="text-base font-bold text-[#FFD43B]">Recruitment contact</h2>
              <a href="mailto:info@thespfood.pk?subject=Job%20Application%20-%20The%20SP%20Food" className="flex gap-2.5"><Mail className="w-4 h-4 text-[#FFD43B]" /> info@thespfood.pk</a>
              <a href="tel:+923328600449" className="flex gap-2.5"><Phone className="w-4 h-4 text-[#FF8A50]" /> +92 332 860 0449</a>
              <p className="flex gap-2.5"><MapPin className="w-4 h-4 text-[#FF8A50] shrink-0" /> D Ground &amp; People&apos;s Colony No. 1, Faisalabad</p>
              <p className="flex gap-2.5"><Clock className="w-4 h-4 text-emerald-400" /> Daily: 12:00 PM – 2:00 AM</p>
              <p className="border-t border-white/15 pt-3 text-slate-300">
                Approved rider? <Link href="/rider" className="text-[#FFD43B] font-bold underline">Open Rider Portal</Link>
              </p>
            </div>
          </aside>
        </div>

        <section className="space-y-4">
          <h2 className="text-xl font-bold">Frequently asked questions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {FAQS.map(([q, a]) => (
              <details key={q} className="group bg-[#242934] border border-white/15 rounded-2xl p-4">
                <summary className="flex justify-between gap-3 cursor-pointer list-none text-sm font-bold">
                  {q}
                  <ChevronDown className="w-4 h-4 text-[#FFD43B] shrink-0 group-open:rotate-180" />
                </summary>
                <p className="text-xs text-slate-300 leading-relaxed mt-3">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {popup}

      <footer className="border-t border-white/15 py-5 text-center text-[11px] text-slate-400">
        © {year ?? ""} The SP Food, Faisalabad. All rights reserved.
      </footer>
    </div>
  );
}