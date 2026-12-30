// FILE: app/owner/page.tsx
"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Store,
  Clock,
  Tag,
  Sparkles,
  Upload,
  Save,
  CheckCircle2,
  UtensilsCrossed,
  Flame,
  LogOut,
  ShieldAlert,
  ChefHat,
  RefreshCw,
  MapPin,
  Phone,
  Bike,
  MessageCircle,
  Banknote,
  TrendingUp,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

// Set this to your SP Food support WhatsApp number (international format, no + or spaces)
const SUPPORT_WHATSAPP = "923137113242";

interface OwnerRestaurant {
  id: string;
  name: string;
  slug: string;
  cuisine: string;
  area: string;
  description: string | null;
  image_url: string | null;
  delivery_time: string;
  delivery_minutes: number;
  discount_percent: number;
  deal_banner?: string | null;
  promo_tag?: string | null;
  is_open?: boolean | null;
}

// Restaurants no longer receive the customer's phone or full address.
interface KitchenOrder {
  id: string;
  status:
    | "pending"
    | "preparing"
    | "ready"
    | "picked_up"
    | "delivered"
    | "cancelled"
    | string;
  customer_name: string | null; // first name only
  total_amount: number;
  created_at: string;
  restaurant_id: string;
  delivery_area?: string | null;
  rider_name?: string | null;
  rider_phone?: string | null;
  payment_method?: string | null;
  payment_status?: string | null;
  payment_reference?: string | null;
  delivery_fee?: number | null;
  order_items?: { quantity: number; price: number }[] | null;
}

// What the restaurant actually sold: food only, without the delivery fee
function foodAmount(o: KitchenOrder) {
  if (o.order_items?.length) {
    return o.order_items.reduce(
      (sum, i) => sum + Number(i.price) * i.quantity,
      0
    );
  }
  return Math.max(0, Number(o.total_amount || 0) - Number(o.delivery_fee || 0));
}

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

export default function OwnerPortalPage() {
  const router = useRouter();
  const [status, setStatus] = useState<
    "checking" | "authorized" | "unauthorized"
  >("checking");
  const [restaurant, setRestaurant] = useState<OwnerRestaurant | null>(null);
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [orderTab, setOrderTab] = useState<"active" | "all">("active");
  const [analyticsScope, setAnalyticsScope] = useState<"today" | "all">("all");
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [deliveryTime, setDeliveryTime] = useState("25-35 min");
  const [deliveryMins, setDeliveryMins] = useState(30);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [dealBanner, setDealBanner] = useState("");
  const [promoTag, setPromoTag] = useState("");
  const [isOpen, setIsOpen] = useState(true);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // New-order sound alert (works while this page is open)
  const [soundOn, setSoundOn] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const seenPendingRef = useRef<Set<string>>(new Set());

  const beep = useCallback(() => {
    const ctx = audioRef.current;
    if (!ctx) return;
    [0, 0.35, 0.7].forEach((delay) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = 880;
      osc.connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.2);
    });
  }, []);

  const enableSound = () => {
    audioRef.current = audioRef.current || new AudioContext();
    audioRef.current.resume();
    setSoundOn(true);
    beep();
  };

  useEffect(() => {
    const fresh = orders.filter(
      (o) => o.status === "pending" && !seenPendingRef.current.has(o.id)
    );
    fresh.forEach((o) => seenPendingRef.current.add(o.id));
    if (fresh.length > 0) beep();
  }, [orders, beep]);

  const loadKitchenOrders = useCallback(async (restaurantId?: string) => {
    const supabase = createClient();

    const coreCols =
      "id, status, customer_name, total_amount, created_at, restaurant_id";
    const fullCols = `${coreCols}, delivery_area, rider_name, rider_phone, payment_method, payment_status, payment_reference, delivery_fee, order_items ( quantity, price )`;

    let query = supabase
      .from("orders")
      .select(fullCols)
      .order("created_at", { ascending: false });

    if (restaurantId) {
      query = query.eq("restaurant_id", restaurantId);
    }

    // NOTE: `data` is intentionally typed as `any` here. The first query
    // (fullCols) and the fallback query (coreCols) select different sets of
    // columns, so Supabase infers two different row shapes for them. Without
    // this explicit `any`, TypeScript locks `data` to the first (wider) shape
    // and then rejects the fallback assignment, which only has the narrower
    // shape. We already cast the final result to KitchenOrder[] below, so
    // this loses no real type safety.
    let data: any;
    let error: { message: string } | null;

    const result = await query;
    data = result.data;
    error = result.error;

    if (error && error.message.includes("column")) {
      let fallbackQuery = supabase
        .from("orders")
        .select(coreCols)
        .order("created_at", { ascending: false });

      if (restaurantId) {
        fallbackQuery = fallbackQuery.eq("restaurant_id", restaurantId);
      }

      const fallbackRes = await fallbackQuery;
      data = fallbackRes.data;
      error = fallbackRes.error;
    }

    if (!error && data) {
      setOrders(data as unknown as KitchenOrder[]);
    }
  }, []);

  const loadOwnerStore = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setStatus("unauthorized");
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.role !== "owner" && profile?.role !== "admin") {
      setStatus("unauthorized");
      return;
    }

    const { data: rest } = await supabase
      .from("restaurants")
      .select("*")
      .eq("owner_id", user.id)
      .limit(1)
      .maybeSingle();

    const target = (rest as OwnerRestaurant | null) || null;
    if (!target && profile?.role !== "admin") {
      setStatus("unauthorized");
      return;
    }

    if (target) {
      setRestaurant(target);
      setName(target.name || "");
      setCuisine(target.cuisine || "");
      setDescription(target.description || "");
      setImageUrl(target.image_url || "");
      setDeliveryTime(target.delivery_time || "25-35 min");
      setDeliveryMins(target.delivery_minutes || 30);
      setDiscountPercent(target.discount_percent || 0);
      setDealBanner(target.deal_banner || "");
      setPromoTag(target.promo_tag || "");
      setIsOpen(target.is_open !== false);
      await loadKitchenOrders(target.id);
    } else {
      await loadKitchenOrders();
    }

    setStatus("authorized");
  }, [loadKitchenOrders]);

  useEffect(() => {
    loadOwnerStore();
  }, [loadOwnerStore]);

  useEffect(() => {
    if (status !== "authorized") return;

    const supabase = createClient();
    const channel = supabase
      .channel("owner-kitchen-orders")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => loadKitchenOrders(restaurant?.id)
      )
      .subscribe();

    // Backup in case live updates are not enabled for the orders table
    const poll = setInterval(() => loadKitchenOrders(restaurant?.id), 30000);

    return () => {
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [status, restaurant?.id, loadKitchenOrders]);

    const handleOrderStatusChange = async (
    orderId: string,
    nextStatus: "preparing" | "ready"
  ) => {
    setUpdatingOrderId(orderId);
    const supabase = createClient();
    const { error } = await supabase
      .from("orders")
      .update({ status: nextStatus })
      .eq("id", orderId);

    if (error) {
      alert(`Could not update order: ${error.message}`);
    } else if (nextStatus === "ready") {
      const area = orders.find((o) => o.id === orderId)?.delivery_area;
      try {
        const res = await fetch("/api/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role: "rider",
            title: "New pickup ready",
            message: `${restaurant?.name || "A restaurant"}${area ? ` to ${area}` : ""}. Open to accept.`,
            url: "/rider",
          }),
        });
        if (!res.ok) console.error("Rider alert failed:", await res.text());
      } catch (err) {
        console.error("Rider alert failed:", err);
      }
    }

    await loadKitchenOrders(restaurant?.id);
    setUpdatingOrderId(null);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMessage("");

    try {
      const compressed = await compressImageFile(file);
      const supabase = createClient();
      const filePath = `restaurants/${Date.now()}-${file.name.replace(
        /\s+/g,
        "-"
      )}`;

      const { error: uploadError } = await supabase.storage
        .from("food-images")
        .upload(filePath, compressed, { contentType: "image/jpeg" });

      if (uploadError) {
        setMessage(`Upload error: ${uploadError.message}`);
      } else {
        const { data } = supabase.storage
          .from("food-images")
          .getPublicUrl(filePath);
        setImageUrl(data.publicUrl);
        setMessage("Cover image uploaded!");
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant) return;
    setSaving(true);
    setMessage("");

    const supabase = createClient();
    const { error } = await supabase
      .from("restaurants")
      .update({
        name: name.trim(),
        cuisine: cuisine.trim(),
        description: description.trim() || null,
        image_url: imageUrl.trim() || null,
        delivery_time: deliveryTime.trim(),
        delivery_minutes: Number(deliveryMins) || 30,
        discount_percent: Number(discountPercent) || 0,
        deal_banner: dealBanner.trim() || null,
        promo_tag: promoTag.trim() || null,
        is_open: isOpen,
      })
      .eq("id", restaurant.id);

    if (error) {
      setMessage(`Error: ${error.message}`);
    } else {
      setMessage("Store settings saved!");
      setTimeout(() => setMessage(""), 3000);
    }

    setSaving(false);
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const scopedOrders = useMemo(() => {
    if (analyticsScope === "all") return orders;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return orders.filter(
      (o) => new Date(o.created_at).getTime() >= startOfToday.getTime()
    );
  }, [orders, analyticsScope]);

  const analytics = useMemo(() => {
    const nonCancelled = scopedOrders.filter((o) => o.status !== "cancelled");
    const delivered = scopedOrders.filter((o) => o.status === "delivered");
    const active = orders.filter((o) =>
      ["pending", "preparing", "ready", "picked_up"].includes(o.status)
    );

    const grossSales = delivered.reduce((sum, o) => sum + foodAmount(o), 0);

    const codSales = delivered
      .filter((o) => (o.payment_method || "cod").toLowerCase() === "cod")
      .reduce((sum, o) => sum + foodAmount(o), 0);

    const onlineSales = Math.max(0, grossSales - codSales);
    const avgOrderValue =
      delivered.length > 0 ? Math.round(grossSales / delivered.length) : 0;

    return {
      totalOrders: nonCancelled.length,
      deliveredCount: delivered.length,
      activeCount: active.length,
      grossSales,
      codSales,
      onlineSales,
      avgOrderValue,
    };
  }, [scopedOrders, orders]);

  const displayedOrders = useMemo(() => {
    if (orderTab === "all") return orders;
    return orders.filter((o) =>
      ["pending", "preparing", "ready", "picked_up"].includes(o.status)
    );
  }, [orders, orderTab]);

  if (status === "checking") {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center text-zinc-900 text-sm font-semibold">
        Loading Restaurant Kitchen Studio...
      </div>
    );
  }

  if (status === "unauthorized") {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-[#FAF7F2] text-zinc-900 tracking-[0.01em]">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-2xl p-8 text-center space-y-4 shadow-sm">
          <ShieldAlert className="w-12 h-12 text-[#D94E1F] mx-auto" />
          <h1 className="text-xl font-extrabold text-zinc-900">
            Kitchen Owner Access Required
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Sign in with a linked Restaurant Owner account to manage your live
            kitchen orders, sales analytics, menu, and store settings.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              href="/login"
              className="bg-[#D94E1F] hover:bg-[#BD3F14] text-white text-sm font-bold px-5 py-2.5 rounded-full transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/"
              className="bg-[#F3EFE6] border border-stone-300 text-zinc-900 text-sm font-semibold px-5 py-2.5 rounded-full hover:bg-stone-200/70 transition-colors"
            >
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-zinc-900 pb-16 tracking-[0.01em] antialiased">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/90 shadow-2xs">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png?v=3"
              alt="The SP Food"
              className="w-11 h-11 rounded-full object-cover border-2 border-[#D94E1F] shrink-0"
            />
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-base sm:text-lg text-zinc-900 truncate">
                  {restaurant?.name || "The SP Food"}
                </span>
                <span className="hidden sm:inline-block text-[10px] font-extrabold uppercase tracking-wider bg-[#D94E1F] text-white px-2 py-0.5 rounded-full shrink-0">
                  Kitchen
                </span>
              </div>
              <p className="text-[11px] font-medium text-zinc-600 truncate">
                {restaurant?.area
                  ? `${restaurant.area}, Faisalabad`
                  : "Owner Studio"}
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/owner/menu"
              className="inline-flex items-center gap-1.5 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-900 px-3.5 py-2 rounded-full transition-colors"
            >
              <UtensilsCrossed className="w-3.5 h-3.5 text-[#D94E1F]" />
              <span>Menu</span>
            </Link>
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-900 px-3.5 py-2 rounded-full transition-colors"
            >
              <Flame className="w-3.5 h-3.5 text-[#D94E1F]" />
              <span>Storefront</span>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="bg-[#F3EFE6] hover:bg-rose-50 border border-stone-300 hover:border-rose-300 text-zinc-700 hover:text-rose-700 p-2.5 rounded-full transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Partner Sales & Orders Analytics */}
        <section className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3.5">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-zinc-900 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-[#D94E1F]" />
                Store Performance &amp; Sales Analytics
              </h2>
              <p className="text-xs text-zinc-600 mt-0.5">
                Delivered food sales (without delivery fees), order volume, and Cash on Delivery (COD) vs.
                online collection breakdown.
              </p>
            </div>

            <div className="inline-flex items-center bg-[#F3EFE6] border border-stone-300 rounded-xl p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setAnalyticsScope("today")}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  analyticsScope === "today"
                    ? "bg-white text-zinc-900 shadow-2xs"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setAnalyticsScope("all")}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  analyticsScope === "all"
                    ? "bg-white text-zinc-900 shadow-2xs"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                All Time
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                Delivered Sales
              </p>
              <p className="text-xl font-extrabold text-emerald-700 mt-1">
                Rs. {analytics.grossSales.toLocaleString()}
              </p>
              <p className="text-[11px] text-zinc-600 mt-0.5">
                Avg Rs. {analytics.avgOrderValue.toLocaleString()} / order
              </p>
            </div>

            <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 flex items-center gap-1">
                <ShoppingBag className="w-3.5 h-3.5 text-[#D94E1F]" />
                Orders
              </p>
              <p className="text-xl font-extrabold text-zinc-900 mt-1">
                {analytics.totalOrders}
              </p>
              <p className="text-[11px] text-zinc-600 mt-0.5">
                {analytics.deliveredCount} delivered • {analytics.activeCount}{" "}
                active
              </p>
            </div>

            <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 flex items-center gap-1">
                <Banknote className="w-3.5 h-3.5 text-amber-700" />
                Cash (COD)
              </p>
              <p className="text-xl font-extrabold text-zinc-900 mt-1">
                Rs. {analytics.codSales.toLocaleString()}
              </p>
              <p className="text-[11px] text-zinc-600 mt-0.5">
                Food value of cash orders
              </p>
            </div>

            <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 flex items-center gap-1">
                <Wallet className="w-3.5 h-3.5 text-sky-700" />
                Online / Transfer
              </p>
              <p className="text-xl font-extrabold text-sky-800 mt-1">
                Rs. {analytics.onlineSales.toLocaleString()}
              </p>
              <p className="text-[11px] text-zinc-600 mt-0.5">
                Digital &amp; bank transfers
              </p>
            </div>
          </div>
        </section>

        {/* Live Kitchen Orders Queue & Cash Collection */}
        <section className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3.5">
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 flex items-center gap-2">
              <ChefHat className="w-5 h-5 text-[#D94E1F]" />
              Kitchen Orders
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={enableSound}
                className="bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-900 px-3 py-1.5 rounded-full transition-colors cursor-pointer"
              >
                {soundOn ? "Sound alerts on" : "Turn on sound alerts"}
              </button>
              <div className="inline-flex items-center bg-[#F3EFE6] border border-stone-300 rounded-xl p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setOrderTab("active")}
                  className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                    orderTab === "active"
                      ? "bg-white text-zinc-900 shadow-2xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  Active ({analytics.activeCount})
                </button>
                <button
                  type="button"
                  onClick={() => setOrderTab("all")}
                  className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                    orderTab === "all"
                      ? "bg-white text-zinc-900 shadow-2xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  All ({orders.length})
                </button>
              </div>

              <button
                type="button"
                onClick={() => loadKitchenOrders(restaurant?.id)}
                className="inline-flex items-center gap-1.5 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-900 px-3 py-1.5 rounded-full transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#D94E1F]" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF7F2] border border-stone-200 rounded-xl px-4 py-2.5 text-xs text-zinc-700">
            <span>
              For privacy, customer phone numbers and addresses are shared only
              with the delivery rider.
            </span>
            <a
              href={`https://wa.me/${SUPPORT_WHATSAPP}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-bold text-[#D94E1F] hover:underline"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Need to reach a customer? Contact SP Food support
            </a>
          </div>

          {displayedOrders.length === 0 ? (
            <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-6 text-center space-y-1">
              <p className="text-sm font-bold text-zinc-900">
                No {orderTab === "active" ? "active kitchen " : ""}orders right
                now
              </p>
              <p className="text-xs text-zinc-600">
                Incoming Faisalabad customer orders appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedOrders.map((order) => {
                const method = (order.payment_method || "cod").toLowerCase();
                const isCod = method === "cod";
                const isPaid =
                  order.payment_status === "paid" ||
                  (isCod && order.status === "delivered");

                return (
                  <div
                    key={order.id}
                    className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-extrabold text-[#D94E1F]">
                          #{order.id.slice(0, 8)}
                        </span>
                        <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white text-zinc-800 border border-stone-300">
                          {order.status.replace("_", " ")}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                            isCod
                              ? "bg-amber-100 text-amber-900 border-amber-300"
                              : "bg-sky-100 text-sky-900 border-sky-300"
                          }`}
                        >
                          {isCod ? "Cash on Delivery" : "Online Transfer"} •{" "}
                          {isPaid
                            ? "Paid"
                            : isCod
                              ? "Unpaid"
                              : "Awaiting verification"}
                        </span>
                        <span className="text-sm font-extrabold text-zinc-900">
                          Food Rs. {foodAmount(order).toLocaleString()}
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-zinc-900">
                        {order.customer_name || "Customer"}
                      </p>

                      {order.delivery_area && (
                        <p className="text-xs text-zinc-600 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#D94E1F] shrink-0" />
                          {order.delivery_area}
                        </p>
                      )}

                      {order.rider_name && (
                        <p className="text-xs text-zinc-600 flex flex-wrap items-center gap-1">
                          <Bike className="w-3.5 h-3.5 text-[#D94E1F] shrink-0" />
                          Rider: {order.rider_name}
                          {order.rider_phone && (
                            <a
                              href={`tel:${order.rider_phone}`}
                              className="inline-flex items-center gap-1 text-zinc-800 font-semibold ml-1 hover:underline"
                            >
                              <Phone className="w-3 h-3 text-[#D94E1F]" />
                              {order.rider_phone}
                            </a>
                          )}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {order.status === "pending" && (
                        <button
                          type="button"
                          disabled={updatingOrderId === order.id}
                          onClick={() =>
                            handleOrderStatusChange(order.id, "preparing")
                          }
                          className="bg-[#D94E1F] hover:bg-[#BD3F14] disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                        >
                          Start Preparing
                        </button>
                      )}

                      {(order.status === "pending" ||
                        order.status === "preparing") && (
                        <button
                          type="button"
                          disabled={updatingOrderId === order.id}
                          onClick={() =>
                            handleOrderStatusChange(order.id, "ready")
                          }
                          className="bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                        >
                          Mark Ready for Rider
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Store Profile & Deals Form */}
        <form
          onSubmit={handleSave}
          className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 flex items-center gap-2">
              <Store className="w-4 h-4 text-[#D94E1F]" />
              Store Profile, Delivery Time &amp; Deals
            </h2>

            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold bg-[#F3EFE6] border border-stone-300 px-3.5 py-2 rounded-full">
              <input
                type="checkbox"
                checked={isOpen}
                onChange={(e) => setIsOpen(e.target.checked)}
                className="accent-[#D94E1F] w-4 h-4"
              />
              <span className={isOpen ? "text-emerald-800" : "text-rose-700"}>
                {isOpen ? "Open for Orders" : "Paused / Closed"}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                Restaurant Name
              </label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl px-4 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#D94E1F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                Cuisine
              </label>
              <input
                required
                type="text"
                value={cuisine}
                onChange={(e) => setCuisine(e.target.value)}
                className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl px-4 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#D94E1F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                Delivery Time Label
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 text-[#D94E1F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={deliveryTime}
                  onChange={(e) => setDeliveryTime(e.target.value)}
                  className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl pl-10 pr-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#D94E1F]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                Est. Minutes
              </label>
              <input
                type="number"
                min={10}
                max={120}
                value={deliveryMins}
                onChange={(e) => setDeliveryMins(Number(e.target.value))}
                className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#D94E1F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                Discount (%)
              </label>
              <div className="relative">
                <Tag className="w-4 h-4 text-[#D94E1F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(Number(e.target.value))}
                  className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl pl-10 pr-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#D94E1F]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                Special Deal Banner
              </label>
              <div className="relative">
                <Sparkles className="w-4 h-4 text-[#D94E1F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={dealBanner}
                  onChange={(e) => setDealBanner(e.target.value)}
                  placeholder="e.g. Free drink on orders Rs. 1,200+"
                  className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                Promo Tag
              </label>
              <input
                type="text"
                value={promoTag}
                onChange={(e) => setPromoTag(e.target.value)}
                placeholder="e.g. Combo Deal"
                className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-zinc-900">
              Cover Image (Upload or Paste URL)
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <label className="cursor-pointer inline-flex items-center justify-center gap-2 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-900 px-4 py-2.5 rounded-xl shrink-0 transition-colors">
                <Upload className="w-4 h-4 text-[#D94E1F]" />
                {uploading ? "Uploading..." : "Upload Photo"}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={handleUploadImage}
                  className="hidden"
                />
              </label>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Or paste image URL..."
                className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl px-3.5 py-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-900 mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl px-4 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#D94E1F]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="submit"
              disabled={saving || uploading}
              className="bg-[#D94E1F] hover:bg-[#BD3F14] disabled:opacity-50 text-white text-sm font-extrabold px-6 py-3 rounded-xl inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : "Save Store Settings"}
            </button>

            {message && (
              <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                {message}
              </span>
            )}
          </div>
        </form>
      </main>
    </div>
  );
}