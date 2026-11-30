// app/careers/page.tsx
"use client";

import { useState } from "react";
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
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { FAISALABAD_AREAS } from "@/data/areas";

export default function RiderCareersPage() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cnic, setCnic] = useState("");
  const [preferredZone, setPreferredZone] = useState(
    FAISALABAD_AREAS[0] || "D Ground"
  );
  const [vehicleType, setVehicleType] = useState("Motorcycle (70cc / 125cc)");
  const [shiftPreference, setShiftPreference] = useState(
    "Full Day (12:00 PM – 12:00 AM)"
  );
  const [hasLicense, setHasLicense] = useState(true);
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase.from("rider_applications").insert({
        user_id: user?.id ?? null,
        full_name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim().toLowerCase(),
        cnic: cnic.trim() || null,
        preferred_zone: preferredZone,
        vehicle_type: vehicleType,
        has_license: hasLicense,
        shift_preference: shiftPreference,
        notes: notes.trim() || null,
      });

      if (error) {
        setErrorMsg(error.message);
      } else {
        setSubmitted(true);
      }
    } catch {
      setErrorMsg("Something went wrong. Please try again or email us directly.");
    } finally {
      setSubmitting(false);
    }
  };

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
        {/* Hero Banner */}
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

          {/* Perks Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
            <div className="bg-[#2E3442] border border-white/10 rounded-2xl p-4 flex items-start gap-3">
              <Wallet className="w-5 h-5 text-[#FFD43B] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs font-bold text-white">
                  Fast Weekly &amp; Daily Payouts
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

        {/* Form + Direct Contact Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Application Form (2 cols) */}
          <section className="lg:col-span-2 bg-[#242934] border border-white/15 rounded-3xl p-6 sm:p-8 shadow-xl">
            {submitted ? (
              <div className="py-10 text-center space-y-4">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
                <h2 className="text-xl font-bold text-white">
                  Rider Application Received!
                </h2>
                <p className="text-xs sm:text-sm text-slate-200 max-w-md mx-auto leading-relaxed">
                  Thank you, <strong>{fullName}</strong>. Our Faisalabad rider
                  onboarding team will contact you via phone or email at{" "}
                  <span className="text-[#FFD43B]">{email}</span> within 24
                  hours.
                </p>
                <div className="pt-2">
                  <Link
                    href="/"
                    className="inline-block bg-[#FF6B2B] hover:bg-[#ff5714] text-white text-xs font-bold px-6 py-3 rounded-full"
                  >
                    Return to Home
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="border-b border-white/15 pb-3">
                  <h2 className="text-lg font-bold text-white">
                    Apply to Become a Rider
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Fill in your details below and our dispatch team will reach
                    out.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-white mb-1.5">
                      Full Name *
                    </label>
                    <input
                      required
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Muhammad Bilal"
                      className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none focus:border-[#FFD43B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white mb-1.5">
                      Mobile / WhatsApp Number *
                    </label>
                    <input
                      required
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 0300 1234567"
                      className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none focus:border-[#FFD43B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-white mb-1.5">
                      Email Address *
                    </label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none focus:border-[#FFD43B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white mb-1.5">
                      CNIC Number (Optional)
                    </label>
                    <input
                      type="text"
                      value={cnic}
                      onChange={(e) => setCnic(e.target.value)}
                      placeholder="33100-XXXXXXX-X"
                      className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none focus:border-[#FFD43B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-white mb-1.5">
                      Preferred Faisalabad Zone *
                    </label>
                    <select
                      value={preferredZone}
                      onChange={(e) => setPreferredZone(e.target.value)}
                      className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FFD43B]"
                    >
                      {FAISALABAD_AREAS.map((area) => (
                        <option key={area} value={area} className="bg-[#242934]">
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white mb-1.5">
                      Vehicle Type *
                    </label>
                    <select
                      value={vehicleType}
                      onChange={(e) => setVehicleType(e.target.value)}
                      className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FFD43B]"
                    >
                      <option value="Motorcycle (70cc / 125cc)" className="bg-[#242934]">
                        Motorcycle (70cc / 125cc)
                      </option>
                      <option value="Electric Bike / Scooter" className="bg-[#242934]">
                        Electric Bike / Scooter
                      </option>
                      <option value="Bicycle" className="bg-[#242934]">
                        Bicycle
                      </option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="block text-xs font-semibold text-white mb-1.5">
                      Preferred Shift
                    </label>
                    <select
                      value={shiftPreference}
                      onChange={(e) => setShiftPreference(e.target.value)}
                      className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FFD43B]"
                    >
                      <option value="Full Day (12:00 PM – 12:00 AM)" className="bg-[#242934]">
                        Full Day (12:00 PM – 12:00 AM)
                      </option>
                      <option value="Lunch & Evening (12:00 PM – 8:00 PM)" className="bg-[#242934]">
                        Lunch &amp; Evening (12:00 PM – 8:00 PM)
                      </option>
                      <option value="Night Shift (6:00 PM – 2:00 AM)" className="bg-[#242934]">
                        Night Shift (6:00 PM – 2:00 AM)
                      </option>
                    </select>
                  </div>

                  <label className="flex items-center gap-2.5 text-xs font-medium text-slate-100 pt-5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasLicense}
                      onChange={(e) => setHasLicense(e.target.checked)}
                      className="w-4 h-4 accent-[#FF6B2B]"
                    />
                    I have a valid motorcycle driving license &amp; smartphone
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-white mb-1.5">
                    Additional Details (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Previous delivery experience or preferred start date..."
                    className="w-full bg-[#2E3442] border border-white/20 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-400 outline-none focus:border-[#FFD43B]"
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs font-bold text-red-300">{errorMsg}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#FF6B2B] hover:bg-[#ff5714] disabled:opacity-50 text-white text-sm font-bold px-7 py-3 rounded-full shadow-lg shadow-[#FF6B2B]/25 transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? "Submitting Application..." : "Submit Rider Application"}
                </button>
              </form>
            )}
          </section>

          {/* Direct Contact & Recruitment Office Card (1 col) */}
          <aside className="bg-[#242934] border border-white/15 rounded-3xl p-6 shadow-xl flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[#FFD43B]">
                Direct Recruitment Contact
              </h2>
              <p className="text-xs text-slate-200 leading-relaxed">
                Prefer to reach our Faisalabad hiring desk directly by email or
                phone? Contact us using the details below:
              </p>

              <div className="space-y-3 text-xs">
                <a
                  href="mailto:info@thespfood.pk?subject=Rider%20Application%20-%20The%20SP%20Food"
                  className="flex items-start gap-3 bg-[#2E3442] hover:border-[#FFD43B] border border-white/15 rounded-2xl p-3.5 transition-colors"
                >
                  <Mail className="w-4 h-4 text-[#FFD43B] shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[11px] text-slate-300 block">
                      Careers &amp; Onboarding Email
                    </span>
                    <span className="font-bold text-white">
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
          </aside>
        </div>
      </main>
    </div>
  );
}