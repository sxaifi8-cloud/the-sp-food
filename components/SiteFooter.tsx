"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Phone, MessageCircle, Clock } from "lucide-react";

const AREAS = ["D Ground", "Samanabad", "Satiana Road", "People's Colony 1 & 2", "Madina Town"];

const COLUMNS = [
  {
    title: "Help",
    links: [
      { label: "Track My Order", href: "/orders" },
      { label: "Complaints", href: "/complaints" },
      { label: "Refund Policy", href: "/refund" },
      { label: "Contact Us", href: "/contact" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Terms & Conditions", href: "/terms" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Careers", href: "/careers" },
      { label: "List Your Restaurant", href: "/partner" },
      { label: "Restaurant Owner Login", href: "/owner" },
    ],
  },
];

export default function SiteFooter() {
  const [year, setYear] = useState(2026);
  useEffect(() => setYear(new Date().getFullYear()), []);

  return (
    <footer className="mt-12 border-t border-white/15 bg-[#242934]">
      <div className="max-w-6xl mx-auto px-4 py-10 grid grid-cols-2 lg:grid-cols-4 gap-8 text-xs tracking-wide">
        <div className="col-span-2 lg:col-span-1 space-y-3">
          <div className="flex items-center gap-3">
            <img src="/logo.png?v=3" alt="The SP Food" className="w-11 h-11 rounded-full object-cover border-2 border-[#FFD43B]" />
            <span className="font-bold text-lg text-[#FFD43B]">The SP Food</span>
          </div>
          <p className="text-slate-100 leading-relaxed">Signature plates delivered across Faisalabad.</p>
          <ul className="space-y-2 text-white font-medium">
            <li className="flex items-center gap-2"><Phone className="w-4 h-4 text-[#FFD43B]" /><a href="tel:+923328600449">+92 332 860 0449</a></li>
            <li className="flex items-center gap-2"><MessageCircle className="w-4 h-4 text-emerald-400" /><a href="https://wa.me/923328600449">WhatsApp us</a></li>
            <li className="flex items-center gap-2"><Clock className="w-4 h-4 text-[#FF8A50]" />Daily 12 PM - 2 AM</li>
          </ul>
        </div>

        {COLUMNS.map((col) => (
          <div key={col.title} className="space-y-2.5">
            <h3 className="text-[#FFD43B] font-bold uppercase tracking-widest text-[11px]">{col.title}</h3>
            <ul className="space-y-2 text-white font-medium">
              {col.links.map((l) => (
                <li key={l.href}><Link href={l.href} className="hover:text-[#FFD43B]">{l.label}</Link></li>
              ))}
            </ul>
          </div>
        ))}

        <div className="space-y-2.5">
          <h3 className="text-[#FFD43B] font-bold uppercase tracking-widest text-[11px]">We deliver in</h3>
          <ul className="space-y-2 text-white font-medium">
            {AREAS.map((a) => (<li key={a}>{a}</li>))}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/15 py-4 text-center text-xs font-medium text-slate-100">
        &copy; {year} The SP Food (thespfood.pk) &bull; All rights reserved.
      </div>
    </footer>
  );
}