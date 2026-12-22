// components/NearbyDishes.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { calculateDeliveryFee } from "@/data/areas";
import type { Restaurant } from "@/types";

interface Dish {
  id: string;
  name: string;
  price: number;
  discount_percent?: number | null;
  image_url?: string | null;
  restaurant_id: string;
}

export default function NearbyDishes({
  restaurants,
  area,
}: {
  restaurants: Restaurant[];
  area: string;
}) {
  const [dishes, setDishes] = useState<Dish[]>([]);

  // The six closest kitchens to the chosen area
  const nearest = useMemo(
    () =>
      [...restaurants]
        .sort(
          (a, b) =>
            calculateDeliveryFee(a.area, area).distanceKm -
            calculateDeliveryFee(b.area, area).distanceKm
        )
        .slice(0, 6),
    [restaurants, area]
  );

  useEffect(() => {
    let active = true;
    const load = async () => {
      const supabase = createClient();
      // A few dishes per kitchen, so one big menu cannot fill the row
      const results = await Promise.all(
        nearest.map((r) =>
          supabase.from("menu_items").select("*").eq("restaurant_id", r.id).limit(2)
        )
      );
      if (active) setDishes(results.flatMap((x) => (x.data ?? []) as Dish[]));
    };
    load();
    return () => {
      active = false;
    };
  }, [nearest]);

  if (dishes.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-lg sm:text-xl font-semibold text-white">
        {area ? `Dishes near ${area}` : "Dishes to try"}
      </h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {dishes.slice(0, 8).map((dish) => {
          const store = nearest.find((r) => r.id === dish.restaurant_id);
          if (!store) return null;
          const off = dish.discount_percent || store.discount_percent || 0;
          const image = dish.image_url || store.image_url;
          return (
            <Link
              key={dish.id}
              href={`/restaurants/${store.slug}`}
              className="bg-[#242934] border border-white/15 hover:border-[#FFD43B] rounded-2xl overflow-hidden"
            >
              {image && (
                <img src={image} alt={dish.name} loading="lazy" className="h-28 w-full object-cover" />
              )}
              <div className="p-3 space-y-1">
                <h3 className="text-sm font-semibold text-white truncate">{dish.name}</h3>
                <p className="text-xs text-[#FF8A50] truncate">{store.name}</p>
                <p className="text-sm font-bold text-[#FFD43B]">
                  Rs. {Math.round(dish.price * (1 - off / 100))}
                </p>
                <p className="text-[11px] text-slate-100">
                  {store.delivery_minutes} min
                  {area && `, delivery Rs. ${calculateDeliveryFee(store.area, area).fee}`}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}