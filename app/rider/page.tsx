// FILE: app/rider/page.tsx
"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Bike,
  Phone,
  MapPin,
  Store,
  CheckCircle2,
  RefreshCw,
  MessageCircle,
  Banknote,
  ChefHat,
  Navigation,
  User,
  Home,
  Lock,
  ShieldAlert,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import RiderSoundAlert from "@/components/RiderSoundAlert";
import InstallAppButton from "@/components/InstallAppButton";

interface RiderOrder {
  id: string;
  status: "ready" | "picked_up" | "delivered";
  customer_name: string | null; // first name only
  delivery_area: string | null;
  total_amount: number;
  created_at: string;
  rider_id: string | null;
  rider_name: string | null;
  rider_phone: string | null;
  restaurants: { name: string; area: string } | null;
  payment_method?: string | null;
  payment_status?: string | null;
}

interface CustomerDetails {
  order_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_address: string | null;
}

function formatWhatsAppNumber(phone: string | null) {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `92${digits.slice(1)}`;
  return digits;
}

export default function RiderPage() {
  const [authStatus, setAuthStatus] = useState<
    "checking" | "authorized" | "unauthorized"
  >("checking");
  const [userId, setUserId] = useState<string | null>(null);

  const [orders, setOrders] = useState<RiderOrder[]>([]);
  const [details, setDetails] = useState<Record<string, CustomerDetails>>({});
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Rider contact details shown to the customer (saved on this device)
  const [riderName, setRiderName] = useState("");
  const [riderPhone, setRiderPhone] = useState("");
  const [gpsStatus, setGpsStatus] = useState<"idle" | "active" | "error">(
    "idle"
  );
  const lastPushRef = useRef<number>(0);

  // 1. Only approved riders (or admins) may use this page
  useEffect(() => {
    const checkRider = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setAuthStatus("unauthorized");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profile?.role !== "rider" && profile?.role !== "admin") {
        setAuthStatus("unauthorized");
        return;
      }

      setUserId(user.id);
      setAuthStatus("authorized");
    };
    checkRider();
  }, []);

  useEffect(() => {
    setRiderName(localStorage.getItem("sp-rider-name") || "");
    setRiderPhone(localStorage.getItem("sp-rider-phone") || "");
  }, []);

  const handleSaveProfile = (name: string, phone: string) => {
    setRiderName(name);
    setRiderPhone(phone);
    localStorage.setItem("sp-rider-name", name);
    localStorage.setItem("sp-rider-phone", phone);
  };

  // 2. Orders: ready ones (no private data) + my own accepted ones
  const fetchOrders = useCallback(async () => {
    if (!userId) return;
    const supabase = createClient();

    const coreCols = `
      id, status, customer_name, delivery_area,
      total_amount, created_at,
      rider_id, rider_name, rider_phone,
      restaurants ( name, area )
    `;

    const query = (cols: string) =>
      supabase
        .from("orders")
        .select(cols)
        .in("status", ["ready", "picked_up"])
        .or(`status.eq.ready,rider_id.eq.${userId}`)
        .order("created_at", { ascending: true });

    let { data, error } = await query(
      `${coreCols}, payment_method, payment_status`
    );

    // Older databases without payment columns only have cash orders
    if (error && error.message.includes("payment_")) {
      ({ data, error } = await query(coreCols));
    }

    if (error || !data) {
      setLoading(false);
      return;
    }

    const list = data as unknown as RiderOrder[];
    setOrders(list);

    // 3. Private details: the database only returns these for orders I accepted
    const myIds = list
      .filter((o) => o.status === "picked_up" && o.rider_id === userId)
      .map((o) => o.id);

    if (myIds.length > 0) {
      const { data: det } = await supabase
        .from("order_customer_details")
        .select("order_id, customer_name, customer_phone, delivery_address")
        .in("order_id", myIds);

      const map: Record<string, CustomerDetails> = {};
      (det as CustomerDetails[] | null)?.forEach((d) => {
        map[d.order_id] = d;
      });
      setDetails(map);
    } else {
      setDetails({});
    }

    setLoading(false);
  }, [userId]);

  useEffect(() => {
    if (authStatus !== "authorized") return;
    fetchOrders();

    const supabase = createClient();
    const channel = supabase
      .channel("rider-orders")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => fetchOrders()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [authStatus, fetchOrders]);

  // Live GPS broadcasting while the rider has active 'picked_up' orders
  const activePickupIds = orders
    .filter((o) => o.status === "picked_up" && o.rider_id === userId)
    .map((o) => o.id);

  useEffect(() => {
    if (activePickupIds.length === 0 || !navigator.geolocation) {
      setGpsStatus("idle");
      return;
    }

    const supabase = createClient();
    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        setGpsStatus("active");
        const now = Date.now();
        // Throttle updates to once every 10 seconds
        if (now - lastPushRef.current < 10000) return;
        lastPushRef.current = now;

        await supabase
          .from("orders")
          .update({
            rider_lat: pos.coords.latitude,
            rider_lng: pos.coords.longitude,
            last_location_at: new Date().toISOString(),
          })
          .in("id", activePickupIds);
      },
      () => {
        setGpsStatus("error");
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePickupIds.join(",")]);

  const handleAcceptAndPickup = async (orderId: string) => {
    if (!riderName.trim() || !riderPhone.trim()) {
      alert("Please enter your Rider Name and Phone Number at the top first.");
      return;
    }

    setUpdatingId(orderId);
    const supabase = createClient();

    const accept = async (lat?: number, lng?: number) => {
      const { data, error } = await supabase.rpc("accept_order", {
        p_order_id: orderId,
        p_rider_name: riderName.trim(),
        p_rider_phone: riderPhone.trim(),
        p_lat: lat ?? null,
        p_lng: lng ?? null,
      });

      if (error) {
        alert(`Could not accept order: ${error.message}`);
      } else if (data === false) {
        alert("Sorry, another rider already took this order.");
      }

      await fetchOrders();
      setUpdatingId(null);
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => accept(pos.coords.latitude, pos.coords.longitude),
        () => accept(),
        { enableHighAccuracy: true, timeout: 5000 }
      );
    } else {
      await accept();
    }
  };

  const handleMarkDelivered = async (orderId: string, isCod: boolean) => {
    setUpdatingId(orderId);
    const supabase = createClient();
    const { error } = await supabase
      .from("orders")
      .update({ status: "delivered" })
      .eq("id", orderId)
      .eq("rider_id", userId);

    if (error) {
      alert(`Could not update order: ${error.message}`);
    } else if (isCod) {
      // Separate update, so a blocked payment column never blocks delivery
      const { error: payError } = await supabase
        .from("orders")
        .update({ payment_status: "paid" })
        .eq("id", orderId)
        .eq("rider_id", userId);
      if (payError) console.error("Payment status update failed:", payError);
    }

    await fetchOrders();
    setUpdatingId(null);
  };

  if (authStatus === "checking") {
    return (
      <div className="min-h-screen bg-[#1C2029] flex items-center justify-center text-white text-sm font-semibold">
        Checking rider access...
      </div>
    );
  }

  if (authStatus === "unauthorized") {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-[#1C2029] text-white">
        <div className="max-w-md w-full bg-[#242934] border border-white/15 rounded-2xl p-8 text-center space-y-4 shadow-lg">
          <ShieldAlert className="w-12 h-12 text-[#FFD43B] mx-auto" />
          <h1 className="text-xl font-extrabold">Rider Access Required</h1>
          <p className="text-sm text-slate-200 leading-relaxed">
            Sign in with an approved SP Food rider account to see deliveries.
            If you are a new rider, ask the SP Food team to approve your
            account.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              href="/login"
              className="bg-[#FF6B2B] hover:bg-[#ff5714] text-white text-sm font-bold px-5 py-2.5 rounded-full transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/"
              className="bg-[#2E3442] border border-white/20 text-white text-sm font-semibold px-5 py-2.5 rounded-full hover:bg-white/15 transition-colors"
            >
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#1C2029] text-white tracking-[0.015em] antialiased">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#242934]/95 backdrop-blur-md border-b border-white/15 shadow-md">
        <div className="max-w-3xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png?v=3"
              alt="The SP Food"
              className="w-11 h-11 rounded-full object-cover border-2 border-[#FFD43B] shrink-0"
            />
            <div className="leading-tight min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-base sm:text-lg text-[#FFD43B] truncate">
                  The SP Food
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider bg-[#FF6B2B] text-white px-2 py-0.5 rounded-full shrink-0">
                  Rider
                </span>
              </div>
              <p className="text-[11px] font-medium text-slate-100 flex items-center gap-1.5 truncate">
                <span>Faisalabad Dispatch</span>
                {gpsStatus === "active" && (
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                    <Navigation className="w-3 h-3" /> Live GPS
                  </span>
                )}
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <RiderSoundAlert />
            <InstallAppButton />
            <button
              type="button"
              onClick={fetchOrders}
              className="bg-[#2E3442] border border-white/20 text-white p-2.5 rounded-full hover:border-[#FFD43B] transition-colors cursor-pointer"
              title="Refresh Orders"
              aria-label="Refresh Orders"
            >
              <RefreshCw className="w-4 h-4 text-[#FFD43B]" />
            </button>
            <Link
              href="/"
              className="flex items-center gap-1.5 bg-[#2E3442] hover:bg-white/15 border border-white/20 text-xs font-bold text-white p-2.5 sm:px-3.5 sm:py-2 rounded-full transition-colors"
              title="Go to Home Page"
              aria-label="Go to Home Page"
            >
              <Home className="w-4 h-4 text-[#FFD43B]" />
              <span className="hidden sm:inline">Home</span>
            </Link>
            <Link
              href="/owner"
              className="flex items-center gap-1.5 bg-[#2E3442] hover:bg-white/15 border border-white/20 text-xs font-bold text-white p-2.5 sm:px-3.5 sm:py-2 rounded-full transition-colors"
              title="Kitchen"
              aria-label="Kitchen"
            >
              <ChefHat className="w-4 h-4 text-[#FF8A50]" />
              <span className="hidden sm:inline">Kitchen</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 w-full flex-1 space-y-5">
        {/* Rider Profile Bar */}
        <section className="bg-[#242934] border border-white/15 rounded-2xl p-4 sm:p-5 space-y-3 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#FFD43B] flex items-center gap-1.5">
              <User className="w-4 h-4 text-[#FFD43B]" />
              Your Rider Profile
            </span>
            {gpsStatus === "error" && (
              <span className="text-xs font-semibold text-[#FFD43B]">
                Allow Location permission for live tracking
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={riderName}
              onChange={(e) => handleSaveProfile(e.target.value, riderPhone)}
              placeholder="Rider Name (e.g. Bilal)"
              className="bg-[#2E3442] border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-300 outline-none focus:border-[#FFD43B]"
            />
            <input
              type="tel"
              value={riderPhone}
              onChange={(e) => handleSaveProfile(riderName, e.target.value)}
              placeholder="Rider Phone (e.g. 0300-1234567)"
              className="bg-[#2E3442] border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-300 outline-none focus:border-[#FFD43B]"
            />
          </div>
        </section>

        {/* Orders Feed */}
        {loading ? (
          <div className="h-48 rounded-2xl bg-[#242934] border border-white/15 animate-pulse" />
        ) : orders.length === 0 ? (
          <div className="bg-[#242934] border border-white/15 rounded-2xl p-10 text-center space-y-2 shadow-lg">
            <Bike className="w-11 h-11 text-[#FFD43B] mx-auto mb-2" />
            <p className="text-white font-bold text-base">
              No deliveries ready right now
            </p>
            <p className="text-xs text-slate-200 max-w-sm mx-auto leading-relaxed">
              New orders will appear here automatically when a Faisalabad
              kitchen marks them Ready for Pickup.
            </p>
          </div>
        ) : (
          orders.map((order) => {
            const isMine =
              order.status === "picked_up" && order.rider_id === userId;
            const d = details[order.id];
            const isCod = (order.payment_method || "cod") === "cod";
            const isVerified = order.payment_status === "paid";
            const fullName = d?.customer_name || order.customer_name || "";
            const waNumber = formatWhatsAppNumber(d?.customer_phone ?? null);
            const waMessage = encodeURIComponent(
              `Salam ${fullName}, I am ${
                riderName || "your SP Food rider"
              }. I am on the way with your order #${order.id.slice(
                0,
                6
              )}${isCod ? ` (COD: Rs. ${order.total_amount})` : ""}.`
            );

            return (
              <div
                key={order.id}
                className="bg-[#242934] border border-white/15 rounded-2xl p-5 space-y-4 shadow-lg"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-slate-200">
                    Order #{order.id.slice(0, 8)}
                  </span>
                  <span
                    className={`text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full ${
                      order.status === "ready"
                        ? "bg-sky-500/20 text-sky-300 border border-sky-400/30"
                        : "bg-[#FFD43B]/20 text-[#FFD43B] border border-[#FFD43B]/40"
                    }`}
                  >
                    {order.status === "ready" ? "Ready for Pickup" : "On the Way"}
                  </span>
                </div>

                {/* Pickup & Dropoff */}
                <div className="space-y-3 bg-[#2E3442] border border-white/15 rounded-xl p-4 text-sm">
                  <div className="flex items-start gap-2.5">
                    <Store className="w-4 h-4 text-[#FF8A50] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#FFD43B] font-bold">
                        Pickup From
                      </p>
                      <p className="text-white font-semibold mt-0.5">
                        {order.restaurants?.name}{" "}
                        {order.restaurants?.area
                          ? `(${order.restaurants.area}, Faisalabad)`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-white/15 pt-3 flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-bold">
                        Deliver To — {fullName || "Customer"}
                      </p>
                      {isMine ? (
                        <p className="text-slate-100 mt-0.5">
                          {d?.delivery_address || "Address not available"}
                        </p>
                      ) : (
                        <>
                          <p className="text-slate-100 mt-0.5">
                            {order.delivery_area
                              ? `Area: ${order.delivery_area}`
                              : "Area not listed"}
                          </p>
                          <p className="text-xs text-slate-300 mt-1 flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            Full address &amp; phone unlock after you accept
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* COD Amount */}
                <div className="flex items-center justify-between bg-[#FFD43B]/15 border border-[#FFD43B]/40 rounded-xl px-4 py-3">
                  <span className="text-xs font-bold text-[#FFD43B] flex items-center gap-1.5 uppercase tracking-wider">
                    <Banknote className="w-4 h-4" />
                    {isCod
                      ? "Collect Cash (COD)"
                      : isVerified
                        ? "Paid online: collect nothing"
                        : "Online transfer: do not collect cash"}
                  </span>
                  <span className="text-lg font-extrabold text-white">
                    Rs. {order.total_amount}
                  </span>
                </div>

                {/* Call & WhatsApp Buttons (only after accepting) */}
                {isMine && d?.customer_phone && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <a
                      href={`tel:${d.customer_phone}`}
                      className="flex items-center justify-center gap-2 bg-[#2E3442] hover:bg-white/15 border border-white/20 text-white text-xs font-bold py-2.5 rounded-xl transition-colors"
                    >
                      <Phone className="w-4 h-4 text-[#FFD43B]" />
                      Call Customer
                    </a>
                    <a
                      href={`https://wa.me/${waNumber}?text=${waMessage}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 bg-emerald-600/25 hover:bg-emerald-600/35 border border-emerald-400/40 text-emerald-200 text-xs font-bold py-2.5 rounded-xl transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      WhatsApp
                    </a>
                  </div>
                )}

                {/* Rider Action */}
                {order.status === "ready" ? (
                  <button
                    type="button"
                    disabled={updatingId === order.id}
                    onClick={() => handleAcceptAndPickup(order.id)}
                    className="w-full bg-[#FF6B2B] hover:bg-[#ff5714] disabled:opacity-50 text-white font-extrabold py-3.5 rounded-xl shadow-lg shadow-[#FF6B2B]/25 transition-colors cursor-pointer"
                  >
                    Accept &amp; Pick Up Order
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={updatingId === order.id}
                    onClick={() => handleMarkDelivered(order.id, isCod)}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    {isCod ? "Mark Delivered & Cash Collected" : "Mark Delivered"}
                  </button>
                )}
              </div>
            );
          })
        )}
      </main>
    </div>
  );
}