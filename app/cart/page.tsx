// app/cart/page.tsx
"use client";

import Link from "next/link";
import { ArrowLeft, Plus, Minus, Trash2, ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";

const DELIVERY_FEE = 150;

export default function CartPage() {
  const { items, updateQuantity, removeItem, totalPrice } = useCart();

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-zinc-900">
      <div className="max-w-3xl mx-auto px-4 py-6 w-full">
        <div className="flex items-center gap-3 mb-6">
          <Link
            href="/"
            className="bg-white border border-stone-300 p-2 rounded-full text-zinc-900 hover:border-[#D94E1F] transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-2xl font-extrabold text-zinc-900">Your Cart</h1>
        </div>

        {items.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center shadow-2xs">
            <ShoppingBag className="w-12 h-12 text-zinc-400 mx-auto mb-3" />
            <p className="text-zinc-700 font-semibold">Your cart is empty</p>
            <Link
              href="/"
              className="inline-block mt-4 bg-[#D94E1F] hover:bg-[#BD3F14] text-white text-sm font-bold px-6 py-2.5 rounded-full transition-colors"
            >
              Browse Restaurants
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs">
              <div className="text-xs font-extrabold uppercase tracking-wider text-zinc-600 border-b border-stone-200 pb-2.5">
                Ordering from{" "}
                <span className="text-zinc-900">{items[0].restaurant_name}</span>
              </div>

              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-2.5 border-b border-stone-100 last:border-0"
                >
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-zinc-900 truncate">
                      {item.name}
                    </h3>
                    <p className="text-sm text-[#D94E1F] font-extrabold">
                      Rs. {(item.price * item.quantity).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 bg-[#F3EFE6] border border-stone-300 rounded-full px-2.5 py-1">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, -1)}
                        className="text-zinc-700 hover:text-zinc-900 cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-sm font-extrabold text-zinc-900 min-w-[18px] text-center">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, 1)}
                        className="text-[#D94E1F] hover:text-[#BD3F14] cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="text-zinc-400 hover:text-rose-600 transition-colors cursor-pointer"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Order Summary */}
            <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3 text-sm shadow-2xs">
              <div className="flex justify-between text-zinc-600 font-medium">
                <span>Subtotal</span>
                <span className="text-zinc-900 font-semibold">
                  Rs. {totalPrice.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-zinc-600 font-medium">
                <span>Delivery Fee (Faisalabad)</span>
                <span className="text-zinc-900 font-semibold">
                  Rs. {DELIVERY_FEE.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-zinc-900 pt-3 border-t border-stone-200">
                <span>Total</span>
                <span className="text-[#D94E1F]">
                  Rs. {(totalPrice + DELIVERY_FEE).toLocaleString()}
                </span>
              </div>

              <Link
                href="/checkout"
                className="block w-full text-center bg-[#D94E1F] hover:bg-[#BD3F14] text-white font-extrabold py-3.5 rounded-xl mt-4 transition-colors"
              >
                Proceed to Checkout
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}