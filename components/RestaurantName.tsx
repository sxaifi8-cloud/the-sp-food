"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function RestaurantName({ id }: { id: string }) {
  const [name, setName] = useState("this restaurant");
  useEffect(() => {
    createClient().from("restaurants").select("name").eq("id", id).maybeSingle()
      .then(({ data }) => data && setName(data.name));
  }, [id]);
  return <>{name}</>;
}