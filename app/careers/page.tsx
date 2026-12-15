// app/careers/page.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bike,
  Mail,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  Wallet,
  Send,
  Loader2,
  AlertCircle,
  FileText,
  ClipboardCheck,
  UserCheck,
  Smartphone,
  ChevronDown,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { FAISALABAD_AREAS } from "@/data/areas";

/* -------------------------------------------------------------------------- */
/*  Constants                                                                  */
/* -------------------------------------------------------------------------- */

const VEHICLE_OPTIONS = [
  "Motorcycle (70cc / 125cc)",
  "Electric Bike / Scooter",
  "Bicycle",
] as const;

const SHIFT_OPTIONS = [
  "Full Day (12:00 PM – 12:00 AM)",
  "Lunch & Evening (12:00 PM – 8:00 PM)",
  "Night Shift (6:00 PM – 2:00 AM)",
] as const;

const EXPERIENCE_OPTIONS = [
  "No delivery experience",
  "Less than 6 months",
  "6 months – 2 years",
  "2+ years",
] as const;

const REQUIREMENTS = [
  "Age 18 or older with a valid CNIC",
  "Own motorcycle, electric bike or bicycle in good condition",
  "Valid driving license (required for motorcycles)",
  "Android or iPhone with mobile data",
  "Good knowledge of your preferred Faisalabad zone",
];

const HOW_IT_WORKS = [
  {
    icon: FileText,
    title: "Apply online",
    text: "Fill in the form below. It takes about two minutes.",
  },
  {
    icon: Phone,
    title: "Phone screening",
    text: "Our hiring desk calls you within 24 hours to confirm details.",
  },
  {
    icon: ClipboardCheck,
    title: "Document check",
    text: "Bring your CNIC, license and vehicle papers to the operations hub.",
  },
  {
    icon: UserCheck,
    title: "Start delivering",
    text: "Get your rider portal access and begin taking orders.",
  },
];

const FAQS = [
  {
    q: "How and when do I get paid?",
    a: "Riders earn a delivery fee on every completed order, plus peak-hour bonuses where applicable. Payout schedule and rates are explained in full during onboarding.",
  },
  {
    q: "Do I need my own vehicle?",
    a: "Yes. Riders use their own motorcycle, electric bike or bicycle. A valid driving license is required for motorcycles.",
  },
  {
    q: "Can I choose my working area and shift?",
    a: "You can request a preferred zone and shift on the form. We do our best to match them based on order volume in each area.",
  },
  {
    q: "Is a CNIC mandatory?",
    a: "Yes. Every rider must be verified with a valid CNIC before going live. Providing the number now speeds up your approval.",
  },
];

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                    */
/* -------------------------------------------------------------------------- */

/** Formats digits as 33100-1234567-1 while the user types. */
function formatCnic(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

/** Accepts 03XXXXXXXXX, 3XXXXXXXXX, +923XXXXXXXXX, 923XXXXXXXXX. Returns 03XXXXXXXXX or null. */
function normalizePkMobile(value: string): string | null {
  let digits = value.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+92")) digits = "0" + digits.slice(3);
  else if (digits.startsWith("0092")) digits = "0" + digits.slice(4);
  else if (digits.startsWith("92") && digits.length === 12)
    digits = "0" + digits.slice(2);
  else if (digits.startsWith("3") && digits.length === 10) digits = "0" + digits;
  return /^03\d{9}$/.test(digits) ? digits : null;
}

const inputClass =
  "w-full bg-[#2E3442] border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none transition-colors focus:border-[#FFD43B] focus:ring-2 focus:ring-[#FFD43B]/30 disabled:opacity-60";
const selectClass =
  "w-full bg-[#2E3442] border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none transition-colors focus:border-[#FFD43B] focus:ring-2 focus:ring-[#FFD43B]/30 disabled:opacity-60";
const labelClass = "block text-xs font-semibold text-white mb-1.5";
const hintClass = "text-[11px] text-slate-400 mt-1";
const errorTextClass = "text-[11px] font-semibold text-red-300 mt-1";

type FieldErrors = Partial<
  Record<"fullName" | "phone" | "email" | "cnic" | "license" | "consent", string>
>;

/* -------------------------------------------------------------------------- */
/*  Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function RiderCareersPage() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cnic, setCnic] = useState("");
  const [preferredZone, setPreferredZone] = useState(
    FAISALABAD_AREAS[0] || "D Ground"
  );
  const [vehicleType, setVehicleType] = useState<string>(VEHICLE_OPTIONS[0]);
  const [shiftPreference, setShiftPreference] = useState<string>(
    SHIFT_OPTIONS[0]
  );
  const [experience, setExperience] = useState<string>(EXPERIENCE_OPTIONS[0]);
  const [hasLicense, setHasLicense] = useState(false);
  const [consent, setConsent] = useState(false);
  const [notes, setNotes] = useState("");
  const [honeypot, setHoneypot] = useState(""); // spam trap, must stay empty

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [year, setYear] = useState<number | null>(null);

  const formRef = useRef<HTMLFormElement>(null);
  const modalButtonRef = useRef<HTMLButtonElement>(null);

  // Read the current year on the client only (avoids the prerender error).
  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  // Success popup: close on Escape, lock page scroll, focus the button.
  useEffect(() => {
    if (!showSuccessModal) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowSuccessModal(false);
    };
    window.addEventListener("keydown", onKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalButtonRef.current?.focus();

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [showSuccessModal]);

  const isBicycle = vehicleType === "Bicycle";

  const validate = (): { ok: boolean; phone?: string } => {
    const errors: FieldErrors = {};

    if (fullName.trim().length < 3) {
      errors.fullName = "Enter your full name as it appears on your CNIC.";
    }

    const normalizedPhone = normalizePkMobile(phone);
    if (!normalizedPhone) {
      errors.phone = "Enter a valid mobile number, e.g. 0300 1234567.";
    }

    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      errors.email = "Enter a valid email address.";
    }

    if (cnic.replace(/\D/g, "").length !== 13) {
      errors.cnic = "CNIC must be 13 digits (e.g. 33100-1234567-1).";
    }

    if (!isBicycle && !hasLicense) {
      errors.license =
        "A valid driving license is required to ride a motorcycle or e-bike.";
    }

    if (!consent) {
      errors.consent = "Please confirm the declaration to continue.";
    }

    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      // Put the cursor on the first invalid / missing field (in form order).
      const order: (keyof FieldErrors)[] = [
        "fullName",
        "phone",
        "email",
        "cnic",
        "license",
        "consent",
      ];
      const firstInvalid = order.find((key) => errors[key]);
      if (firstInvalid) {
        setTimeout(() => {
          const el = document.getElementById(firstInvalid);
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "center" });
            el.focus({ preventScroll: true });
          }
        }, 50);
      }
      return { ok: false };
    }
    return { ok: true, phone: normalizedPhone ?? undefined };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg("");

    // Bots fill hidden fields; pretend success and drop the submission.
    if (honeypot) {
      setSubmitted(true);
      return;
    }

    const result = validate();
    if (!result.ok) return;

    setSubmitting(true);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const composedNotes = [
        `Experience: ${experience}`,
        notes.trim() ? `Notes: ${notes.trim()}` : null,
      ]
        .filter(Boolean)
        .join("\n");

      const { error } = await supabase.from("rider_applications").insert({
        user_id: user?.id ?? null,
        full_name: fullName.trim().replace(/\s+/g, " "),
        phone: result.phone,
        email: email.trim().toLowerCase(),
        cnic: cnic.trim(),
        preferred_zone: preferredZone,
        vehicle_type: vehicleType,
        has_license: isBicycle ? hasLicense : true,
        shift_preference: shiftPreference,
        notes: composedNotes,
      });

      if (error) {
        // Full details for debugging (browser console, F12)
        console.error("rider_applications insert failed:", error);

        if (error.code === "23505") {
          // unique violation (duplicate application)
          setErrorMsg(
            "An application with these details already exists. Our team will contact you soon, or call the hiring helpline for an update."
          );
        } else if (error.code === "42501") {
          // row-level security blocked the insert
          setErrorMsg(
            "Applications are temporarily unavailable (permission error). Please contact our hiring desk directly. Ref: 42501"
          );
        } else {
          setErrorMsg(
            `We couldn't submit your application. Please try again or contact our hiring desk. Ref: ${
              error.code || "unknown"
            } – ${error.message}`
          );
        }
      } else {
        setSubmitted(true);
        setShowSuccessModal(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch {
      setErrorMsg(
        "Connection problem. Check your internet and try again, or email us directly."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fieldProps = (key: keyof FieldErrors, id: string) => ({
    id,
    "aria-invalid": fieldErrors[key] ? (true as const) : undefined,
    "aria-describedby": fieldErrors[key] ? `${id}-error` : undefined,
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#1C2029] text-white tracking-[0.015em] antialiased">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#242934]/95 backdrop-blur-md border-b border-white/15 shadow-md">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/logo.png?v=3"
              alt="The SP Food"
              className="w-10 h-10 rounded-full object-cover border-2 border-[#FFD43B]"
            />
            <div className="leading-tight">
              <span className="font-bold text-base sm:text-lg text-[#FFD43B] block">
                The SP Food
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white block">
                Rider Careers • Faisalabad
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 bg-[#2E3442] hover:bg-white/15 border border-white/15 text-xs font-semibold px-3.5 py-2 rounded-full transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#FFD43B]" />
            Back to Storefront
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 sm:py-12 w-full flex-1 space-y-10">
        {/* Hero */}
        <section className="bg-[#242934] border border-white/15 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
          <span className="inline-flex items-center gap-1.5 bg-[#FF6B2B]/20 border border-[#FF6B2B]/40 text-[#FF8A50] text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full">
            <Bike className="w-3.5 h-3.5" /> Now Hiring Delivery Partners
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
            Ride with <span className="text-[#FFD43B]">The SP Food</span> in
            Faisalabad
          </h1>
          <p className="text-sm text-slate-200 max-w-2xl leading-relaxed">
            Deliver across D Ground, Kohinoor, People&apos;s Colony 1 &amp; 2,
            Satiana Road, and Madina Town with transparent per-order payouts,
            flexible shifts, and dedicated rider support.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
            <div className="bg-[#2E3442] border border-white/10 rounded-2xl p-4 flex items-start gap-3">
              <Wallet className="w-5 h-5 text-[#FFD43B] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs font-bold text-white">
                  Transparent Payouts
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Competitive delivery fees plus peak-hour bonuses.
                </p>
              </div>
            </div>

            <div className="bg-[#2E3442] border border-white/10 rounded-2xl p-4 flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#FF8A50] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs font-bold text-white">
                  Hyper-Local Faisalabad Zones
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Short pickup-to-drop distances in your preferred area.
                </p>
              </div>
            </div>

            <div className="bg-[#2E3442] border border-white/10 rounded-2xl p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs font-bold text-white">
                  Direct Dispatch Support
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Live rider portal &amp; instant Faisalabad operations help.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section aria-labelledby="how-it-works" className="space-y-4">
          <h2 id="how-it-works" className="text-lg font-bold text-white">
            How hiring works
          </h2>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {HOW_IT_WORKS.map((step, i) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.title}
                  className="bg-[#242934] border border-white/15 rounded-2xl p-4 space-y-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-[#FFD43B] text-[#1C2029] text-xs font-extrabold flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <Icon className="w-4 h-4 text-[#FF8A50]" />
                  </div>
                  <h3 className="text-sm font-bold text-white">{step.title}</h3>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {step.text}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Form + contact */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Application form */}
          <section
            aria-labelledby="apply-heading"
            className="lg:col-span-2 bg-[#242934] border border-white/15 rounded-3xl p-6 sm:p-8 shadow-xl"
          >
            {submitted ? (
              <div className="py-10 text-center space-y-4" role="status">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
                <h2 className="text-xl font-bold text-white">
                  Application received
                </h2>
                <p className="text-xs sm:text-sm text-slate-200 max-w-md mx-auto leading-relaxed">
                  Thank you, <strong>{fullName.trim()}</strong>. Our Faisalabad
                  rider onboarding team will contact you by phone or at{" "}
                  <span className="text-[#FFD43B]">{email}</span> within 24
                  hours.
                </p>
                <div className="max-w-sm mx-auto text-left bg-[#2E3442] border border-white/10 rounded-2xl p-4 text-[11px] text-slate-300 space-y-1.5">
                  <p className="font-bold text-white text-xs">
                    Keep these ready for your document check
                  </p>
                  <p>• Original CNIC</p>
                  <p>• Driving license (motorcycle / e-bike riders)</p>
                  <p>• Vehicle registration papers</p>
                  <p>• Smartphone with mobile data</p>
                </div>
                <div className="pt-2">
                  <Link
                    href="/"
                    className="inline-block bg-[#FF6B2B] hover:bg-[#ff5714] text-white text-xs font-bold px-6 py-3 rounded-full transition-colors"
                  >
                    Return to Home
                  </Link>
                </div>
              </div>
            ) : (
              <form
                ref={formRef}
                onSubmit={handleSubmit}
                noValidate
                className="space-y-4"
              >
                <div className="border-b border-white/15 pb-3">
                  <h2
                    id="apply-heading"
                    className="text-lg font-bold text-white"
                  >
                    Apply to become a rider
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Fields marked * are required. Our dispatch team will reach
                    out within 24 hours.
                  </p>
                </div>

                {/* Honeypot (hidden from people) */}
                <div
                  aria-hidden="true"
                  className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
                >
                  <label htmlFor="website">Website</label>
                  <input
                    id="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="fullName" className={labelClass}>
                      Full Name *
                    </label>
                    <input
                      {...fieldProps("fullName", "fullName")}
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      disabled={submitting}
                      placeholder="e.g. Muhammad Bilal"
                      className={inputClass}
                    />
                    {fieldErrors.fullName && (
                      <p id="fullName-error" className={errorTextClass}>
                        {fieldErrors.fullName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="phone" className={labelClass}>
                      Mobile / WhatsApp Number *
                    </label>
                    <input
                      {...fieldProps("phone", "phone")}
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      disabled={submitting}
                      placeholder="e.g. 0300 1234567"
                      className={inputClass}
                    />
                    {fieldErrors.phone ? (
                      <p id="phone-error" className={errorTextClass}>
                        {fieldErrors.phone}
                      </p>
                    ) : (
                      <p className={hintClass}>
                        We&apos;ll call or WhatsApp this number.
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="email" className={labelClass}>
                      Email Address *
                    </label>
                    <input
                      {...fieldProps("email", "email")}
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={submitting}
                      placeholder="you@example.com"
                      className={inputClass}
                    />
                    {fieldErrors.email && (
                      <p id="email-error" className={errorTextClass}>
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="cnic" className={labelClass}>
                      CNIC Number *
                    </label>
                    <input
                      {...fieldProps("cnic", "cnic")}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={cnic}
                      onChange={(e) => setCnic(formatCnic(e.target.value))}
                      disabled={submitting}
                      placeholder="33100-1234567-1"
                      maxLength={15}
                      className={inputClass}
                    />
                    {fieldErrors.cnic ? (
                      <p id="cnic-error" className={errorTextClass}>
                        {fieldErrors.cnic}
                      </p>
                    ) : (
                      <p className={hintClass}>
                        Used only for identity verification.
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="zone" className={labelClass}>
                      Preferred Faisalabad Zone *
                    </label>
                    <select
                      id="zone"
                      value={preferredZone}
                      onChange={(e) => setPreferredZone(e.target.value)}
                      disabled={submitting}
                      className={selectClass}
                    >
                      {FAISALABAD_AREAS.map((area) => (
                        <option
                          key={area}
                          value={area}
                          className="bg-[#242934]"
                        >
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="vehicle" className={labelClass}>
                      Vehicle Type *
                    </label>
                    <select
                      id="vehicle"
                      value={vehicleType}
                      onChange={(e) => setVehicleType(e.target.value)}
                      disabled={submitting}
                      className={selectClass}
                    >
                      {VEHICLE_OPTIONS.map((v) => (
                        <option key={v} value={v} className="bg-[#242934]">
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="shift" className={labelClass}>
                      Preferred Shift
                    </label>
                    <select
                      id="shift"
                      value={shiftPreference}
                      onChange={(e) => setShiftPreference(e.target.value)}
                      disabled={submitting}
                      className={selectClass}
                    >
                      {SHIFT_OPTIONS.map((s) => (
                        <option key={s} value={s} className="bg-[#242934]">
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="experience" className={labelClass}>
                      Delivery Experience
                    </label>
                    <select
                      id="experience"
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      disabled={submitting}
                      className={selectClass}
                    >
                      {EXPERIENCE_OPTIONS.map((x) => (
                        <option key={x} value={x} className="bg-[#242934]">
                          {x}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Declarations */}
                <div className="space-y-3 bg-[#2E3442]/60 border border-white/10 rounded-2xl p-4">
                  <div>
                    <label
                      htmlFor="license"
                      className="flex items-start gap-2.5 text-xs font-medium text-slate-100 cursor-pointer"
                    >
                      <input
                        {...fieldProps("license", "license")}
                        type="checkbox"
                        checked={hasLicense}
                        onChange={(e) => setHasLicense(e.target.checked)}
                        disabled={submitting}
                        className="w-4 h-4 mt-0.5 accent-[#FF6B2B] shrink-0"
                      />
                      <span className="flex items-start gap-1.5">
                        <Smartphone className="w-3.5 h-3.5 text-[#FFD43B] mt-0.5 shrink-0" />
                        <span>
                          I have a valid driving license (motorcycle / e-bike
                          riders) and a smartphone with mobile data
                        </span>
                      </span>
                    </label>
                    {fieldErrors.license && (
                      <p id="license-error" className={errorTextClass}>
                        {fieldErrors.license}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="consent"
                      className="flex items-start gap-2.5 text-xs font-medium text-slate-100 cursor-pointer"
                    >
                      <input
                        {...fieldProps("consent", "consent")}
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                        disabled={submitting}
                        className="w-4 h-4 mt-0.5 accent-[#FF6B2B] shrink-0"
                      />
                      <span>
                        I confirm I am 18 or older, the details above are
                        accurate, and I agree to The SP Food contacting me about
                        this application.
                      </span>
                    </label>
                    {fieldErrors.consent && (
                      <p id="consent-error" className={errorTextClass}>
                        {fieldErrors.consent}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="notes" className={labelClass}>
                    Additional Details (Optional)
                  </label>
                  <textarea
                    id="notes"
                    rows={3}
                    maxLength={500}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={submitting}
                    placeholder="Previous delivery apps worked with, preferred start date..."
                    className={inputClass}
                  />
                  <p className={`${hintClass} text-right`}>
                    {notes.length}/500
                  </p>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 bg-red-500/10 border border-red-400/30 rounded-xl px-3.5 py-3 text-xs font-semibold text-red-200"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#FF6B2B] hover:bg-[#ff5714] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold px-7 py-3 rounded-full shadow-lg shadow-[#FF6B2B]/25 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD43B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#242934]"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  {submitting ? "Submitting application…" : "Submit application"}
                </button>
              </form>
            )}
          </section>

          {/* Sidebar */}
          <aside className="space-y-6">
            <div className="bg-[#242934] border border-white/15 rounded-3xl p-6 shadow-xl space-y-3">
              <h2 className="text-base font-bold text-[#FFD43B]">
                Rider requirements
              </h2>
              <ul className="space-y-2">
                {REQUIREMENTS.map((r) => (
                  <li
                    key={r}
                    className="flex items-start gap-2 text-xs text-slate-200 leading-relaxed"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    {r}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[#242934] border border-white/15 rounded-3xl p-6 shadow-xl flex flex-col space-y-6">
              <div className="space-y-4">
                <h2 className="text-base font-bold text-[#FFD43B]">
                  Direct recruitment contact
                </h2>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Prefer to reach our Faisalabad hiring desk directly? Use the
                  details below:
                </p>

                <div className="space-y-3 text-xs">
                  <a
                    href="mailto:info@thespfood.pk?subject=Rider%20Application%20-%20The%20SP%20Food"
                    className="flex items-start gap-3 bg-[#2E3442] hover:border-[#FFD43B] border border-white/15 rounded-2xl p-3.5 transition-colors"
                  >
                    <Mail className="w-4 h-4 text-[#FFD43B] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="text-[11px] text-slate-300 block">
                        Careers &amp; Onboarding Email
                      </span>
                      <span className="font-bold text-white break-all">
                        info@thespfood.pk
                      </span>
                    </div>
                  </a>

                  <a
                    href="tel:+923328600449"
                    className="flex items-start gap-3 bg-[#2E3442] hover:border-[#FFD43B] border border-white/15 rounded-2xl p-3.5 transition-colors"
                  >
                    <Phone className="w-4 h-4 text-[#FF8A50] shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[11px] text-slate-300 block">
                        Faisalabad Hiring Helpline
                      </span>
                      <span className="font-bold text-white">
                        +92 332 860 0449
                      </span>
                    </div>
                  </a>

                  <div className="flex items-start gap-3 bg-[#2E3442] border border-white/15 rounded-2xl p-3.5">
                    <MapPin className="w-4 h-4 text-[#FF8A50] shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[11px] text-slate-300 block">
                        Faisalabad Operations Hub
                      </span>
                      <span className="font-semibold text-white">
                        D Ground &amp; People&apos;s Colony No. 1, Faisalabad
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 bg-[#2E3442] border border-white/15 rounded-2xl p-3.5">
                    <Clock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[11px] text-slate-300 block">
                        Walk-in &amp; Call Hours
                      </span>
                      <span className="font-semibold text-white">
                        Daily: 12:00 PM – 2:00 AM
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-white/15 pt-4 text-[11px] text-slate-300">
                Already an approved SP Food rider?{" "}
                <Link
                  href="/rider"
                  className="text-[#FFD43B] font-bold hover:underline"
                >
                  Open Rider Portal →
                </Link>
              </div>
            </div>
          </aside>
        </div>

        {/* FAQ */}
        <section aria-labelledby="faq-heading" className="space-y-4">
          <h2 id="faq-heading" className="text-lg font-bold text-white">
            Frequently asked questions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {FAQS.map((item) => (
              <details
                key={item.q}
                className="group bg-[#242934] border border-white/15 rounded-2xl p-4 open:border-[#FFD43B]/50"
              >
                <summary className="flex items-center justify-between gap-3 cursor-pointer list-none text-sm font-bold text-white [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <ChevronDown className="w-4 h-4 text-[#FFD43B] shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="text-xs text-slate-300 leading-relaxed mt-3">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/15 py-5 text-center text-[11px] text-slate-400">
        © {year ?? ""} The SP Food, Faisalabad. All rights reserved.
      </footer>

      {/* Success popup */}
      {showSuccessModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => setShowSuccessModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="success-title"
            aria-describedby="success-desc"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-[#242934] border border-white/15 rounded-3xl p-7 shadow-2xl text-center space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowSuccessModal(false)}
              aria-label="Close"
              className="absolute top-4 right-4 w-8 h-8 inline-flex items-center justify-center rounded-full bg-[#2E3442] hover:bg-white/15 border border-white/15 transition-colors"
            >
              <X className="w-4 h-4 text-slate-200" />
            </button>

            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-400/15 border border-emerald-400/40 flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9 text-emerald-400" />
            </div>

            <h2 id="success-title" className="text-xl font-extrabold text-white">
              Thank you for applying!
            </h2>
            <p className="text-sm font-semibold text-emerald-400 -mt-2">
              Your application was submitted successfully.
            </p>

            <p
              id="success-desc"
              className="text-xs sm:text-sm text-slate-200 leading-relaxed"
            >
              Thank you, <strong>{fullName.trim()}</strong>. Our Faisalabad
              onboarding team will call you on{" "}
              <span className="text-[#FFD43B] font-semibold">{phone}</span>{" "}
              within 24 hours.
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
              <button
                ref={modalButtonRef}
                type="button"
                onClick={() => setShowSuccessModal(false)}
                className="inline-flex items-center justify-center bg-[#FF6B2B] hover:bg-[#ff5714] text-white text-xs font-bold px-6 py-3 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD43B]"
              >
                Done
              </button>
              <Link
                href="/"
                className="inline-flex items-center justify-center bg-[#2E3442] hover:bg-white/15 border border-white/15 text-white text-xs font-bold px-6 py-3 rounded-full transition-colors"
              >
                Back to Storefront
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}