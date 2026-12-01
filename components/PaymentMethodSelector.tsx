"use client";

import { useState } from "react";
import {
  Banknote,
  Smartphone,
  Copy,
  Check,
  ShieldCheck,
  Info,
} from "lucide-react";

export type CheckoutPaymentMethod = "cod" | "online_transfer";

export interface PaymentSelectionValue {
  payment_method: CheckoutPaymentMethod;
  payment_status: "unpaid" | "pending_verification";
  payment_reference: string | null;
}

interface PaymentMethodSelectorProps {
  totalAmount: number;
  value: PaymentSelectionValue;
  onChange: (next: PaymentSelectionValue) => void;
  accountTitle?: string;
  raastOrMobileNumber?: string;
  bankLabel?: string;
}

export function PaymentMethodSelector({
  totalAmount,
  value,
  onChange,
  accountTitle = "The SP Food",
  raastOrMobileNumber = "0300-0000000",
  bankLabel = "Raast / JazzCash / Easypaisa",
}: PaymentMethodSelectorProps) {
  const [copied, setCopied] = useState(false);

  const selectMethod = (method: CheckoutPaymentMethod) => {
    if (method === "cod") {
      onChange({
        payment_method: "cod",
        payment_status: "unpaid",
        payment_reference: null,
      });
    } else {
      onChange({
        payment_method: "online_transfer",
        payment_status: "pending_verification",
        payment_reference: value.payment_reference || "",
      });
    }
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(raastOrMobileNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard permissions are restricted
    }
  };

  return (
    <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-3.5 text-zinc-900">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold text-zinc-900">
          Payment Method
        </h3>
        <span className="text-xs font-bold text-zinc-600">
          Payable: Rs. {totalAmount.toLocaleString()}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Cash on Delivery Option */}
        <button
          type="button"
          onClick={() => selectMethod("cod")}
          className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
            value.payment_method === "cod"
              ? "bg-orange-50/70 border-[#D94E1F] ring-1 ring-[#D94E1F]"
              : "bg-[#FAF7F2] border-stone-300 hover:border-stone-400"
          }`}
        >
          <div
            className={`p-2 rounded-lg shrink-0 ${
              value.payment_method === "cod"
                ? "bg-[#D94E1F] text-white"
                : "bg-white border border-stone-200 text-zinc-700"
            }`}
          >
            <Banknote className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-zinc-900">
              Cash on Delivery
            </p>
            <p className="text-[11px] text-zinc-600 mt-0.5 leading-snug">
              Pay cash in PKR when your rider arrives at your doorstep.
            </p>
          </div>
        </button>

        {/* Online Transfer Option */}
        <button
          type="button"
          onClick={() => selectMethod("online_transfer")}
          className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
            value.payment_method === "online_transfer"
              ? "bg-orange-50/70 border-[#D94E1F] ring-1 ring-[#D94E1F]"
              : "bg-[#FAF7F2] border-stone-300 hover:border-stone-400"
          }`}
        >
          <div
            className={`p-2 rounded-lg shrink-0 ${
              value.payment_method === "online_transfer"
                ? "bg-[#D94E1F] text-white"
                : "bg-white border border-stone-200 text-zinc-700"
            }`}
          >
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-zinc-900">
              Online Transfer
            </p>
            <p className="text-[11px] text-zinc-600 mt-0.5 leading-snug">
              Raast, JazzCash, Easypaisa, or Bank Transfer.
            </p>
          </div>
        </button>
      </div>

      {/* Expandable Raast / Wallet Transfer Instructions */}
      {value.payment_method === "online_transfer" && (
        <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D94E1F]">
                {bankLabel}
              </p>
              <p className="text-xs text-zinc-700 mt-0.5">
                Account Title:{" "}
                <strong className="text-zinc-900">{accountTitle}</strong>
              </p>
              <p className="text-sm font-mono font-extrabold text-zinc-900 mt-0.5">
                {raastOrMobileNumber}
              </p>
            </div>

            <button
              type="button"
              onClick={handleCopyAccount}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-[#F3EFE6] border border-stone-300 text-xs font-bold text-zinc-900 px-3 py-2 rounded-lg transition-colors cursor-pointer"
            >
              {copied ? (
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
              value={value.payment_reference || ""}
              onChange={(e) =>
                onChange({
                  payment_method: "online_transfer",
                  payment_status: "pending_verification",
                  payment_reference: e.target.value,
                })
              }
              placeholder="e.g. TID 8492019482 or last 6 digits"
              className="w-full bg-white border border-stone-300 rounded-xl px-3.5 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
            />
          </div>

          <p className="text-[11px] text-zinc-600 flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 text-[#D94E1F] shrink-0 mt-0.5" />
            <span>
              Transfer <strong>Rs. {totalAmount.toLocaleString()}</strong> and
              enter your TID above. Our dispatch team verifies transfers
              immediately upon order placement.
            </span>
          </p>
        </div>
      )}

      {value.payment_method === "cod" && (
        <p className="text-[11px] text-zinc-600 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span>
            Please keep exact change of{" "}
            <strong className="text-zinc-900">
              Rs. {totalAmount.toLocaleString()}
            </strong>{" "}
            ready for a faster doorstep handover.
          </span>
        </p>
      )}
    </div>
  );
}