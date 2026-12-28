// app/partner/page.tsx
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Store,
  User,
  Phone,
  Mail,
  MapPin,
  Clock,
  Tag,
  Upload,
  CheckCircle2,
  Sparkles,
  Flame,
  ShieldCheck,
  MessageCircle,
  ChefHat,
  TrendingUp,
  Pencil,
  AlertTriangle,
  Bike,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const PHASE_ONE_ZONES = [
  "Satiana Road",
  "Madina Town",
  "People's Colony 1",
  "People's Colony 2",
  "Samnabad",
  "D Ground",
  "Canal Road",
  "Kohinoor",
];

const CUISINE_OPTIONS = [
  "Burgers & Fast Food",
  "Desi & Karahi",
  "Pizza",
  "Biryani & Pulao",
  "BBQ & Tikka",
  "Chai & Paratha",
  "Chinese & Continental",
  "Desserts & Shakes",
];

// Removes apostrophes and "No." so every spelling of a zone matches
function normalizeZone(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\bno\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isPhaseOneZone(inputArea: string): boolean {
  const normalized = ` ${normalizeZone(inputArea)} `;

  const aliases = [
    ...PHASE_ONE_ZONES,
    "satyana road",
    "satiana",
    "pc 1",
    "pc 2",
  ];

  return aliases.some((alias) =>
    normalized.includes(` ${normalizeZone(alias)} `)
  );
}

const DELIVERY_OPTIONS = [
  {
    value: "spfood",
    title: "Use The SP Food riders",
    text: "Our thespfood.pk riders pick up and deliver your orders.",
  },
  {
    value: "own",
    title: "We have our own riders",
    text: "Your restaurant delivers its own orders.",
  },
];

async function compressImageFile(file: File): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const maxWidth = 900;
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => resolve(blob || file), "image/jpeg", 0.82);
    };
    img.src = url;
  });
}

export default function PartnerApplicationPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [area, setArea] = useState("Satiana Road");
  const [address, setAddress] = useState("");
  const [deliveryMode, setDeliveryMode] = useState("spfood");
  const [cuisine, setCuisine] = useState("Burgers & Fast Food");
  const [deliveryTime, setDeliveryTime] = useState("25-35 min");
  const [discountInput, setDiscountInput] = useState("0");
  const [dealBanner, setDealBanner] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedComingSoon, setSubmittedComingSoon] = useState(false);
  const [error, setError] = useState("");
  const [emailExistsAlert, setEmailExistsAlert] = useState("");
  const [showDuplicatePopup, setShowDuplicatePopup] = useState(false);
  const [emailWarning, setEmailWarning] = useState("");

  const zoneActiveInPhaseOne = isPhaseOneZone(area);

  useEffect(() => {
    const prefillUser = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;
      setUserId(user.id);
      if (user.email) setOwnerEmail(user.email);

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", user.id)
        .single();

      if (profile?.full_name) setOwnerName(profile.full_name);
      if (profile?.phone) setOwnerPhone(profile.phone);
    };

    prefillUser();
  }, []);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");

    try {
      const compressed = await compressImageFile(file);
      const supabase = createClient();
      const filePath = `partner-uploads/${Date.now()}-${file.name.replace(
        /\s+/g,
        "-"
      )}`;

      const { error: uploadErr } = await supabase.storage
        .from("food-images")
        .upload(filePath, compressed, { contentType: "image/jpeg" });

      if (uploadErr) {
        setError(`Photo upload failed: ${uploadErr.message}`);
      } else {
        const { data } = supabase.storage
          .from("food-images")
          .getPublicUrl(filePath);
        setImageUrl(data.publicUrl);
      }
    } finally {
      setUploading(false);
    }
  };

  const showDuplicate = (message: string) => {
    setEmailExistsAlert(message);
    setShowDuplicatePopup(true);
    setSubmitting(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setEmailExistsAlert("");
    setEmailWarning("");

    const parsedDiscount = Math.min(
      70,
      Math.max(0, Number.parseInt(discountInput, 10) || 0)
    );
    const cleanRestaurantName = restaurantName.trim();
    const cleanOwnerName = ownerName.trim();
    const cleanOwnerPhone = ownerPhone.trim();
    const cleanOwnerEmail = ownerEmail.trim().toLowerCase();
    const cleanArea = area.trim();
    const cleanAddress = address.trim().replace(/\s+/g, " ");
    const cleanCuisine = cuisine.trim();
    const cleanDeliveryTime = deliveryTime.trim();
    const cleanDealBanner = dealBanner.trim() || null;
    const cleanDescription = description.trim() || null;
    const cleanImageUrl = imageUrl.trim() || null;
    const inPhaseOne = isPhaseOneZone(cleanArea);
    const initialStatus = inPhaseOne ? "pending" : "coming_soon";

    if (cleanOwnerPhone.replace(/\D/g, "").length < 10) {
      setError("Enter a full phone number, e.g. 0300 1234567.");
      setSubmitting(false);
      return;
    }

    if (cleanAddress.length < 10) {
      setError(
        "Enter the complete address: shop number, street and nearest landmark."
      );
      setSubmitting(false);
      return;
    }

    const supabase = createClient();

    // 1. Check email, phone and restaurant location for duplicates
    const { data: found, error: checkErr } = await supabase.rpc(
      "check_partner_duplicate",
      {
        p_email: cleanOwnerEmail,
        p_phone: cleanOwnerPhone,
        p_name: cleanRestaurantName,
        p_area: cleanArea,
        p_address: cleanAddress,
      }
    );

    if (checkErr) {
      setError(`We could not check your details: ${checkErr.message}`);
      setSubmitting(false);
      return;
    }

    const matches = (found as string[] | null) ?? [];
    if (matches.length > 0) {
      const labels: Record<string, string> = {
        email: `email address (${cleanOwnerEmail})`,
        phone: `phone number (${cleanOwnerPhone})`,
        restaurant: `restaurant name at this location (${cleanRestaurantName})`,
      };
      showDuplicate(
        `Already registered: ${matches
          .map((m) => labels[m] ?? m)
          .join(", ")}. Your application was not submitted. Please sign in or contact Faisalabad support if you need help.`
      );
      return;
    }

    // 2. Insert new partner application
    const { error: insertErr } = await supabase
      .from("partner_requests")
      .insert({
        user_id: userId,
        restaurant_name: cleanRestaurantName,
        owner_name: cleanOwnerName,
        owner_phone: cleanOwnerPhone,
        owner_email: cleanOwnerEmail,
        area: cleanArea,
        address: cleanAddress,
        delivery_mode: deliveryMode,
        cuisine: cleanCuisine,
        delivery_time: cleanDeliveryTime,
        discount_percent: parsedDiscount,
        deal_banner: cleanDealBanner,
        description: cleanDescription,
        image_url: cleanImageUrl,
        status: initialStatus,
      });

    if (insertErr) {
      if (
        insertErr.code === "23505" ||
        insertErr.message.toLowerCase().includes("duplicate") ||
        insertErr.message.toLowerCase().includes("unique")
      ) {
        showDuplicate(
          `An account or application is already created with these details. Please sign in to access your Kitchen Portal.`
        );
      } else {
        setError(insertErr.message);
        setSubmitting(false);
      }
      return;
    }

    // 3. Invoke Edge Function to email both Admin and Restaurant Applicant
    const { error: fnError } = await supabase.functions.invoke(
      "notify-partner-application",
      {
        body: {
          record: {
            restaurant_name: cleanRestaurantName,
            owner_name: cleanOwnerName,
            owner_phone: cleanOwnerPhone,
            owner_email: cleanOwnerEmail,
            area: cleanArea,
            address: cleanAddress,
            delivery_mode: deliveryMode,
            cuisine: cleanCuisine,
            delivery_time: cleanDeliveryTime,
            discount_percent: parsedDiscount,
            deal_banner: cleanDealBanner,
            description: cleanDescription,
            image_url: cleanImageUrl,
            status: initialStatus,
          },
        },
      }
    );

    if (fnError) {
      console.error("Edge Function notify-partner-application failed:", fnError);
      setEmailWarning(
        "Your application was saved in our database, but the automated confirmation email could not be sent right now."
      );
    }

    // 4. Send an instant OneSignal push notification to Super Admins
    fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: "admin",
        title: inPhaseOne
          ? "New Kitchen Partner Application"
          : "Expansion Zone Waitlist Lead",
        message: `${cleanRestaurantName} (${cleanArea}) applied by ${cleanOwnerName}.`,
        url: "https://www.thespfood.pk/super-admin",
      }),
    }).catch(() => {});

    setDiscountInput(String(parsedDiscount));
    setSubmittedComingSoon(!inPhaseOne);
    setSubmitting(false);
    setSubmitted(true);
  };

  if (submitted) {
    const whatsappMessage = encodeURIComponent(
      `Salam The SP Food Team! ${
        submittedComingSoon ? "Expansion zone" : "Phase-1"
      } kitchen application:\n• Restaurant: ${restaurantName} (${area}, Faisalabad)\n• Address: ${address}\n• Delivery: ${
        deliveryMode === "own" ? "Own riders" : "SP Food riders"
      }\n• Owner: ${ownerName}\n• WhatsApp: ${ownerPhone}\n• Email: ${ownerEmail}`
    );

    return (
      <div className="min-h-screen bg-[#FAF7F2] text-zinc-900 flex items-center justify-center px-4 py-12 tracking-[0.01em]">
        <div className="max-w-lg w-full bg-white border border-stone-200 rounded-2xl p-7 sm:p-8 text-center space-y-5 shadow-sm">
          <div
            className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto border ${
              submittedComingSoon
                ? "bg-amber-50 border-amber-300"
                : "bg-emerald-50 border-emerald-300"
            }`}
          >
            {submittedComingSoon ? (
              <Clock className="w-10 h-10 text-amber-700" />
            ) : (
              <CheckCircle2 className="w-10 h-10 text-emerald-700" />
            )}
          </div>

          <div className="space-y-2">
            <span
              className={`inline-block text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full ${
                submittedComingSoon
                  ? "bg-amber-100 text-amber-900 border border-amber-300"
                  : "bg-emerald-100 text-emerald-900 border border-emerald-300"
              }`}
            >
              {submittedComingSoon
                ? "Coming Soon to Your Area"
                : "Phase-1 Application Submitted"}
            </span>

            <h1 className="text-2xl font-extrabold text-zinc-900">
              {submittedComingSoon
                ? `We're Coming Soon to ${area}!`
                : "Kitchen Application Received!"}
            </h1>

            <p className="text-sm text-zinc-600 leading-relaxed">
              {submittedComingSoon ? (
                <>
                  Thank you, <strong className="text-zinc-900">{ownerName}</strong>.
                  We are currently launching delivery in{" "}
                  <strong className="text-zinc-900">
                    Satiana Road, Madina Town, People&apos;s Colony 1 &amp; 2,
                    Samnabad, D Ground, Canal Road &amp; Kohinoor
                  </strong>
                  . We&apos;ve saved{" "}
                  <strong className="text-[#D94E1F]">{restaurantName}</strong> (
                  {area}) on our priority expansion list and will notify you as
                  soon as riders reach your zone.
                </>
              ) : (
                <>
                  Thank you, <strong className="text-zinc-900">{ownerName}</strong>.
                  Our Faisalabad onboarding team will verify{" "}
                  <strong className="text-[#D94E1F]">{restaurantName}</strong> (
                  {area}) and activate your Restaurant Kitchen Studio shortly.
                </>
              )}
            </p>
          </div>

          {emailWarning && (
            <div className="bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold px-4 py-2.5 rounded-xl text-left">
              {emailWarning}
            </div>
          )}

          <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-4 text-left text-xs text-zinc-700 space-y-2">
            <p>
              Owner Login Email:{" "}
              <span className="text-[#D94E1F] font-extrabold">
                {ownerEmail}
              </span>
            </p>
            <p className="leading-relaxed">
              Make sure you have registered an account with this exact email on{" "}
              <Link
                href="/login"
                className="text-[#D94E1F] font-bold underline hover:text-[#BD3F14]"
              >
                Sign In / Register
              </Link>{" "}
              so you can access{" "}
              <strong className="text-zinc-900">/owner</strong> once your zone
              is active and approved.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
            <a
              href={`https://wa.me/923328600449?text=${whatsappMessage}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold px-5 py-3 rounded-full transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Fast-Track on WhatsApp
            </a>

            <button
              type="button"
              onClick={() => {
                setError("");
                setEmailExistsAlert("");
                setSubmitted(false);
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-zinc-900 text-sm font-bold px-5 py-3 rounded-full transition-colors cursor-pointer"
            >
              <Pencil className="w-4 h-4 text-[#D94E1F]" />
              Edit Application
            </button>

            <Link
              href="/"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#D94E1F] hover:bg-[#BD3F14] text-white text-sm font-bold px-6 py-3 rounded-full transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Go Back to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-zinc-900 pb-16 tracking-[0.01em] antialiased">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/90 shadow-2xs">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="bg-[#F3EFE6] border border-stone-300 p-2 rounded-full text-zinc-900 hover:border-[#D94E1F] transition-colors shrink-0"
              title="Go Back to Storefront"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <Link href="/" className="flex items-center gap-2.5">
              <img
                src="/logo.png?v=3"
                alt="The SP Food"
                className="w-11 h-11 rounded-full object-cover border-2 border-[#D94E1F] shrink-0"
              />
              <div className="leading-tight">
                <span className="font-extrabold text-base sm:text-lg text-zinc-900 block">
                  The SP Food
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#D94E1F] block">
                  Partner Onboarding
                </span>
              </div>
            </Link>
          </div>

          <Link
            href="/owner"
            className="text-xs font-bold bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 px-4 py-2 rounded-full text-zinc-900 transition-colors shrink-0"
          >
            Kitchen Portal
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-7 space-y-6">
        {/* Hero Pitch */}
        <section className="bg-white border border-stone-200/90 rounded-2xl p-6 sm:p-7 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-white bg-[#D94E1F] px-3 py-1 rounded-full">
              <Flame className="w-3.5 h-3.5" /> Faisalabad Kitchen Partner Program
            </span>
            <span className="text-xs font-bold text-emerald-700">
              Free Menu Setup &amp; Listing
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 leading-snug">
            List Your Restaurant on{" "}
            <span className="text-[#D94E1F]">The SP Food</span>
          </h1>

          <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed max-w-2xl">
            Phase-1 active delivery covers{" "}
            <strong className="text-zinc-900">
              Satiana Road, Madina Town, People&apos;s Colony 1 &amp; 2,
              Samnabad, D Ground, Canal Road, and Kohinoor
            </strong>
            . Restaurants in other Faisalabad areas are added to our priority
            expansion queue (&ldquo;Coming Soon&rdquo;).
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-3.5 flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-zinc-900">
                  100% Menu Price Protection
                </p>
                <p className="text-[11px] text-zinc-600 mt-0.5">
                  Zero deduction from your dish prices for SP Spin rewards.
                </p>
              </div>
            </div>

            <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-3.5 flex items-start gap-2.5">
              <ChefHat className="w-5 h-5 text-[#D94E1F] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-zinc-900">
                  Live Kitchen Dashboard
                </p>
                <p className="text-[11px] text-zinc-600 mt-0.5">
                  Instant order alerts, item availability toggles &amp; deals.
                </p>
              </div>
            </div>

            <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-3.5 flex items-start gap-2.5">
              <TrendingUp className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-zinc-900">
                  Local Rider Fleet
                </p>
                <p className="text-[11px] text-zinc-600 mt-0.5">
                  Fast zone-based dispatch so food arrives hot.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Application Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-stone-200/90 rounded-2xl p-6 sm:p-7 space-y-6 shadow-2xs"
        >
          {/* Step 1: Owner Contact Info */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-zinc-900 border-b border-stone-200 pb-2.5 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#D94E1F] text-white text-xs font-extrabold inline-flex items-center justify-center">
                1
              </span>
              Owner / Manager Contact Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                  Owner Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#D94E1F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g. Bilal Ahmed"
                    className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                  Phone / WhatsApp *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#D94E1F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type="tel"
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                    placeholder="0300-1234567"
                    className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                  Login Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#D94E1F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type="email"
                    value={ownerEmail}
                    onChange={(e) => {
                      setOwnerEmail(e.target.value);
                      if (emailExistsAlert) setEmailExistsAlert("");
                    }}
                    placeholder="kitchen@example.com"
                    className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Step 2: Kitchen & Storefront Details */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-zinc-900 border-b border-stone-200 pb-2.5 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#D94E1F] text-white text-xs font-extrabold inline-flex items-center justify-center">
                2
              </span>
              Kitchen &amp; Storefront Profile
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                  Restaurant Name *
                </label>
                <div className="relative">
                  <Store className="w-4 h-4 text-[#D94E1F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type="text"
                    value={restaurantName}
                    onChange={(e) => setRestaurantName(e.target.value)}
                    placeholder="e.g. Butt Biryani or Lyallpur Grill"
                    className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                  Primary Cuisine *
                </label>
                <input
                  required
                  list="sp-cuisine-list"
                  type="text"
                  value={cuisine}
                  onChange={(e) => setCuisine(e.target.value)}
                  placeholder="Burgers, Pizza, Desi BBQ, Biryani"
                  className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                />
                <datalist id="sp-cuisine-list">
                  {CUISINE_OPTIONS.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Custom Restaurant Area + Phase-1 Quick-Pick Chips */}
            <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-zinc-900">
                  Restaurant Area / Location in Faisalabad *
                </label>
                {area.trim() && (
                  <span
                    className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                      zoneActiveInPhaseOne
                        ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                        : "bg-amber-100 text-amber-900 border-amber-300"
                    }`}
                  >
                    {zoneActiveInPhaseOne
                      ? "Phase-1 Active Zone"
                      : "Coming Soon Zone"}
                  </span>
                )}
              </div>

              <div className="relative">
                <MapPin className="w-4 h-4 text-[#D94E1F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Type your area (e.g. Satiana Road, Madina Town, Gulberg, Sargodha Road...)"
                  className="w-full bg-white border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm font-medium text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {PHASE_ONE_ZONES.map((zone) => {
                  const selected =
                    area.trim().toLowerCase() === zone.toLowerCase();
                  return (
                    <button
                      key={zone}
                      type="button"
                      onClick={() => setArea(zone)}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#D94E1F] text-white border-[#D94E1F]"
                          : "bg-white hover:bg-[#F3EFE6] text-zinc-700 border-stone-300"
                      }`}
                    >
                      {zone}
                    </button>
                  );
                })}
              </div>

              {area.trim() && !zoneActiveInPhaseOne && (
                <p className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  We are currently delivering in Satiana Road, Madina Town,
                  People&apos;s Colony 1 &amp; 2, Samnabad, D Ground, Canal Road,
                  and Kohinoor. We are coming soon to{" "}
                  <strong>{area.trim()}</strong>—you can still submit your
                  application to join our expansion list.
                </p>
              )}

              {/* Complete street address */}
              <div>
                <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                  Complete Address *
                </label>
                <textarea
                  required
                  rows={2}
                  maxLength={250}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Shop no., street, block, nearest landmark. e.g. Shop 12, Main Bazar, near Allied Bank"
                  className="w-full bg-white border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                />
              </div>
            </div>

            {/* Who delivers the orders */}
            <fieldset className="space-y-2">
              <legend className="text-xs font-bold text-zinc-900 mb-1.5 flex items-center gap-1.5">
                <Bike className="w-4 h-4 text-[#D94E1F]" />
                Who will deliver your orders? *
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DELIVERY_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className={`cursor-pointer flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                      deliveryMode === option.value
                        ? "bg-orange-50 border-[#D94E1F]"
                        : "bg-[#FAF7F2] border-stone-300 hover:border-[#D94E1F]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="delivery_mode"
                      value={option.value}
                      checked={deliveryMode === option.value}
                      onChange={() => setDeliveryMode(option.value)}
                      className="mt-0.5 accent-[#D94E1F]"
                    />
                    <span>
                      <span className="block text-xs font-bold text-zinc-900">
                        {option.title}
                      </span>
                      <span className="block text-[11px] text-zinc-600 mt-0.5">
                        {option.text}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                  Avg. Prep &amp; Delivery Time
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-[#D94E1F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={deliveryTime}
                    onChange={(e) => setDeliveryTime(e.target.value)}
                    placeholder="25-35 min"
                    className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                  Launch Discount (%)
                </label>
                <div className="relative">
                  <Tag className="w-4 h-4 text-[#D94E1F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={70}
                    step={1}
                    value={discountInput}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    onBlur={() => {
                      const cleaned = Math.min(
                        70,
                        Math.max(0, Number.parseInt(discountInput, 10) || 0)
                      );
                      setDiscountInput(String(cleaned));
                    }}
                    placeholder="0"
                    className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm font-semibold text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                  Special Opening Deal (Optional)
                </label>
                <input
                  type="text"
                  value={dealBanner}
                  onChange={(e) => setDealBanner(e.target.value)}
                  placeholder="e.g. Free 500ml drink on Rs. 1,000+"
                  className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                />
              </div>
            </div>

            {/* Cover Image Upload or URL */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-zinc-900">
                Restaurant Cover Banner (Upload Photo or Paste URL)
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <label className="cursor-pointer inline-flex items-center justify-center gap-2 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-900 px-4 py-2.5 rounded-xl shrink-0 transition-colors">
                  <Upload className="w-4 h-4 text-[#D94E1F]" />
                  {uploading ? "Compressing & Uploading..." : "Upload Cover Photo"}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Or paste cover image URL..."
                  className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl px-3.5 py-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                />
              </div>
              <p className="text-[11px] text-zinc-600 leading-relaxed">
                <strong className="text-zinc-900">Best fit size:</strong>{" "}
                <strong className="text-zinc-900">1200 × 675 px</strong> (16:9
                landscape; minimum{" "}
                <strong className="text-zinc-900">900 × 500 px</strong>) in JPG
                or WebP under 2 MB. Uploaded photos are automatically optimized
                to 900 px width to fit storefront cards cleanly without
                stretching.
              </p>
              {imageUrl && (
                <div className="h-36 w-full rounded-xl overflow-hidden border border-stone-200 bg-[#F3EFE6]">
                  <img
                    src={imageUrl}
                    alt="Cover preview"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                Kitchen Bio &amp; Signature Dishes
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell Faisalabad foodies about your specialties, hygiene standards, and best-selling platters..."
                className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl px-4 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
              />
            </div>
          </div>

          {emailExistsAlert && (
            <div className="bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold px-4 py-3.5 rounded-xl flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#D94E1F] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p>{emailExistsAlert}</p>
                <div className="flex flex-wrap gap-3 pt-0.5">
                  <Link
                    href="/login"
                    className="text-[#D94E1F] underline font-extrabold hover:text-[#BD3F14]"
                  >
                    Sign In to Existing Account →
                  </Link>
                  <Link
                    href="/owner"
                    className="text-zinc-900 underline font-extrabold hover:text-[#D94E1F]"
                  >
                    Open Kitchen Portal →
                  </Link>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold px-4 py-3 rounded-xl">
              {error}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-stone-200">
            <p className="text-xs text-zinc-600 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#D94E1F] shrink-0" />
              Phase-1 applications are reviewed within 2 hours during operating
              hours.
            </p>
            <button
              type="submit"
              disabled={submitting || uploading}
              className="w-full sm:w-auto bg-[#D94E1F] hover:bg-[#BD3F14] disabled:opacity-50 text-white text-sm font-extrabold px-8 py-3.5 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              {submitting
                ? "Submitting Application..."
                : zoneActiveInPhaseOne
                ? "Submit Restaurant Application"
                : "Join Coming Soon Expansion List"}
            </button>
          </div>
        </form>
      </main>

      {/* Duplicate registration popup */}
      {showDuplicatePopup && emailExistsAlert && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-sm bg-white rounded-2xl p-6 space-y-4 text-center"
          >
            <AlertTriangle className="w-12 h-12 text-[#D94E1F] mx-auto" />
            <h2 className="text-lg font-extrabold text-zinc-900">
              Already Registered
            </h2>
            <p className="text-sm text-zinc-600">{emailExistsAlert}</p>
            <button
              type="button"
              autoFocus
              onClick={() => setShowDuplicatePopup(false)}
              className="w-full bg-[#D94E1F] hover:bg-[#BD3F14] text-white text-sm font-bold py-2.5 rounded-full cursor-pointer"
            >
              Check My Details
            </button>
          </div>
        </div>
      )}
    </div>
  );
}