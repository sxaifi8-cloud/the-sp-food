import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import type { LegalContent } from "@/data/legal";

export default function LegalPage({ page }: { page: LegalContent }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#1C2029] text-white">
      <header className="bg-[#242934] border-b border-white/15">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center">
          <Link href="/" className="text-sm font-semibold text-[#FFD43B] hover:underline">
            &larr; Back to The SP Food
          </Link>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-10 w-full flex-1 space-y-6">
        <h1 className="text-2xl sm:text-3xl font-bold">{page.title}</h1>
        <p className="text-slate-100">{page.intro}</p>
        {page.sections.map((s) => (
          <section key={s.heading} className="space-y-1.5">
            <h2 className="text-base font-semibold text-[#FFD43B]">{s.heading}</h2>
            <p className="text-sm leading-relaxed text-slate-100">{s.body}</p>
          </section>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}
