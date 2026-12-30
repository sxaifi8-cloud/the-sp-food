// app/checkout/page.tsx
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  MapPin,
  CheckCircle2,
  Bike,
  Coins,
  Banknote,
  Smartphone,
  Copy,
  Check,
  ShieldCheck,
  Info,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { createClient } from "@/lib/supabase/client";
import { FAISALABAD_AREAS, calculateDeliveryFee } from "@/data/areas";

const MIN_ORDER_FOR_POINTS = 800;
const MAX_POINTS_PER_ORDER = 150;

// Update with your official SP Food payment details
const ACCOUNT_TITLE = "The SP Food";
const ACCOUNT_NUMBER = "0313-7113242";
const ACCOUNT_CHANNEL = "Raast / JazzCash / Easypaisa";

type PaymentMethodType = "cod" | "online_transfer";

export default function CheckoutPage() {
  const { items, totalPrice, clearCart } = useCart();
  const [userId, setUserId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("D Ground");
  const [street, setStreet] = useState("");

  // Payment Method State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>("cod");
  const [paymentReference, setPaymentReference] = useState("");
  const [copiedAccount, setCopiedAccount] = useState(false);

  // SP Points State
  const [availablePoints, setAvailablePoints] = useState(0);
  const [usePoints, setUsePoints] = useState(false);

  const [loading, setLoading] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [confirmedMethod, setConfirmedMethod] =
    useState<PaymentMethodType>("cod");
  const [confirmedTotal, setConfirmedTotal] = useState(0);
  const [warning, setWarning] = useState("");
  const [error, setError] = useState("");

  // Auto-fill profile details & load SP Points if logged in
  useEffect(() => {
    const loadUserAndProfile = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;
      setUserId(user.id);

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, phone, default_area, default_address, points")
        .eq("id", user.id)
        .single();

      if (profile) {
        if (profile.full_name) setName(profile.full_name);
        else if (user.user_metadata?.full_name)
          setName(user.user_metadata.full_name);
        if (profile.phone) setPhone(profile.phone);
        if (profile.default_area) setArea(profile.default_area);
        if (profile.default_address) setStreet(profile.default_address);
        setAvailablePoints(profile.points || 0);
      } else if (user.user_metadata?.full_name) {
        setName(user.user_metadata.full_name);
      }
    };

    loadUserAndProfile();
  }, []);

  const restaurantArea = items[0]?.restaurant_area || "D Ground";
  const { fee: deliveryFee, distanceKm } = calculateDeliveryFee(
    restaurantArea,
    area
  );

  // Margin guardrails: min Rs. 800 food subtotal, max Rs. 150 off per order
  const canRedeem = availablePoints > 0 && totalPrice >= MIN_ORDER_FOR_POINTS;
  const maxRedeemable = Math.min(availablePoints, MAX_POINTS_PER_ORDER);
  const pointsDiscount = usePoints && canRedeem ? maxRedeemable : 0;

  const grandTotal = Math.max(0, totalPrice + deliveryFee - pointsDiscount);

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(ACCOUNT_NUMBER);
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      // Clipboard blocked in non-HTTPS context
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || loading) return;

    if (paymentMethod === "online_transfer" && !paymentReference.trim()) {
      setError(
        "Please enter your Transaction ID (TID) after completing the online transfer."
      );
      return;
    }

    setLoading(true);
    setError("");

    const supabase = createClient();

    const coreOrderPayload = {
      restaurant_id: items[0].restaurant_id,
      customer_id: userId,
      customer_name: name.trim(),
      customer_phone: phone.trim(),
      delivery_area: area,
      delivery_address: `${street.trim()}, ${area}, Faisalabad`,
      delivery_fee: deliveryFee,
      total_amount: grandTotal,
      status: "pending",
    };

    const extendedOrderPayload = {
      ...coreOrderPayload,
      payment_method: paymentMethod,
      payment_status:
        paymentMethod === "cod" ? "unpaid" : "pending_verification",
      payment_reference:
        paymentMethod === "online_transfer" ? paymentReference.trim() : null,
    };

    let { data: order, error: orderError } = await supabase
      .from("orders")
      .insert(extendedOrderPayload)
      .select()
      .single();

    // Fallback only when the payment columns don't exist yet (cash orders only,
    // so a transfer reference is never silently dropped)
    if (
      paymentMethod === "cod" &&
      (orderError?.code === "PGRST204" || orderError?.code === "42703") &&
      orderError.message.includes("payment_")
    ) {
      const fallbackRes = await supabase
        .from("orders")
        .insert(coreOrderPayload)
        .select()
        .single();
      order = fallbackRes.data;
      orderError = fallbackRes.error;
    }

    if (orderError || !order) {
      console.error("Order insert failed:", orderError);
      setError("We couldn't place your order. Please try again or contact us.");
      setLoading(false);
      return;
    }

    const orderItems = items.map((item) => ({
      order_id: order.id,
      menu_item_id: item.id,
      quantity: item.quantity,
      price: item.price,
    }));

    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(orderItems);

    if (itemsError) {
      console.error("Order items insert failed:", itemsError);
      setWarning(
        "Your order was created, but its dishes were not saved. Please contact us with your Order ID before ordering again."
      );
    }

    // Deduct redeemed SP Points from the user's profile
    if (userId && pointsDiscount > 0) {
      const { error: pointsError } = await supabase
        .from("profiles")
        .update({ points: Math.max(0, availablePoints - pointsDiscount) })
        .eq("id", userId);
      if (pointsError) console.error("Points update failed:", pointsError);
    }

    // Alert the restaurant owner. A failed alert never blocks the order.
    fetch("/api/notify/new-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: order.id }),
      keepalive: true,
    }).catch((err) => console.error("Owner alert failed:", err));

    // Save the total before the cart is emptied
    setConfirmedTotal(grandTotal);

    clearCart();
    setConfirmedMethod(paymentMethod);
    setOrderId(order.id);
    setLoading(false);
  };

  if (orderId) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] text-zinc-900">
        <div className="max-w-xl mx-auto px-4 py-16 text-center">
          <CheckCircle2 className="w-16 h-16 text-emerald-700 mx-auto mb-4" />
          <h1 className="text-3xl font-extrabold text-zinc-900">
            Order Confirmed!
          </h1>
          <p className="text-zinc-600 mt-2 text-sm">
            {confirmedMethod === "cod" ? (
              <>
                Your order has been sent to the kitchen. Please keep{" "}
                <span className="text-zinc-900 font-bold">
                  Rs. {confirmedTotal.toLocaleString()} Cash on Delivery
                </span>{" "}
                ready.
              </>
            ) : (
              <>
                Your order and transfer reference{" "}
                <span className="text-zinc-900 font-bold font-mono">
                  ({paymentReference})
                </span>{" "}
                have been received for verification.
              </>
            )}
          </p>
          {warning && (
            <p role="alert" className="text-rose-700 font-bold text-sm mt-4">
              {warning}
            </p>
          )}
          <div className="bg-white border border-stone-200 rounded-xl p-4 mt-6 text-xs text-zinc-600 shadow-2xs">
            Order ID:{" "}
            <span className="text-[#D94E1F] font-mono font-extrabold">
              {orderId}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
            <Link
              href={`/order/${orderId}`}
              className="bg-[#D94E1F] hover:bg-[#BD3F14] text-white font-bold px-6 py-3 rounded-full transition-colors"
            >
              Track Live Order
            </Link>
            <Link
              href="/"
              className="bg-white hover:bg-[#F3EFE6] border border-stone-300 text-zinc-900 font-bold px-6 py-3 rounded-full transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] text-zinc-900">
        <div className="max-w-xl mx-auto px-4 py-16 text-center">
          <p className="text-zinc-600 font-medium">Your cart is empty.</p>
          <Link
            href="/"
            className="text-[#D94E1F] font-bold underline mt-3 inline-block"
          >
            Browse Restaurants
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-zinc-900">
      <div className="max-w-3xl mx-auto px-4 py-6 w-full pb-12">
        <div className="flex items-center gap-3 mb-6">
          <Link
            href="/cart"
            className="bg-white border border-stone-300 p-2 rounded-full text-zinc-900 hover:border-[#D94E1F] transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-2xl font-extrabold text-zinc-900">Checkout</h1>
        </div>

        <form onSubmit={handlePlaceOrder} className="space-y-6">
          {/* Delivery Details */}
          <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4 shadow-2xs">
            <h2 className="font-extrabold text-zinc-900 text-base">
              Delivery Details (Faisalabad)
            </h2>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Full Name
              </label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Hamza Ali"
                className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl px-4 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Phone Number
              </label>
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl px-4 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Select Area (Calculates Delivery Fee)
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#D94E1F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="[color-scheme:light] w-full bg-white border border-stone-300 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-zinc-900 outline-none focus:border-[#D94E1F]"
                >
                  {FAISALABAD_AREAS.map((a) => (
                    <option key={a} value={a} className="bg-white text-zinc-900">
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-zinc-600 mt-1.5 flex items-center gap-1.5">
                <Bike className="w-3.5 h-3.5 text-[#D94E1F]" />
                From {restaurantArea} → {area} (~{distanceKm} km)
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                House / Street / Landmark
              </label>
              <input
                required
                type="text"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="House 14, Street 3, near Main Park"
                className="w-full bg-[#FAF7F2] border border-stone-300 rounded-xl px-4 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
              />
            </div>
          </div>

          {/* Payment Method Selector (Cash on Delivery / Online Transfer) */}
          <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-zinc-900 text-base">
                Payment Method
              </h2>
              <span className="text-xs font-bold text-zinc-600">
                Rs. {grandTotal.toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod("cod")}
                className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                  paymentMethod === "cod"
                    ? "bg-orange-50/80 border-[#D94E1F] ring-1 ring-[#D94E1F]"
                    : "bg-[#FAF7F2] border-stone-300 hover:border-stone-400"
                }`}
              >
                <div
                  className={`p-2 rounded-lg shrink-0 ${
                    paymentMethod === "cod"
                      ? "bg-[#D94E1F] text-white"
                      : "bg-white border border-stone-200 text-zinc-700"
                  }`}
                >
                  <Banknote className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-zinc-900">
                    Cash on Delivery
                  </p>
                  <p className="text-[11px] text-zinc-600 mt-0.5 leading-snug">
                    Pay cash in PKR when your rider arrives.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("online_transfer")}
                className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                  paymentMethod === "online_transfer"
                    ? "bg-orange-50/80 border-[#D94E1F] ring-1 ring-[#D94E1F]"
                    : "bg-[#FAF7F2] border-stone-300 hover:border-stone-400"
                }`}
              >
                <div
                  className={`p-2 rounded-lg shrink-0 ${
                    paymentMethod === "online_transfer"
                      ? "bg-[#D94E1F] text-white"
                      : "bg-white border border-stone-200 text-zinc-700"
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-zinc-900">
                    Online Transfer
                  </p>
                  <p className="text-[11px] text-zinc-600 mt-0.5 leading-snug">
                    Raast, JazzCash, Easypaisa, or Bank Transfer.
                  </p>
                </div>
              </button>
            </div>

            {paymentMethod === "online_transfer" ? (
              <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D94E1F]">
                      {ACCOUNT_CHANNEL}
                    </p>
                    <p className="text-xs text-zinc-700 mt-0.5">
                      Account Title:{" "}
                      <strong className="text-zinc-900">{ACCOUNT_TITLE}</strong>
                    </p>
                    <p className="text-sm font-mono font-extrabold text-zinc-900 mt-0.5">
                      {ACCOUNT_NUMBER}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    className="inline-flex items-center gap-1.5 bg-white hover:bg-[#F3EFE6] border border-stone-300 text-xs font-bold text-zinc-900 px-3 py-2 rounded-lg transition-colors cursor-pointer"
                  >
                    {copiedAccount ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#D94E1F]" />
                        Copy Number
                      </>
                    )}
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-900 mb-1">
                    Transaction ID (TID) / Reference Number
                  </label>
                  <input
                    required
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="e.g. TID 8492019482"
                    className="w-full bg-white border border-stone-300 rounded-xl px-3.5 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                  />
                </div>

                <p className="text-[11px] text-zinc-600 flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#D94E1F] shrink-0 mt-0.5" />
                  <span>
                    Send <strong>Rs. {grandTotal.toLocaleString()}</strong> to
                    the account above and enter your TID so our team can confirm
                    your transfer.
                  </span>
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-zinc-600 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>
                  Pay{" "}
                  <strong className="text-zinc-900">
                    Rs. {grandTotal.toLocaleString()}
                  </strong>{" "}
                  in cash when your order is delivered.
                </span>
              </p>
            )}
          </div>

          {/* Redeem SP Points Card */}
          {userId && (
            <div className="bg-white border border-orange-200 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Coins className="w-4 h-4 text-[#D94E1F]" />
                  <span className="font-extrabold text-zinc-900 text-sm">
                    Redeem SP Points ({availablePoints} pts available)
                  </span>
                </div>
                {availablePoints === 0 ? (
                  <p className="text-xs text-zinc-600">
                    Spin the daily wheel on your{" "}
                    <Link
                      href="/profile"
                      className="text-[#D94E1F] font-bold underline"
                    >
                      Profile
                    </Link>{" "}
                    to earn free points.
                  </p>
                ) : totalPrice < MIN_ORDER_FOR_POINTS ? (
                  <p className="text-xs text-amber-800 font-medium">
                    Add Rs. {MIN_ORDER_FOR_POINTS - totalPrice} more in food to
                    unlock points (min. order Rs. {MIN_ORDER_FOR_POINTS}).
                  </p>
                ) : (
                  <p className="text-xs text-emerald-700 font-semibold">
                    Save Rs. {maxRedeemable} on this order (max Rs.{" "}
                    {MAX_POINTS_PER_ORDER}/order).
                  </p>
                )}
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={usePoints && canRedeem}
                  disabled={!canRedeem}
                  onChange={(e) => setUsePoints(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-stone-300 peer-disabled:opacity-40 rounded-full peer peer-checked:bg-[#D94E1F] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full" />
              </label>
            </div>
          )}

          {/* Order Summary */}
          <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-2.5 text-sm shadow-2xs">
            <div className="flex justify-between text-zinc-600 font-medium">
              <span>Subtotal ({items.length} items)</span>
              <span className="text-zinc-900 font-semibold">
                Rs. {totalPrice.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600 font-medium">
              <span>Delivery Fee (~{distanceKm} km)</span>
              <span className="text-emerald-700 font-bold">
                Rs. {deliveryFee.toLocaleString()}
              </span>
            </div>
            {pointsDiscount > 0 && (
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>SP Points Discount</span>
                <span>- Rs. {pointsDiscount.toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between text-zinc-600 font-medium">
              <span>Payment Method</span>
              <span className="text-zinc-900 font-bold">
                {paymentMethod === "cod"
                  ? "Cash on Delivery"
                  : `Online Transfer (${paymentReference.trim() || "TID pending"})`}
              </span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-zinc-900 pt-3 border-t border-stone-200">
              <span>Total Payable</span>
              <span className="text-[#D94E1F]">
                Rs. {grandTotal.toLocaleString()}
              </span>
            </div>

            {error && (
              <p role="alert" className="text-rose-700 font-bold text-xs pt-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#D94E1F] hover:bg-[#BD3F14] disabled:opacity-50 text-white font-extrabold py-3.5 rounded-xl mt-3 transition-colors cursor-pointer"
            >
              {loading
                ? "Placing Order..."
                : `Place Order • Rs. ${grandTotal.toLocaleString()}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}