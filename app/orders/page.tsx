// app/orders/page.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Home, Clock, ChevronRight, ShoppingBag } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import ThemeToggle from "@/components/ThemeToggle";

interface HistoryOrder {
  id: string;
  status: string;
  total_amount: number;
  delivery_address: string;
  created_at: string;
  restaurants: { name: string } | null;
}

export default function OrderHistoryPage() {
  const [orders, setOrders] = useState<HistoryOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(true);

  useEffect(() => {
    const loadHistory = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setLoggedIn(false);
        setLoading(false);
        return;
      }

      const { data } = await supabase
        .from("orders")
        .select(
          "id, status, total_amount, delivery_address, created_at, restaurants ( name )"
        )
        .eq("customer_id", user.id)
        .order("created_at", { ascending: false });

      if (data) setOrders(data as unknown as HistoryOrder[]);
      setLoading(false);
    };

    loadHistory();
  }, []);

  return (
    <div className="min-h-screen max-w-3xl mx-auto px-4 py-6 w-full space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="bg-[#242934] border border-white/15 p-2 rounded-full text-white hover:border-[#FF6B2B] transition-colors"
            title="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-2xl font-bold text-white">My Orders</h1>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 bg-[#FF6B2B] hover:bg-[#ff5714] text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-full shadow-md transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Home</span>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="h-32 rounded-2xl bg-[#242934] animate-pulse" />
      ) : !loggedIn ? (
        <div className="bg-[#242934] border border-white/15 rounded-2xl p-10 text-center space-y-4">
          <p className="text-slate-200 font-medium">
            Sign in to view your order history.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              href="/login"
              className="inline-block bg-[#FF6B2B] hover:bg-[#ff5714] text-white text-sm font-semibold px-6 py-2.5 rounded-full"
            >
              Sign In
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 bg-[#2E3442] border border-white/15 text-white text-sm font-semibold px-5 py-2.5 rounded-full"
            >
              <Home className="w-4 h-4" />
              Home
            </Link>
          </div>
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-[#242934] border border-white/15 rounded-2xl p-10 text-center">
          <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-200 font-medium">No orders yet</p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 mt-4 bg-[#FF6B2B] hover:bg-[#ff5714] text-white text-sm font-semibold px-6 py-2.5 rounded-full"
          >
            <Home className="w-4 h-4" />
            Back to Home &amp; Order
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/order/${order.id}`}
              className="flex items-center justify-between bg-[#242934] border border-white/15 hover:border-[#FF6B2B]/50 rounded-2xl p-4 transition-colors"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">
                    {order.restaurants?.name || "Restaurant"}
                  </span>
                  <span className="text-[11px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#FF6B2B]/15 text-[#FF6B2B]">
                    {order.status.replace("_", " ")}
                  </span>
                </div>
                <p className="text-xs text-slate-200 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {new Date(order.created_at).toLocaleString()}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="font-bold text-white">
                  Rs. {order.total_amount}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-300" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}