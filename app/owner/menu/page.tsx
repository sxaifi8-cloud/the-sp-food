// app/owner/menu/page.tsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Pencil, Plus, Scale, Search, Trash2, Upload, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface Variant {
  name: string;
  price: number;
}

interface Item {
  id: string;
  name: string;
  price: number;
  category: string | null;
  description: string | null;
  image_url: string | null;
  is_available: boolean;
  variants: Variant[] | null;
  is_weight_based: boolean | null;
  price_per_kg: number | null;
  min_weight_grams: number | null;
  weight_step_grams: number | null;
}

type PricingMode = "single" | "variants" | "weight";

interface FormVariant {
  name: string;
  price: string;
}

interface FormState {
  name: string;
  price: string;
  category: string;
  description: string;
  image_url: string;
  pricingMode: PricingMode;
  variants: FormVariant[];
  price_per_kg: string;
  min_weight_grams: string;
  weight_step_grams: string;
}

const EMPTY: FormState = {
  name: "",
  price: "",
  category: "Main",
  description: "",
  image_url: "",
  pricingMode: "single",
  variants: [],
  price_per_kg: "",
  min_weight_grams: "250",
  weight_step_grams: "250",
};

const QUICK_VARIANTS = ["Small", "Medium", "Large", "Half", "Full", "Regular", "Family"];
const COLS =
  "id, name, price, category, description, image_url, is_available, variants, is_weight_based, price_per_kg, min_weight_grams, weight_step_grams";

const baseInput =
  "bg-[#FAF7F2] border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#D94E1F] focus:ring-2 focus:ring-[#D94E1F]/15 transition-all";
const input = `w-full ${baseInput}`;
const primary =
  "bg-[#D94E1F] hover:bg-[#BD3F14] disabled:opacity-50 text-sm font-bold px-5 py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors";
const secondary =
  "bg-white hover:bg-stone-100 border border-stone-300 text-xs font-bold px-3 py-2 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors";
const white = { color: "#fff" };

// Centre-crops to a square and shrinks the file to under 100 KB
async function compress(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");

  let size = Math.min(800, side);
  let quality = 0.85;
  while (true) {
    canvas.width = canvas.height = size;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob) throw new Error("Could not process image");
    if (blob.size <= 100 * 1024 || size <= 300) return blob;
    if (quality > 0.55) quality -= 0.1;
    else size = Math.round(size * 0.85);
  }
}

export default function OwnerMenuPage() {
  const [state, setState] = useState<"loading" | "ready" | "none">("loading");
  const [rest, setRest] = useState({ id: "", name: "" });
  const [items, setItems] = useState<Item[]>([]);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [customVariantName, setCustomVariantName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  const fail = (text: string) => setNotice({ text, error: true });

  const loadItems = useCallback(async (restaurantId: string) => {
    const { data, error } = await createClient()
      .from("menu_items")
      .select(COLS)
      .eq("restaurant_id", restaurantId)
      .order("category")
      .order("name");
    if (error) setNotice({ text: "Could not load menu: " + error.message, error: true });
    else setItems(data as Item[]);
  }, []);

  useEffect(() => {
    const init = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return setState("none");
      const { data } = await supabase
        .from("restaurants")
        .select("id, name")
        .eq("owner_id", user.id)
        .limit(1)
        .maybeSingle();
      if (!data) return setState("none");
      setRest(data);
      await loadItems(data.id);
      setState("ready");
    };
    init();
  }, [loadItems]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const categories = useMemo(
    () => Array.from(new Set(items.map((i) => i.category || "Main"))).sort(),
    [items]
  );
  const activeCategory = categories.includes(category) ? category : "All";
  const visible = items.filter(
    (i) =>
      (activeCategory === "All" || (i.category || "Main") === activeCategory) &&
      i.name.toLowerCase().includes(query.trim().toLowerCase())
  );
  const available = items.filter((i) => i.is_available).length;

  const openForm = (item?: Item) => {
    setEditingId(item?.id ?? null);
    setCustomVariantName("");
    if (item) {
      const hasVariants = Array.isArray(item.variants) && item.variants.length > 0;
      const pricingMode: PricingMode = item.is_weight_based
        ? "weight"
        : hasVariants
        ? "variants"
        : "single";

      setForm({
        name: item.name,
        price: String(item.price),
        category: item.category || "Main",
        description: item.description || "",
        image_url: item.image_url || "",
        pricingMode,
        variants: hasVariants
          ? item.variants!.map((v) => ({ name: v.name, price: String(v.price) }))
          : [],
        price_per_kg: item.price_per_kg ? String(item.price_per_kg) : String(item.price),
        min_weight_grams: String(item.min_weight_grams || 250),
        weight_step_grams: String(item.weight_step_grams || 250),
      });
    } else {
      setForm(EMPTY);
    }
    setNotice(null);
    setFormOpen(true);
  };

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const addVariantByName = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    const exists = form.variants.some((v) => v.name.trim().toLowerCase() === clean.toLowerCase());
    if (exists) {
      fail(`"${clean}" is already added.`);
      return;
    }
    setForm((f) => ({
      ...f,
      variants: [...f.variants, { name: clean, price: "" }],
    }));
  };

  const handleAddCustomVariant = () => {
    if (!customVariantName.trim()) {
      fail("Type a custom variant name first (e.g., Family Pack).");
      return;
    }
    addVariantByName(customVariantName);
    setCustomVariantName("");
  };

  const updateVariant = (idx: number, key: keyof FormVariant, value: string) => {
    setForm((f) => ({
      ...f,
      variants: f.variants.map((v, i) => (i === idx ? { ...v, [key]: value } : v)),
    }));
  };

  const removeVariant = (idx: number) => {
    setForm((f) => ({
      ...f,
      variants: f.variants.filter((_, i) => i !== idx),
    }));
  };

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) return fail("Please choose a photo under 8 MB.");
    setUploading(true);
    try {
      const storage = createClient().storage.from("food-images");
      const path = `dishes/${rest.id}/${Date.now()}.jpg`;
      const { error } = await storage.upload(path, await compress(file), { contentType: "image/jpeg" });
      if (error) fail("Upload failed: " + error.message);
      else set("image_url", storage.getPublicUrl(path).data.publicUrl);
    } catch {
      fail("That image could not be read. Try a JPG or PNG.");
    } finally {
      setUploading(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) return fail("Enter a dish name.");
    if (items.some((i) => i.id !== editingId && i.name.trim().toLowerCase() === name.toLowerCase()))
      return fail("A dish with this name already exists.");

    let basePrice = 0;
    let cleanVariants: Variant[] = [];
    let isWeightBased = false;
    let pricePerKg: number | null = null;
    let minGrams = 250;
    let stepGrams = 250;

    if (form.pricingMode === "single") {
      basePrice = Number(form.price);
      if (!(basePrice > 0)) return fail("Enter a price above 0.");
    } else if (form.pricingMode === "variants") {
      const filled = form.variants.filter((v) => v.name.trim() || v.price.trim());
      if (filled.length === 0) return fail("Add at least one variant (or use a quick option above).");

      const seenNames = new Set<string>();
      for (const v of filled) {
        const vName = v.name.trim();
        const vPrice = Number(v.price);
        if (!vName) return fail("Every variant needs a name.");
        if (!(vPrice > 0)) return fail(`Enter a valid price above 0 for "${vName}".`);
        const key = vName.toLowerCase();
        if (seenNames.has(key)) return fail(`Duplicate variant name "${vName}".`);
        seenNames.add(key);
        cleanVariants.push({ name: vName, price: vPrice });
      }

      basePrice = Math.min(...cleanVariants.map((v) => v.price));
    } else if (form.pricingMode === "weight") {
      isWeightBased = true;
      pricePerKg = Number(form.price_per_kg);
      minGrams = Number(form.min_weight_grams);
      stepGrams = Number(form.weight_step_grams);
      if (!(pricePerKg > 0)) return fail("Enter a valid price per 1 kg.");
      if (!(minGrams >= 50)) return fail("Minimum weight should be at least 50 grams.");
      if (!(stepGrams >= 50)) return fail("Weight step should be at least 50 grams.");
      basePrice = pricePerKg;
    }

    setBusy(true);
    const payload = {
      name,
      price: basePrice,
      category: form.category.trim() || "Main",
      description: form.description.trim() || null,
      image_url: form.image_url.trim() || null,
      variants: cleanVariants,
      is_weight_based: isWeightBased,
      price_per_kg: pricePerKg,
      min_weight_grams: isWeightBased ? minGrams : null,
      weight_step_grams: isWeightBased ? stepGrams : null,
    };

    const table = createClient().from("menu_items");
    const { data, error } = editingId
      ? await table.update(payload).eq("id", editingId).eq("restaurant_id", rest.id).select("id")
      : await table.insert({ ...payload, restaurant_id: rest.id, is_available: true }).select("id");
    setBusy(false);

    if (error) return fail(error.message);
    if (!data?.length) return fail("Nothing was saved. You may not have permission.");
    setFormOpen(false);
    setNotice({ text: `${name} ${editingId ? "updated" : "added"}.` });
    loadItems(rest.id);
  };

  const toggle = async (item: Item) => {
    const flip = (value: boolean) =>
      setItems((list) => list.map((i) => (i.id === item.id ? { ...i, is_available: value } : i)));
    flip(!item.is_available);
    const { data, error } = await createClient()
      .from("menu_items")
      .update({ is_available: !item.is_available })
      .eq("id", item.id)
      .eq("restaurant_id", rest.id)
      .select("id");
    if (error || !data?.length) {
      flip(item.is_available);
      fail(error?.message || "Could not change availability.");
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    const { data, error } = await createClient()
      .from("menu_items")
      .delete()
      .eq("id", deleting.id)
      .eq("restaurant_id", rest.id)
      .select("id");
    setBusy(false);
    setDeleting(null);
    if (error?.code === "23503") return fail("This dish is part of past orders. Mark it Sold Out instead.");
    if (error || !data?.length) return fail(error?.message || "Could not delete this dish.");
    setNotice({ text: `${deleting.name} deleted.` });
    loadItems(rest.id);
  };

  if (state !== "ready") {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center gap-3 px-4 text-sm font-semibold text-zinc-900">
        <p>{state === "loading" ? "Loading menu..." : "No restaurant is linked to this account."}</p>
        {state === "none" && (
          <Link href="/owner" className="text-[#D94E1F] underline">
            Back to Kitchen Studio
          </Link>
        )}
      </div>
    );
  }

  const perKgNum = Number(form.price_per_kg) || 0;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-zinc-900 pb-24">
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/owner" aria-label="Back" className="bg-white border border-stone-300 p-2 rounded-full">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl font-extrabold">{rest.name}</h1>
              <p className="text-xs text-zinc-600">Menu management</p>
            </div>
          </div>
          <button type="button" onClick={() => openForm()} className={primary} style={white}>
            <Plus className="w-4 h-4" /> Add Dish
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            ["Total dishes", items.length],
            ["In stock", available],
            ["Sold out", items.length - available],
          ].map(([label, value]) => (
            <div key={label} className="bg-white border border-stone-200 rounded-2xl p-4">
              <p className="text-xs font-semibold text-zinc-600">{label}</p>
              <p className="text-2xl font-extrabold">{value}</p>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D94E1F]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dishes"
              aria-label="Search dishes"
              className={input + " pl-10"}
            />
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {["All", ...categories].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-bold ${
                  activeCategory === c ? "bg-[#D94E1F] border-[#D94E1F]" : "bg-white border-stone-300"
                }`}
                style={activeCategory === c ? white : undefined}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-zinc-600">
            {items.length === 0 ? "Your menu is empty. Add your first dish." : "No dishes match your search."}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visible.map((item) => {
              const hasVariants = Array.isArray(item.variants) && item.variants.length > 0;
              return (
                <article
                  key={item.id}
                  className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3 hover:shadow-md transition-shadow"
                >
                  <div className="flex gap-3">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="w-20 h-20 rounded-xl object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-xl bg-[#F3EFE6] flex items-center justify-center text-[10px] text-zinc-500 shrink-0">
                        No photo
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <h2 className="font-bold truncate">{item.name}</h2>
                      <p className="text-xs text-zinc-600">{item.category || "Main"}</p>
                      <p className="text-xs text-zinc-600 line-clamp-2">{item.description}</p>

                      {item.is_weight_based && item.price_per_kg ? (
                        <p className="font-extrabold text-[#D94E1F] flex items-center gap-1 pt-0.5">
                          <Scale className="w-3.5 h-3.5" />
                          Rs. {item.price_per_kg.toLocaleString()} / kg
                        </p>
                      ) : hasVariants ? (
                        <p className="font-extrabold text-[#D94E1F] pt-0.5">
                          From Rs. {item.price.toLocaleString()}
                        </p>
                      ) : (
                        <p className="font-extrabold text-[#D94E1F] pt-0.5">
                          Rs. {item.price.toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>

                  {item.is_weight_based && (
                    <div className="text-[11px] bg-[#FAF7F2] border border-stone-200 rounded-lg px-2.5 py-1.5 text-zinc-700">
                      Sold by weight: min <b>{item.min_weight_grams || 250}g</b>, step{" "}
                      <b>{item.weight_step_grams || 250}g</b>
                    </div>
                  )}

                  {!item.is_weight_based && hasVariants && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.variants!.map((v, idx) => (
                        <span
                          key={`${v.name}-${idx}`}
                          className="text-[11px] font-semibold bg-[#FAF7F2] border border-stone-200 rounded-lg px-2 py-0.5 text-zinc-800"
                        >
                          {v.name}: Rs. {v.price.toLocaleString()}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 border-t border-stone-200 pt-3">
                    <button
                      type="button"
                      onClick={() => toggle(item)}
                      aria-pressed={item.is_available}
                      className={
                        "text-xs font-bold px-3 py-2 rounded-full border " +
                        (item.is_available
                          ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                          : "bg-zinc-200 text-zinc-800 border-zinc-300")
                      }
                    >
                      {item.is_available ? "In Stock" : "Sold Out"}
                    </button>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => openForm(item)} className={secondary}>
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(item)}
                        className={secondary + " text-rose-700"}
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={save}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-white rounded-2xl p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between pb-1 border-b border-stone-100">
              <h2 className="text-lg font-extrabold">{editingId ? "Edit dish" : "Add new dish"}</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="text-xs font-bold text-zinc-700 block mb-1">Dish name</label>
                <input
                  required
                  autoFocus
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder="e.g., Sajji Plus Rice"
                  className={input}
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-700 block mb-1">Category</label>
                <input
                  list="categories"
                  value={form.category}
                  onChange={(e) => set("category", e.target.value)}
                  placeholder="e.g., Main, Karahi, Fish, Pizza"
                  className={input}
                />
                <datalist id="categories">
                  {categories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Pricing Mode Switcher */}
            <div className="space-y-3 bg-[#FAF7F2] border border-stone-200 rounded-xl p-3.5">
              <p className="text-xs font-bold text-zinc-900">Pricing type</p>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: "single", label: "Single price" },
                  { id: "variants", label: "Variants" },
                  { id: "weight", label: "By weight" },
                ].map((tab) => {
                  const active = form.pricingMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => set("pricingMode", tab.id as PricingMode)}
                      style={active ? white : undefined}
                      className={`rounded-lg py-2 text-xs font-bold border transition-colors ${
                        active
                          ? "bg-[#D94E1F] border-[#D94E1F] shadow-sm"
                          : "bg-white border-stone-300 text-zinc-800 hover:bg-stone-100"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {form.pricingMode === "single" && (
                <div>
                  <label className="text-[11px] font-semibold text-zinc-600 block mb-1">Price (Rs.)</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={form.price}
                    onChange={(e) => set("price", e.target.value)}
                    placeholder="e.g., 1400"
                    className={input + " bg-white"}
                  />
                </div>
              )}

              {form.pricingMode === "variants" && (
                <div className="space-y-3 pt-1">
                  {/* Quick add chips */}
                  <div>
                    <p className="text-[11px] font-semibold text-zinc-600 mb-1.5">Quick add size / portion:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_VARIANTS.map((preset) => {
                        const alreadyAdded = form.variants.some(
                          (v) => v.name.trim().toLowerCase() === preset.toLowerCase()
                        );
                        return (
                          <button
                            key={preset}
                            type="button"
                            disabled={alreadyAdded}
                            onClick={() => addVariantByName(preset)}
                            className={`text-[11px] font-bold border rounded-full px-2.5 py-1 inline-flex items-center gap-1 transition-colors ${
                              alreadyAdded
                                ? "bg-emerald-50 border-emerald-300 text-emerald-800 cursor-default"
                                : "bg-white border-stone-300 text-zinc-800 hover:border-[#D94E1F] hover:text-[#D94E1F]"
                            }`}
                          >
                            {alreadyAdded ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                            {preset}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Variant rows with clear grid */}
                  {form.variants.length > 0 ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-[1fr_115px_38px] gap-2 px-0.5 text-[11px] font-semibold text-zinc-600">
                        <span>Variant / Size Name</span>
                        <span>Price (Rs.)</span>
                        <span />
                      </div>
                      {form.variants.map((v, idx) => (
                        <div key={idx} className="grid grid-cols-[1fr_115px_38px] gap-2 items-center">
                          <input
                            type="text"
                            value={v.name}
                            onChange={(e) => updateVariant(idx, "name", e.target.value)}
                            placeholder="e.g., Half, Full"
                            className={`w-full min-w-0 ${baseInput} bg-white`}
                          />
                          <input
                            type="number"
                            min={1}
                            value={v.price}
                            onChange={(e) => updateVariant(idx, "price", e.target.value)}
                            placeholder="Rs."
                            className={`w-full min-w-0 ${baseInput} bg-white`}
                          />
                          <button
                            type="button"
                            onClick={() => removeVariant(idx)}
                            aria-label={`Remove ${v.name || "variant"}`}
                            className="h-[42px] w-[38px] flex items-center justify-center rounded-xl border border-stone-300 bg-white text-rose-700 hover:bg-rose-50 transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-white border border-dashed border-stone-300 rounded-xl p-3 text-center text-xs text-zinc-500">
                      Click a quick option above or type a custom variant below.
                    </div>
                  )}

                  {/* Custom variant adder */}
                  <div className="pt-1 border-t border-stone-200/80">
                    <label className="text-[11px] font-semibold text-zinc-600 block mb-1.5">
                      Add custom variant
                    </label>
                    <div className="flex gap-2 items-center">
                      <input
                        type="text"
                        value={customVariantName}
                        onChange={(e) => setCustomVariantName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddCustomVariant();
                          }
                        }}
                        placeholder="e.g., Double Plate, 1.5 Litre"
                        className={`flex-1 min-w-0 ${baseInput} bg-white`}
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomVariant}
                        style={white}
                        className="bg-zinc-900 hover:bg-zinc-800 text-xs font-bold px-4 h-[42px] rounded-xl inline-flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {form.pricingMode === "weight" && (
                <div className="space-y-2.5 pt-1">
                  <div>
                    <label className="text-[11px] font-semibold text-zinc-600 block mb-1">
                      Price per 1 Kg (1000g) in Rs.
                    </label>
                    <input
                      required
                      type="number"
                      min={1}
                      value={form.price_per_kg}
                      onChange={(e) => set("price_per_kg", e.target.value)}
                      placeholder="e.g., 2400"
                      className={input + " bg-white"}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-zinc-600 block mb-1">
                        Min order (grams)
                      </label>
                      <input
                        required
                        type="number"
                        min={50}
                        step={50}
                        value={form.min_weight_grams}
                        onChange={(e) => set("min_weight_grams", e.target.value)}
                        className={input + " bg-white"}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-zinc-600 block mb-1">
                        Step (grams)
                      </label>
                      <input
                        required
                        type="number"
                        min={50}
                        step={50}
                        value={form.weight_step_grams}
                        onChange={(e) => set("weight_step_grams", e.target.value)}
                        className={input + " bg-white"}
                      />
                    </div>
                  </div>
                  {perKgNum > 0 && (
                    <div className="bg-white border border-stone-200 rounded-lg p-2.5 text-[11px] text-zinc-700 space-y-1">
                      <p className="font-bold text-zinc-900">Auto-calculated customer prices:</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {[250, 500, 750, 1000].map((g) => (
                          <span key={g}>
                            <b>{g === 1000 ? "1 kg" : `${g}g`}:</b> Rs.{" "}
                            {Math.round((perKgNum / 1000) * g).toLocaleString()}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-700 block mb-1">Description</label>
              <textarea
                rows={3}
                maxLength={200}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="Short description"
                className={input}
              />
            </div>

            <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-3 text-xs text-zinc-700 space-y-1">
              <p className="font-bold text-zinc-900">Photo guidelines</p>
              <p>Shape: square (1:1). Best size: 800 × 800 px.</p>
              <p>File size: under 100 KB. Formats: JPG, PNG or WebP (up to 8 MB to upload).</p>
              <p>Uploaded photos are cropped from the centre and compressed for you, so keep the dish in the middle.</p>
              <p>Pasted image links are not resized, so use a square image under 100 KB.</p>
            </div>
            <label className={secondary + " cursor-pointer"}>
              <Upload className="w-4 h-4" /> {uploading ? "Uploading..." : "Upload photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading}
                onChange={upload}
                className="hidden"
              />
            </label>
            <input
              type="url"
              value={form.image_url}
              onChange={(e) => set("image_url", e.target.value)}
              placeholder="Or paste image URL"
              className={input}
            />
            {form.image_url && (
              <img src={form.image_url} alt="Preview" className="w-32 h-32 rounded-xl object-cover" />
            )}
            <button type="submit" disabled={busy || uploading} className={primary + " w-full"} style={white}>
              {busy ? "Saving..." : editingId ? "Save changes" : "Add to menu"}
            </button>
          </form>
        </div>
      )}

      {deleting && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div role="alertdialog" aria-modal="true" className="w-full max-w-sm bg-white rounded-2xl p-5 space-y-4">
            <p className="font-bold">Delete “{deleting.name}”? This cannot be undone.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleting(null)} className={secondary}>
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={remove}
                className="bg-rose-700 text-xs font-bold px-4 py-2 rounded-xl disabled:opacity-50"
                style={white}
              >
                {busy ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] w-max max-w-[90vw] rounded-xl px-4 py-3 text-sm font-bold shadow-lg ${
            notice.error ? "bg-rose-700" : "bg-emerald-700"
          }`}
          style={white}
        >
          {notice.text}
        </div>
      )}
    </div>
  );
}