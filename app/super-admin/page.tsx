// app/super-admin/page.tsx
"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldAlert,
  AlertTriangle,
  Store,
  Phone,
  RefreshCw,
  ChefHat,
  Bike,
  Flame,
  Coins,
  CheckCircle2,
  LogOut,
  Search,
  X,
  Plus,
  Download,
  SlidersHorizontal,
  MapPin,
  Clock,
  Tag,
  Save,
  ExternalLink,
  Upload,
  Receipt,
  User,
  UserCheck,
  Mail,
  Trash2,
  Pencil,
  Power,
  Archive,
  RotateCcw,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { FAISALABAD_AREAS } from "@/data/areas";
import RiderApplicationsPanel from "./RiderApplicationsPanel";

interface SuperOrderItem {
  id: string;
  quantity: number;
  price: number;
  menu_items: { name: string } | null;
}

interface SuperOrder {
  id: string;
  customer_id: string | null;
  restaurant_id: string;
  status:
    | "pending"
    | "preparing"
    | "ready"
    | "picked_up"
    | "delivered"
    | "cancelled";
  customer_name: string | null;
  customer_phone: string | null;
  delivery_area: string | null;
  delivery_address: string;
  delivery_fee?: number;
  total_amount: number;
  created_at: string;
  rider_name: string | null;
  rider_phone: string | null;
  restaurants: { id: string; name: string; area: string; slug?: string } | null;
  order_items: SuperOrderItem[];
}

interface ProfileRecord {
  id: string;
  email?: string | null;
  full_name?: string | null;
  name?: string | null;
  phone?: string | null;
  role?: string | null;
}

interface RestaurantRecord {
  id: string;
  name: string;
  slug: string;
  cuisine: string;
  area: string;
  address?: string | null;
  description: string | null;
  image_url: string | null;
  rating: number;
  delivery_time: string;
  delivery_minutes: number;
  discount_percent: number;
  price_tier: number;
  deal_banner?: string | null;
  owner_id?: string | null;
  owner_name?: string | null;
  owner_email?: string | null;
  owner_phone?: string | null;
  is_open?: boolean | null;
  is_archived?: boolean | null;
}

interface ResolvedRestaurantProfile {
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  streetAddress: string;
  sourceLabel: string;
}

interface PartnerRequestRecord {
  id: string;
  user_id: string | null;
  restaurant_name: string;
  owner_name: string;
  owner_phone: string;
  owner_email: string;
  area: string;
  cuisine: string;
  delivery_time: string;
  discount_percent: number;
  deal_banner: string | null;
  description: string | null;
  image_url: string | null;
  status: "pending" | "approved" | "rejected" | string;
  created_at: string;
}

const DELAY_THRESHOLD_MINS = 25;

const QUICK_FAISALABAD_ZONES = Array.from(
  new Set([
    "Satiana Road",
    "D Ground",
    "Kohinoor",
    "People's Colony No. 1",
    "People's Colony No. 2",
    "Madina Town",
    ...FAISALABAD_AREAS,
  ])
);

const STATUS_BADGE: Record<SuperOrder["status"], string> = {
  pending: "bg-amber-100 text-amber-900 border-amber-300",
  preparing: "bg-orange-100 text-orange-900 border-orange-300",
  ready: "bg-sky-100 text-sky-900 border-sky-300",
  picked_up: "bg-purple-100 text-purple-900 border-purple-300",
  delivered: "bg-emerald-100 text-emerald-900 border-emerald-300",
  cancelled: "bg-rose-100 text-rose-900 border-rose-300",
};

/* Forces readable text on coloured buttons even if a global stylesheet
   overrides button/link text colour. */
const SA_BUTTON_CSS = `
.sa-root .sa-on-dark,
.sa-root .sa-on-dark * { color: #ffffff !important; }
`;

async function compressImageFile(file: File): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const maxWidth = 900;
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => resolve(blob || file), "image/jpeg", 0.82);
    };
    img.src = url;
  });
}

function parseDeliveryMinutes(label: string | null | undefined): number {
  if (!label) return 30;
  const match = label.match(/\d+/);
  return match ? Number.parseInt(match[0], 10) || 30 : 30;
}

export default function SuperAdminPage() {
  const router = useRouter();
  const [authState, setAuthState] = useState<
    "checking" | "authorized" | "unauthorized"
  >("checking");
  const [orders, setOrders] = useState<SuperOrder[]>([]);
  const [restaurants, setRestaurants] = useState<RestaurantRecord[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, ProfileRecord>>(
    {}
  );
  const [partnerRequests, setPartnerRequests] = useState<
    PartnerRequestRecord[]
  >([]);
  const [openComplaintsCount, setOpenComplaintsCount] = useState<number>(0);
  const [pendingRiderApps, setPendingRiderApps] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Archived Filter & Restaurant Action State
  const [showArchived, setShowArchived] = useState(false);
  const [restaurantActionId, setRestaurantActionId] = useState<string | null>(
    null
  );
  const [restaurantNotice, setRestaurantNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Partner Request Approval State
  const [processingReqId, setProcessingReqId] = useState<string | null>(null);
  const [partnerNotice, setPartnerNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Global Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [rewardedOrderId, setRewardedOrderId] = useState<string | null>(null);
  const [now, setNow] = useState<number>(0);

  // Order Detail Pop-Up Modal State
  const [selectedOrder, setSelectedOrder] = useState<SuperOrder | null>(null);
  const [updatingOrderStatus, setUpdatingOrderStatus] = useState(false);

  // Restaurant Slide-Over Drawer State
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"edit" | "create">("edit");
  const [activeRestaurant, setActiveRestaurant] =
    useState<RestaurantRecord | null>(null);
  const [savingRest, setSavingRest] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [restSaveMsg, setRestSaveMsg] = useState("");

  // Restaurant Form Fields
  const [formName, setFormName] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [formCuisine, setFormCuisine] = useState("Burgers & Fast Food");
  const [formArea, setFormArea] = useState("Satiana Road");
  const [formAddress, setFormAddress] = useState("");
  const [formOwnerName, setFormOwnerName] = useState("");
  const [formOwnerEmail, setFormOwnerEmail] = useState("");
  const [formOwnerPhone, setFormOwnerPhone] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formImageUrl, setFormImageUrl] = useState("");
  const [formDeliveryTime, setFormDeliveryTime] = useState("25-35 min");
  const [formDeliveryMins, setFormDeliveryMins] = useState(30);
  const [formDiscount, setFormDiscount] = useState(0);
  const [formPriceTier, setFormPriceTier] = useState(2);
  const [formIsOpen, setFormIsOpen] = useState(true);

  const fetchDashboardData = useCallback(async () => {
    const supabase = createClient();

    const [ordersRes, restRes, reqRes, complaintsRes, profilesRes] =
      await Promise.all([
        supabase
          .from("orders")
          .select(
            `
            id, customer_id, restaurant_id, status, customer_name, customer_phone,
            delivery_area, delivery_address, delivery_fee, total_amount, created_at,
            rider_name, rider_phone,
            restaurants ( id, name, area, slug ),
            order_items ( id, quantity, price, menu_items ( name ) )
          `
          )
          .order("created_at", { ascending: false }),
        supabase
          .from("restaurants")
          .select("*")
          .order("name", { ascending: true }),
        supabase
          .from("partner_requests")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("complaints")
          .select("id", { count: "exact", head: true })
          .in("status", ["open", "investigating"]),
        supabase.from("profiles").select("*"),
      ]);

    if (!ordersRes.error && ordersRes.data) {
      const fetched = ordersRes.data as unknown as SuperOrder[];
      setOrders(fetched);
      setSelectedOrder((prev) =>
        prev ? fetched.find((o) => o.id === prev.id) || null : null
      );
    }
    if (!restRes.error && restRes.data) {
      setRestaurants(restRes.data as RestaurantRecord[]);
    }
    if (!reqRes.error && reqRes.data) {
      setPartnerRequests(reqRes.data as PartnerRequestRecord[]);
    }
    if (!complaintsRes.error && typeof complaintsRes.count === "number") {
      setOpenComplaintsCount(complaintsRes.count);
    }
    if (!profilesRes.error && profilesRes.data) {
      const map: Record<string, ProfileRecord> = {};
      for (const p of profilesRes.data as ProfileRecord[]) {
        map[p.id] = p;
      }
      setProfilesMap(map);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const checkRole = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setAuthState("unauthorized");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      const emailLower = (user.email || "").toLowerCase().trim();
      const hasAdminFlag =
        Boolean(profile?.is_super_admin) ||
        Boolean(profile?.is_admin) ||
        profile?.role === "admin" ||
        profile?.role === "super_admin" ||
        emailLower === "sxaifi12@gmail.com";

      if (hasAdminFlag) {
        setAuthState("authorized");
      } else {
        setAuthState("unauthorized");
      }
    };

    checkRole();
  }, []);

  useEffect(() => {
    if (authState !== "authorized") return;

    setNow(Date.now());
    fetchDashboardData();
    const clock = setInterval(() => setNow(Date.now()), 30000);

    const supabase = createClient();
    const channel = supabase
      .channel("super-admin-feed")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => fetchDashboardData()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "restaurants" },
        () => fetchDashboardData()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "partner_requests" },
        () => fetchDashboardData()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "complaints" },
        () => fetchDashboardData()
      )
      .subscribe();

    return () => {
      clearInterval(clock);
      supabase.removeChannel(channel);
    };
  }, [authState, fetchDashboardData]);

  const resolveRestaurantProfile = useCallback(
    (rest: RestaurantRecord): ResolvedRestaurantProfile => {
      const linkedProfile = rest.owner_id ? profilesMap[rest.owner_id] : undefined;
      const matchedRequest = partnerRequests.find(
        (r) =>
          (rest.owner_id && r.user_id === rest.owner_id) ||
          r.restaurant_name.trim().toLowerCase() ===
            rest.name.trim().toLowerCase()
      );

      const ownerName =
        rest.owner_name?.trim() ||
        linkedProfile?.full_name?.trim() ||
        linkedProfile?.name?.trim() ||
        matchedRequest?.owner_name?.trim() ||
        "Unassigned";

      const ownerEmail =
        rest.owner_email?.trim() ||
        linkedProfile?.email?.trim() ||
        matchedRequest?.owner_email?.trim() ||
        "";

      const ownerPhone =
        rest.owner_phone?.trim() ||
        linkedProfile?.phone?.trim() ||
        matchedRequest?.owner_phone?.trim() ||
        "";

      const streetAddress = rest.address?.trim() || "";

      const sourceLabel = linkedProfile
        ? "Linked Owner Account"
        : matchedRequest
        ? "Partner Application"
        : rest.owner_email || rest.owner_phone
        ? "Restaurant Record"
        : "No Linked Account";

      return {
        ownerName,
        ownerEmail,
        ownerPhone,
        streetAddress,
        sourceLabel,
      };
    },
    [profilesMap, partnerRequests]
  );

  const handleToggleRestaurantOpen = async (
    rest: RestaurantRecord,
    e?: React.MouseEvent
  ) => {
    e?.stopPropagation();
    setRestaurantActionId(rest.id);
    setRestaurantNotice(null);

    const nextOpenState = !(rest.is_open ?? true);
    const supabase = createClient();
    const { error } = await supabase
      .from("restaurants")
      .update({ is_open: nextOpenState })
      .eq("id", rest.id);

    if (error) {
      setRestaurantNotice({
        type: "error",
        text: `Failed to update store status: ${error.message}`,
      });
    } else {
      setRestaurantNotice({
        type: "success",
        text: `${rest.name} is now marked as ${
          nextOpenState ? "Open for Orders" : "Temporarily Closed"
        }.`,
      });
      if (activeRestaurant?.id === rest.id) {
        setFormIsOpen(nextOpenState);
        setActiveRestaurant({ ...rest, is_open: nextOpenState });
      }
      await fetchDashboardData();
    }

    setRestaurantActionId(null);
  };

  const handleRestoreRestaurant = async (
    rest: RestaurantRecord,
    e?: React.MouseEvent
  ) => {
    e?.stopPropagation();
    setRestaurantActionId(rest.id);
    setRestaurantNotice(null);

    const supabase = createClient();
    const { error } = await supabase
      .from("restaurants")
      .update({ is_archived: false, is_open: true })
      .eq("id", rest.id);

    if (error) {
      setRestaurantNotice({
        type: "error",
        text: `Failed to restore "${rest.name}": ${error.message}`,
      });
    } else {
      setRestaurantNotice({
        type: "success",
        text: `"${rest.name}" has been restored and reopened.`,
      });
      await fetchDashboardData();
    }

    setRestaurantActionId(null);
  };

  const handleDeleteOrArchiveRestaurant = async (
    rest: RestaurantRecord,
    orderCount: number,
    e?: React.MouseEvent
  ) => {
    e?.stopPropagation();

    const confirmMessage =
      orderCount > 0
        ? `"${rest.name}" has ${orderCount} order record(s). Archive & close it while preserving historical order data?`
        : `Delete "${rest.name}" permanently from The SP Food? This cannot be undone.`;

    if (!window.confirm(confirmMessage)) return;

    setRestaurantActionId(rest.id);
    setRestaurantNotice(null);
    const supabase = createClient();

    if (orderCount > 0) {
      const { error: archiveErr } = await supabase
        .from("restaurants")
        .update({ is_open: false, is_archived: true })
        .eq("id", rest.id);

      if (archiveErr) {
        const { error: closeErr } = await supabase
          .from("restaurants")
          .update({ is_open: false })
          .eq("id", rest.id);

        if (closeErr) {
          setRestaurantNotice({
            type: "error",
            text: `Could not close/archive "${rest.name}": ${closeErr.message}`,
          });
        } else {
          setRestaurantNotice({
            type: "success",
            text: `"${rest.name}" was closed (run the SQL migration to enable is_archived hiding).`,
          });
        }
      } else {
        setRestaurantNotice({
          type: "success",
          text: `"${rest.name}" was archived and closed while preserving ${orderCount} historical order(s).`,
        });
      }
    } else {
      const { error: delErr } = await supabase
        .from("restaurants")
        .delete()
        .eq("id", rest.id);

      if (delErr) {
        setRestaurantNotice({
          type: "error",
          text: `Failed to delete "${rest.name}": ${delErr.message}`,
        });
      } else {
        setRestaurantNotice({
          type: "success",
          text: `"${rest.name}" has been deleted.`,
        });
      }
    }

    if (selectedRestaurantId === rest.id) {
      setSelectedRestaurantId("all");
    }
    if (activeRestaurant?.id === rest.id) {
      setDrawerOpen(false);
      setActiveRestaurant(null);
    }

    await fetchDashboardData();
    setRestaurantActionId(null);
  };

  const handleApproveAndPromote = async (req: PartnerRequestRecord) => {
    setProcessingReqId(req.id);
    setPartnerNotice(null);
    const supabase = createClient();

    try {
      let targetOwnerId: string | null = req.user_id;

      if (!targetOwnerId && req.owner_email) {
        const { data: matchedProfile } = await supabase
          .from("profiles")
          .select("id")
          .ilike("email", req.owner_email.trim())
          .limit(1)
          .maybeSingle();

        if (matchedProfile?.id) {
          targetOwnerId = matchedProfile.id;
        }
      }

      if (targetOwnerId) {
        await supabase
          .from("profiles")
          .update({ role: "owner" })
          .eq("id", targetOwnerId);
      }

      const baseSlug = req.restaurant_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const uniqueSlug = `${baseSlug || "kitchen"}-${req.id.slice(0, 4)}`;

      const baseInsertPayload = {
        name: req.restaurant_name.trim(),
        slug: uniqueSlug,
        cuisine: req.cuisine.trim(),
        area: req.area.trim(),
        description: req.description,
        image_url: req.image_url,
        rating: 4.8,
        delivery_time: req.delivery_time || "25-35 min",
        delivery_minutes: parseDeliveryMinutes(req.delivery_time),
        discount_percent: Number(req.discount_percent) || 0,
        price_tier: 2,
        deal_banner: req.deal_banner,
        owner_id: targetOwnerId,
        is_open: true,
      };

      let { error: restErr } = await supabase.from("restaurants").insert({
        ...baseInsertPayload,
        owner_name: req.owner_name.trim(),
        owner_email: req.owner_email.trim(),
        owner_phone: req.owner_phone.trim(),
      });

      if (restErr && restErr.message.includes("column")) {
        const fallbackRes = await supabase
          .from("restaurants")
          .insert(baseInsertPayload);
        restErr = fallbackRes.error;
      }

      if (restErr) {
        setPartnerNotice({
          type: "error",
          text: `Failed to publish restaurant: ${restErr.message}`,
        });
        setProcessingReqId(null);
        return;
      }

      const { error: reqErr } = await supabase
        .from("partner_requests")
        .update({ status: "approved", user_id: targetOwnerId ?? req.user_id })
        .eq("id", req.id);

      if (reqErr) {
        setPartnerNotice({
          type: "error",
          text: `Restaurant created, but status update failed: ${reqErr.message}`,
        });
      } else {
        setPartnerNotice({
          type: "success",
          text: targetOwnerId
            ? `Approved "${req.restaurant_name}", promoted ${req.owner_email} to Owner, and published live!`
            : `Approved "${req.restaurant_name}" and published live! (No profile found yet for ${req.owner_email} — they will get Owner access once they register with that email.)`,
        });
      }

      await fetchDashboardData();
    } finally {
      setProcessingReqId(null);
    }
  };

  const handleRejectRequest = async (reqId: string) => {
    setProcessingReqId(reqId);
    setPartnerNotice(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("partner_requests")
      .update({ status: "rejected" })
      .eq("id", reqId);

    if (error) {
      setPartnerNotice({ type: "error", text: error.message });
    } else {
      setPartnerNotice({ type: "success", text: "Application marked as rejected." });
      await fetchDashboardData();
    }
    setProcessingReqId(null);
  };

  const handleDeleteRequest = async (reqId: string) => {
    setProcessingReqId(reqId);
    setPartnerNotice(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("partner_requests")
      .delete()
      .eq("id", reqId);

    if (error) {
      setPartnerNotice({ type: "error", text: error.message });
    } else {
      setPartnerNotice({ type: "success", text: "Application deleted." });
      await fetchDashboardData();
    }
    setProcessingReqId(null);
  };

  const openEditDrawer = (rest: RestaurantRecord) => {
    const resolved = resolveRestaurantProfile(rest);
    setDrawerMode("edit");
    setActiveRestaurant(rest);
    setFormName(rest.name);
    setFormSlug(rest.slug);
    setFormCuisine(rest.cuisine || "");
    setFormArea(rest.area || "Satiana Road");
    setFormAddress(resolved.streetAddress);
    setFormOwnerName(
      resolved.ownerName === "Unassigned" ? "" : resolved.ownerName
    );
    setFormOwnerEmail(resolved.ownerEmail);
    setFormOwnerPhone(resolved.ownerPhone);
    setFormDescription(rest.description || "");
    setFormImageUrl(rest.image_url || "");
    setFormDeliveryTime(rest.delivery_time || "25-35 min");
    setFormDeliveryMins(rest.delivery_minutes || 30);
    setFormDiscount(rest.discount_percent || 0);
    setFormPriceTier(rest.price_tier || 2);
    setFormIsOpen(rest.is_open ?? true);
    setRestSaveMsg("");
    setDrawerOpen(true);
  };

  const openCreateDrawer = () => {
    setDrawerMode("create");
    setActiveRestaurant(null);
    setFormName("");
    setFormSlug("");
    setFormCuisine("Burgers & Fast Food");
    setFormArea("Satiana Road");
    setFormAddress("");
    setFormOwnerName("");
    setFormOwnerEmail("");
    setFormOwnerPhone("");
    setFormDescription("");
    setFormImageUrl("");
    setFormDeliveryTime("25-35 min");
    setFormDeliveryMins(30);
    setFormDiscount(0);
    setFormPriceTier(2);
    setFormIsOpen(true);
    setRestSaveMsg("");
    setDrawerOpen(true);
  };

  const handleImageFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setRestSaveMsg("");

    try {
      const compressed = await compressImageFile(file);
      const supabase = createClient();
      const filePath = `restaurants/${Date.now()}-${file.name.replace(
        /\s+/g,
        "-"
      )}`;

      const { error: uploadError } = await supabase.storage
        .from("food-images")
        .upload(filePath, compressed, { contentType: "image/jpeg" });

      if (uploadError) {
        setRestSaveMsg(`Upload error: ${uploadError.message}`);
      } else {
        const { data } = supabase.storage
          .from("food-images")
          .getPublicUrl(filePath);
        setFormImageUrl(data.publicUrl);
        setRestSaveMsg("Image uploaded!");
      }
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRest(true);
    setRestSaveMsg("");
    const supabase = createClient();

    const generatedSlug =
      formSlug.trim() ||
      formName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

    const corePayload = {
      name: formName.trim(),
      slug: generatedSlug,
      cuisine: formCuisine.trim(),
      area: formArea.trim() || "Faisalabad",
      description: formDescription.trim() || null,
      image_url: formImageUrl.trim() || null,
      delivery_time: formDeliveryTime.trim(),
      delivery_minutes: Number(formDeliveryMins) || 30,
      discount_percent: Number(formDiscount) || 0,
      price_tier: Number(formPriceTier) || 2,
      is_open: formIsOpen,
    };

    const extendedPayload = {
      ...corePayload,
      address: formAddress.trim() || null,
      owner_name: formOwnerName.trim() || null,
      owner_email: formOwnerEmail.trim() || null,
      owner_phone: formOwnerPhone.trim() || null,
    };

    if (drawerMode === "edit" && activeRestaurant) {
      let { error } = await supabase
        .from("restaurants")
        .update(extendedPayload)
        .eq("id", activeRestaurant.id);

      if (error && error.message.includes("column")) {
        const fallback = await supabase
          .from("restaurants")
          .update(corePayload)
          .eq("id", activeRestaurant.id);
        error = fallback.error;
      }

      if (error) {
        setRestSaveMsg(`Error: ${error.message}`);
      } else {
        setRestSaveMsg("Restaurant profile updated!");
        await fetchDashboardData();
      }
    } else {
      let { error } = await supabase.from("restaurants").insert({
        ...extendedPayload,
        rating: 4.8,
      });

      if (error && error.message.includes("column")) {
        const fallback = await supabase.from("restaurants").insert({
          ...corePayload,
          rating: 4.8,
        });
        error = fallback.error;
      }

      if (error) {
        setRestSaveMsg(`Error: ${error.message}`);
      } else {
        setRestSaveMsg("Restaurant created!");
        await fetchDashboardData();
        setTimeout(() => setDrawerOpen(false), 900);
      }
    }

    setSavingRest(false);
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    newStatus: SuperOrder["status"]
  ) => {
    setUpdatingOrderStatus(true);
    const supabase = createClient();
    await supabase.from("orders").update({ status: newStatus }).eq("id", orderId);
    await fetchDashboardData();
    setUpdatingOrderStatus(false);
  };

  const handleGrantApologyPoints = async (order: SuperOrder) => {
    if (!order.customer_id) return;
    const supabase = createClient();
    await supabase.rpc("grant_apology_points", {
      target_user_id: order.customer_id,
      bonus_pts: 50,
    });
    setRewardedOrderId(order.id);
    setTimeout(() => setRewardedOrderId(null), 3000);
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const getElapsedMins = useCallback(
    (createdAt: string) => {
      if (!now) return 0;
      return Math.max(
        0,
        Math.floor((now - new Date(createdAt).getTime()) / 60000)
      );
    },
    [now]
  );

  const isOrderDelayed = useCallback(
    (o: SuperOrder) =>
      !["delivered", "cancelled"].includes(o.status) &&
      getElapsedMins(o.created_at) >= DELAY_THRESHOLD_MINS,
    [getElapsedMins]
  );

  const delayedOrders = useMemo(
    () => orders.filter(isOrderDelayed),
    [orders, isOrderDelayed]
  );
  const activeOrders = useMemo(
    () => orders.filter((o) => !["delivered", "cancelled"].includes(o.status)),
    [orders]
  );
  const deliveredOrders = useMemo(
    () => orders.filter((o) => o.status === "delivered"),
    [orders]
  );
  const totalRevenue = useMemo(
    () => deliveredOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0),
    [deliveredOrders]
  );

  const pendingRequests = useMemo(
    () => partnerRequests.filter((r) => r.status === "pending"),
    [partnerRequests]
  );

  const archivedCount = useMemo(
    () => restaurants.filter((r) => Boolean(r.is_archived)).length,
    [restaurants]
  );

  const filteredRequests = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return partnerRequests;
    return partnerRequests.filter(
      (r) =>
        r.restaurant_name.toLowerCase().includes(q) ||
        r.owner_name.toLowerCase().includes(q) ||
        r.owner_email.toLowerCase().includes(q) ||
        r.owner_phone.toLowerCase().includes(q) ||
        r.area.toLowerCase().includes(q) ||
        r.cuisine.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
    );
  }, [partnerRequests, searchQuery]);

  const enrichedRestaurants = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return restaurants
      .filter((rest) => (showArchived ? true : !rest.is_archived))
      .map((rest) => {
        const restOrders = orders.filter((o) => o.restaurant_id === rest.id);
        const delivered = restOrders.filter((o) => o.status === "delivered");
        const active = restOrders.filter(
          (o) => !["delivered", "cancelled"].includes(o.status)
        );
        const delayed = restOrders.filter(isOrderDelayed);
        const revenue = delivered.reduce(
          (sum, o) => sum + (o.total_amount || 0),
          0
        );
        const ownerProfile = resolveRestaurantProfile(rest);

        return {
          ...rest,
          isOpenEffective: rest.is_open ?? true,
          isArchivedEffective: Boolean(rest.is_archived),
          ownerProfile,
          totalOrders: restOrders.length,
          activeCount: active.length,
          delayedCount: delayed.length,
          revenue,
        };
      })
      .filter((r) => {
        if (!q) return true;
        return (
          r.name.toLowerCase().includes(q) ||
          r.area.toLowerCase().includes(q) ||
          r.cuisine.toLowerCase().includes(q) ||
          r.ownerProfile.ownerName.toLowerCase().includes(q) ||
          r.ownerProfile.ownerEmail.toLowerCase().includes(q) ||
          r.ownerProfile.ownerPhone.toLowerCase().includes(q) ||
          r.ownerProfile.streetAddress.toLowerCase().includes(q)
        );
      });
  }, [
    restaurants,
    orders,
    searchQuery,
    isOrderDelayed,
    showArchived,
    resolveRestaurantProfile,
  ]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return orders.filter((o) => {
      const matchesRest =
        selectedRestaurantId === "all" || o.restaurant_id === selectedRestaurantId;
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "delayed"
          ? isOrderDelayed(o)
          : o.status === statusFilter);
      const matchesSearch =
        !q ||
        o.id.toLowerCase().includes(q) ||
        (o.customer_name && o.customer_name.toLowerCase().includes(q)) ||
        (o.customer_phone && o.customer_phone.toLowerCase().includes(q)) ||
        (o.rider_name && o.rider_name.toLowerCase().includes(q)) ||
        (o.rider_phone && o.rider_phone.toLowerCase().includes(q)) ||
        (o.delivery_area && o.delivery_area.toLowerCase().includes(q)) ||
        (o.restaurants?.name && o.restaurants.name.toLowerCase().includes(q));

      return matchesRest && matchesStatus && matchesSearch;
    });
  }, [orders, selectedRestaurantId, statusFilter, searchQuery, isOrderDelayed]);

  const exportCsv = () => {
    const headers = [
      "Order ID",
      "Customer",
      "Customer Phone",
      "Restaurant",
      "Rider",
      "Rider Phone",
      "Area",
      "Status",
      "Amount (PKR)",
      "Created At",
    ];
    const rows = filteredOrders.map((o) => [
      o.id,
      `"${o.customer_name || "Guest"}"`,
      `"${o.customer_phone || ""}"`,
      `"${o.restaurants?.name || ""}"`,
      `"${o.rider_name || "Unassigned"}"`,
      `"${o.rider_phone || ""}"`,
      `"${o.delivery_area || ""}"`,
      o.status,
      o.total_amount,
      o.created_at,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sp-food-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const activeDrawerProfile = useMemo(
    () => (activeRestaurant ? resolveRestaurantProfile(activeRestaurant) : null),
    [activeRestaurant, resolveRestaurantProfile]
  );

  if (authState === "checking") {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center text-zinc-900 text-sm font-semibold">
        Verifying Super Admin access...
      </div>
    );
  }

  if (authState === "unauthorized") {
    return (
      <div className="sa-root min-h-screen bg-[#FAF7F2] text-zinc-900 flex items-center justify-center px-4 tracking-[0.01em]">
        <style>{SA_BUTTON_CSS}</style>
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-2xl p-8 text-center space-y-4 shadow-sm">
          <ShieldAlert className="w-12 h-12 text-[#D94E1F] mx-auto" />
          <h1 className="text-xl font-extrabold text-zinc-900">
            Restricted Control Tower
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Sign in with an Admin account to view platform-wide orders, partner
            applications, and delays.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              href="/login"
              className="bg-[#D94E1F] hover:bg-[#BD3F14] text-white text-sm font-bold px-5 py-2.5 rounded-full transition-colors sa-on-dark"
            >
              Sign In
            </Link>
            <Link
              href="/"
              className="bg-[#F3EFE6] border border-stone-300 text-zinc-900 text-sm font-semibold px-5 py-2.5 rounded-full hover:bg-stone-200/70 transition-colors"
            >
              Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="sa-root min-h-screen flex flex-col bg-[#FAF7F2] text-zinc-900 tracking-[0.01em] antialiased">
      <style>{SA_BUTTON_CSS}</style>
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/90 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2 lg:py-0 lg:h-16 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png?v=3"
              alt="The SP Food"
              className="w-11 h-11 rounded-full object-cover border-2 border-[#D94E1F] shrink-0"
            />
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-base sm:text-lg text-zinc-900 truncate">
                  The SP Food
                </span>
                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-[#D94E1F] text-white px-2 py-0.5 rounded-full shrink-0 sa-on-dark">
                  Super Admin
                </span>
              </div>
              <p className="text-[11px] font-medium text-zinc-600 truncate">
                Faisalabad Operations, Partner Approvals &amp; Delay Monitor
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2 w-full lg:w-auto overflow-x-auto lg:overflow-visible pb-1 lg:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0 [&>*]:whitespace-nowrap">
            <button
              type="button"
              onClick={fetchDashboardData}
              className="flex items-center gap-1.5 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-800 px-3 py-2 rounded-full transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#D94E1F]" />
              <span>Refresh</span>
            </button>
            <a
              href="#rider-applications"
              className="flex items-center gap-1.5 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-800 px-3 py-2 rounded-full transition-colors"
            >
              <Bike className="w-3.5 h-3.5 text-[#D94E1F]" />
              <span>Rider Apps</span>
              {pendingRiderApps > 0 && (
                <span className="bg-rose-600 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full leading-none sa-on-dark">
                  {pendingRiderApps}
                </span>
              )}
            </a>
            <Link
              href="/super-admin/complaints"
              className="flex items-center gap-1.5 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-800 px-3 py-2 rounded-full transition-colors"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
              <span>Complaints</span>
              {openComplaintsCount > 0 && (
                <span className="bg-rose-600 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full leading-none sa-on-dark">
                  {openComplaintsCount}
                </span>
              )}
            </Link>
            <Link
              href="/owner"
              className="flex items-center gap-1.5 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-800 px-3 py-2 rounded-full transition-colors"
            >
              <ChefHat className="w-3.5 h-3.5 text-[#D94E1F]" />
              <span>Kitchen</span>
            </Link>
            <Link
              href="/rider"
              className="flex items-center gap-1.5 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-800 px-3 py-2 rounded-full transition-colors"
            >
              <Bike className="w-3.5 h-3.5 text-sky-700" />
              <span>Riders</span>
            </Link>
            <Link
              href="/"
              className="flex items-center gap-1.5 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-800 px-3 py-2 rounded-full transition-colors"
            >
              <Flame className="w-3.5 h-3.5 text-[#D94E1F]" />
              Storefront
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="bg-[#F3EFE6] hover:bg-rose-50 border border-stone-300 hover:border-rose-300 text-zinc-700 hover:text-rose-700 p-2 rounded-full transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6 w-full space-y-5 sm:space-y-6 flex-1">
        {/* Global Command Search Bar */}
        <section className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#D94E1F] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search restaurants, owners, phones, zones, riders, orders..."
              className="w-full bg-white border border-stone-300 focus:border-[#D94E1F] rounded-2xl pl-11 pr-10 py-3 text-base sm:text-sm text-zinc-900 placeholder:text-zinc-400 outline-none shadow-2xs transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={openCreateDrawer}
            className="inline-flex items-center justify-center gap-2 bg-[#D94E1F] hover:bg-[#BD3F14] text-white text-xs sm:text-sm font-extrabold px-5 py-3 rounded-2xl shadow-sm shrink-0 transition-colors cursor-pointer sa-on-dark"
          >
            <Plus className="w-4 h-4" />
            Add Restaurant
          </button>
        </section>

        {/* KPI Summary Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-2xs">
            <p className="text-xs font-semibold text-zinc-600">
              Delivered Revenue
            </p>
            <p className="text-xl sm:text-2xl font-extrabold text-emerald-700 mt-1">
              Rs. {totalRevenue.toLocaleString()}
            </p>
          </div>
          <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-2xs">
            <p className="text-xs font-semibold text-zinc-600">Active Orders</p>
            <p className="text-2xl font-extrabold text-zinc-900 mt-1">
              {activeOrders.length}
            </p>
          </div>
          <div
            className={`bg-white border rounded-2xl p-4 shadow-2xs ${
              delayedOrders.length > 0
                ? "border-rose-300 bg-rose-50/30"
                : "border-stone-200/90"
            }`}
          >
            <p className="text-xs font-bold text-rose-700">
              Delayed (&gt;{DELAY_THRESHOLD_MINS}m)
            </p>
            <p className="text-2xl font-extrabold text-rose-700 mt-1">
              {delayedOrders.length}
            </p>
          </div>
          <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-2xs">
            <p className="text-xs font-semibold text-zinc-600">
              Pending Partner Apps
            </p>
            <p className="text-2xl font-extrabold text-[#D94E1F] mt-1">
              {pendingRequests.length}
            </p>
          </div>
          <a
            href="#rider-applications"
            className={`block col-span-2 lg:col-span-1 bg-white border rounded-2xl p-4 shadow-2xs transition-colors hover:border-[#D94E1F] ${
              pendingRiderApps > 0
                ? "border-[#D94E1F]/50 bg-orange-50/40"
                : "border-stone-200/90"
            }`}
          >
            <p className="text-xs font-semibold text-zinc-600">
              Pending Rider Apps
            </p>
            <p className="text-2xl font-extrabold text-[#D94E1F] mt-1">
              {pendingRiderApps}
            </p>
          </a>
        </section>

        {/* PARTNER KITCHEN APPLICATIONS (partner_requests) */}
        <section className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-stone-200 bg-[#F3EFE6]/60 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#D94E1F]" />
                Kitchen Partner Applications ({filteredRequests.length})
              </h2>
              <p className="text-xs text-zinc-600 mt-0.5">
                Review incoming applications from{" "}
                <code className="text-zinc-900 font-semibold bg-stone-200/70 px-1.5 py-0.5 rounded">
                  /partner
                </code>{" "}
                and click{" "}
                <strong className="text-zinc-900">
                  Approve &amp; Promote to Owner
                </strong>{" "}
                to publish the restaurant and grant Owner studio access.
              </p>
            </div>
            <Link
              href="/partner"
              className="text-xs font-bold bg-white hover:bg-stone-100 border border-stone-300 text-zinc-900 px-3.5 py-2 rounded-full transition-colors"
            >
              Open Partner Form
            </Link>
          </div>

          {partnerNotice && (
            <div
              className={`mx-5 mt-4 px-4 py-3 rounded-xl text-xs font-bold border ${
                partnerNotice.type === "success"
                  ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                  : "bg-rose-50 border-rose-300 text-rose-900"
              }`}
            >
              {partnerNotice.text}
            </div>
          )}

          <div className="p-3 sm:p-5">
            {filteredRequests.length === 0 ? (
              <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-6 text-center text-xs font-medium text-zinc-600">
                No kitchen partner applications found.
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredRequests.map((req) => {
                  const isBusy = processingReqId === req.id;
                  const statusStyle =
                    req.status === "approved"
                      ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                      : req.status === "rejected"
                      ? "bg-rose-100 text-rose-900 border-rose-300"
                      : "bg-amber-100 text-amber-900 border-amber-300";

                  return (
                    <div
                      key={req.id}
                      className="bg-[#FAF7F2] border border-stone-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        {req.image_url ? (
                          <img
                            src={req.image_url}
                            alt={req.restaurant_name}
                            className="w-16 h-16 rounded-xl object-cover border border-stone-300 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-white border border-stone-200 flex items-center justify-center text-[#D94E1F] shrink-0">
                            <Store className="w-6 h-6" />
                          </div>
                        )}

                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-extrabold text-base text-zinc-900">
                              {req.restaurant_name}
                            </h3>
                            <span
                              className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${statusStyle}`}
                            >
                              {req.status}
                            </span>
                            <span className="text-xs font-semibold text-zinc-700">
                              {req.area}, Faisalabad • {req.cuisine}
                            </span>
                            {req.discount_percent > 0 && (
                              <span className="text-[11px] font-extrabold bg-[#D94E1F] text-white px-2 py-0.5 rounded-full sa-on-dark">
                                {req.discount_percent}% OFF
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-700">
                            <span>
                              Owner:{" "}
                              <strong className="text-zinc-900">
                                {req.owner_name}
                              </strong>
                            </span>
                            <span className="inline-flex items-center gap-1 break-all"> <Mail className="w-3.5 h-3.5 text-[#D94E1F] shrink-0" /> {req.owner_email}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3.5 h-3.5 text-emerald-700" />
                              {req.owner_phone}
                            </span>
                            <span>Prep: {req.delivery_time}</span>
                          </div>

                          {(req.deal_banner || req.description) && (
                            <p className="text-xs text-zinc-600 line-clamp-2">
                              {req.deal_banner && (
                                <strong className="text-[#D94E1F] mr-2">
                                  Deal: {req.deal_banner}
                                </strong>
                              )}
                              {req.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                        {req.status !== "approved" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleApproveAndPromote(req)}
                            className="inline-flex items-center justify-center w-full sm:w-auto gap-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold px-4 py-3 sm:py-2.5 rounded-xl transition-colors cursor-pointer sa-on-dark"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            {isBusy
                              ? "Approving..."
                              : "Approve & Promote to Owner"}
                          </button>
                        )}

                        {req.status === "pending" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRejectRequest(req.id)}
                            className="inline-flex items-center gap-1 bg-white hover:bg-rose-50 border border-stone-300 hover:border-rose-300 text-rose-700 text-xs font-bold px-3.5 py-2.5 rounded-xl transition-colors cursor-pointer"
                          >
                            Reject
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteRequest(req.id)}
                          className="inline-flex items-center justify-center bg-white hover:bg-rose-50 border border-stone-300 hover:border-rose-300 text-zinc-600 hover:text-rose-700 p-2.5 rounded-xl transition-colors cursor-pointer"
                          title="Delete Application"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* RIDER APPLICATIONS (rider_applications, from /careers) */}
        <RiderApplicationsPanel
          searchQuery={searchQuery}
          onPendingCountChange={setPendingRiderApps}
        />

        {/* Delayed Orders Action Alert */}
        {delayedOrders.length > 0 && (
          <section className="bg-rose-50 border border-rose-300 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-rose-900 font-extrabold text-sm">
              <AlertTriangle className="w-5 h-5 shrink-0 text-rose-700" />
              <span>
                Action Needed: {delayedOrders.length} Order(s) Delayed Over{" "}
                {DELAY_THRESHOLD_MINS} Minutes
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {delayedOrders.map((dOrder) => {
                const mins = getElapsedMins(dOrder.created_at);
                return (
                  <div
                    key={dOrder.id}
                    onClick={() => setSelectedOrder(dOrder)}
                    className="cursor-pointer bg-white border border-rose-200 hover:border-[#D94E1F] rounded-xl p-4 space-y-3 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-zinc-900">
                        {dOrder.restaurants?.name} • #{dOrder.id.slice(0, 6)}
                      </span>
                      <span className="bg-rose-100 text-rose-900 font-bold px-2.5 py-0.5 rounded-full">
                        {mins}m elapsed ({dOrder.status.replace("_", " ")})
                      </span>
                    </div>

                    <p className="text-xs text-zinc-700">
                      Customer:{" "}
                      <strong className="text-zinc-900">
                        {dOrder.customer_name || "Guest"}
                      </strong>{" "}
                      ({dOrder.customer_phone || "No phone"}) •{" "}
                      {dOrder.delivery_area || dOrder.delivery_address}
                    </p>

                    <div
                      className="flex flex-wrap items-center gap-2 pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {dOrder.customer_phone && (
                        <a
                          href={`tel:${dOrder.customer_phone}`}
                          className="inline-flex items-center gap-1.5 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-900 px-3 py-1.5 rounded-lg"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#D94E1F]" />
                          Call Customer
                        </a>
                      )}
                      {dOrder.rider_phone && (
                        <a
                          href={`tel:${dOrder.rider_phone}`}
                          className="inline-flex items-center gap-1.5 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-sky-800 px-3 py-1.5 rounded-lg"
                        >
                          <Bike className="w-3.5 h-3.5" />
                          Call Rider
                        </a>
                      )}
                      {dOrder.customer_id && (
                        <button
                          type="button"
                          onClick={() => handleGrantApologyPoints(dOrder)}
                          className="inline-flex items-center gap-1.5 bg-amber-100 hover:bg-amber-200/80 border border-amber-300 text-xs font-extrabold text-amber-950 px-3 py-1.5 rounded-lg cursor-pointer"
                        >
                          {rewardedOrderId === dOrder.id ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                              +50 Pts Sent
                            </>
                          ) : (
                            <>
                              <Coins className="w-3.5 h-3.5 text-amber-800" />
                              +50 Apology Pts
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* RESTAURANTS DIRECTORY */}
        <section className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-stone-200 bg-[#F3EFE6]/60 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                <Store className="w-4 h-4 text-[#D94E1F]" />
                Partner Restaurants ({enrichedRestaurants.length})
              </h2>
              <p className="text-xs text-zinc-600 mt-0.5">
                Inspect owner email, phone, and address, toggle Open/Closed
                status, or archive/restore restaurants.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {archivedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowArchived((prev) => !prev)}
                  aria-pressed={showArchived}
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border transition-colors cursor-pointer ${
                    showArchived
                      ? "bg-[#D94E1F] border-[#D94E1F]"
                      : "bg-white hover:bg-stone-100 border-stone-300"
                  }`}
                >
                  <Archive
                    className="w-3.5 h-3.5"
                    style={{ color: showArchived ? "#ffffff" : "#27272a" }}
                  />
                  <span
                    style={{ color: showArchived ? "#ffffff" : "#27272a" }}
                  >
                    {showArchived
                      ? `Hide Archived (${archivedCount})`
                      : `Show Archived (${archivedCount})`}
                  </span>
                </button>
              )}

              {selectedRestaurantId !== "all" && (
                <button
                  type="button"
                  onClick={() => setSelectedRestaurantId("all")}
                  className="text-xs font-bold text-[#D94E1F] hover:underline cursor-pointer"
                >
                  Show All Restaurants
                </button>
              )}
            </div>
          </div>

          {restaurantNotice && (
            <div
              className={`mx-5 mt-4 px-4 py-3 rounded-xl text-xs font-bold border ${
                restaurantNotice.type === "success"
                  ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                  : "bg-rose-50 border-rose-300 text-rose-900"
              }`}
            >
              {restaurantNotice.text}
            </div>
          )}

          <div className="md:hidden divide-y divide-stone-200/80">
            {enrichedRestaurants.length === 0 ? (
              <p className="py-8 px-4 text-center text-sm text-zinc-600 font-medium">
                No restaurants match &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              enrichedRestaurants.map((rest) => {
                const isBusy = restaurantActionId === rest.id;
                const { ownerProfile } = rest;
                return (
                  <div
                    key={`m-${rest.id}`}
                    onClick={() => openEditDrawer(rest)}
                    className={`p-4 space-y-3 cursor-pointer ${
                      rest.isArchivedEffective
                        ? "bg-stone-100/80 opacity-80"
                        : selectedRestaurantId === rest.id
                        ? "bg-orange-50/80"
                        : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-xl bg-[#F3EFE6] border border-stone-200 overflow-hidden shrink-0">
                        {rest.image_url ? (
                          <img
                            src={rest.image_url}
                            alt={rest.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#D94E1F]">
                            <Store className="w-5 h-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-zinc-900 text-sm truncate">
                          {rest.name}
                        </p>
                        <p className="text-[11px] text-zinc-600 truncate">
                          {rest.cuisine} • {rest.totalOrders} orders
                        </p>
                        <p className="text-[11px] text-zinc-700 mt-0.5 inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#D94E1F] shrink-0" />
                          <span className="truncate">{rest.area}</span>
                        </p>
                      </div>
                      <p className="text-sm font-extrabold text-emerald-700 shrink-0">
                        Rs. {rest.revenue.toLocaleString()}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {rest.isArchivedEffective ? (
                        <span className="bg-stone-200 text-stone-800 border border-stone-300 font-bold px-2.5 py-0.5 rounded-full text-[10px]">
                          Archived
                        </span>
                      ) : rest.isOpenEffective ? (
                        <span className="bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold px-2.5 py-0.5 rounded-full text-[10px]">
                          Open
                        </span>
                      ) : (
                        <span className="bg-zinc-200 text-zinc-800 border border-zinc-300 font-bold px-2.5 py-0.5 rounded-full text-[10px]">
                          Closed
                        </span>
                      )}
                      {!rest.isArchivedEffective &&
                        (rest.delayedCount > 0 ? (
                          <span className="bg-rose-100 text-rose-900 border border-rose-300 font-bold px-2.5 py-0.5 rounded-full text-[10px]">
                            {rest.delayedCount} Delayed
                          </span>
                        ) : (
                          <span className="bg-sky-50 text-sky-900 border border-sky-200 font-semibold px-2.5 py-0.5 rounded-full text-[10px]">
                            On Time
                          </span>
                        ))}
                      <span className="text-[11px] text-zinc-700 font-medium">
                        {rest.delivery_time}
                      </span>
                      {rest.discount_percent > 0 && (
                        <span className="bg-[#D94E1F] text-white font-extrabold px-2 py-0.5 rounded-full text-[10px] sa-on-dark">
                          {rest.discount_percent}% OFF
                        </span>
                      )}
                    </div>

                    <div
                      className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-3 space-y-1 text-xs"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <p className="font-bold text-zinc-900 flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-[#D94E1F] shrink-0" />
                        <span>{ownerProfile.ownerName}</span>
                      </p>
                      {ownerProfile.ownerEmail ? (
                        <p className="text-[11px] text-zinc-700 break-all">
                          {ownerProfile.ownerEmail}
                        </p>
                      ) : (
                        <p className="text-[11px] text-zinc-400 italic">
                          No email on file
                        </p>
                      )}
                      {ownerProfile.ownerPhone && (
                        <a
                          href={`tel:${ownerProfile.ownerPhone}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          {ownerProfile.ownerPhone}
                        </a>
                      )}
                      {ownerProfile.streetAddress && (
                        <p className="text-[11px] text-zinc-600">
                          {ownerProfile.streetAddress}
                        </p>
                      )}
                    </div>

                    <div
                      className="grid grid-cols-3 gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditDrawer(rest)}
                        className="inline-flex items-center justify-center gap-1 min-h-[40px] bg-white hover:bg-[#F3EFE6] border border-stone-300 text-zinc-900 text-xs font-bold rounded-lg cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5 text-[#D94E1F]" />
                        Edit
                      </button>

                      {rest.isArchivedEffective ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={(e) => handleRestoreRestaurant(rest, e)}
                          className="col-span-2 inline-flex items-center justify-center gap-1 min-h-[40px] bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-950 text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Restore
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={(e) => handleToggleRestaurantOpen(rest, e)}
                            className={`inline-flex items-center justify-center gap-1 min-h-[40px] border text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50 ${
                              rest.isOpenEffective
                                ? "bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-950"
                                : "bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-950"
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                            {rest.isOpenEffective ? "Close" : "Open"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={(e) =>
                              handleDeleteOrArchiveRestaurant(
                                rest,
                                rest.totalOrders,
                                e
                              )
                            }
                            className="inline-flex items-center justify-center gap-1 min-h-[40px] bg-white hover:bg-rose-50 border border-stone-300 hover:border-rose-300 text-rose-700 text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {rest.totalOrders > 0 ? "Archive" : "Delete"}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F3EFE6] border-b border-stone-200 text-zinc-700 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-5">Restaurant</th>
                  <th className="py-3 px-4">Owner &amp; Login Contact</th>
                  <th className="py-3 px-4">Location &amp; Address</th>
                  <th className="py-3 px-4">Delivery / Offer</th>
                  <th className="py-3 px-4">Store &amp; SLA</th>
                  <th className="py-3 px-4 text-right">Revenue</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/80">
                {enrichedRestaurants.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-8 text-center text-zinc-600 font-medium"
                    >
                      No restaurants match &ldquo;{searchQuery}&rdquo;.
                    </td>
                  </tr>
                ) : (
                  enrichedRestaurants.map((rest) => {
                    const isSelected = selectedRestaurantId === rest.id;
                    const isBusy = restaurantActionId === rest.id;
                    const { ownerProfile } = rest;

                    return (
                      <tr
                        key={rest.id}
                        onClick={() => openEditDrawer(rest)}
                        className={`cursor-pointer transition-colors ${
                          rest.isArchivedEffective
                            ? "bg-stone-100/80 opacity-80"
                            : isSelected
                            ? "bg-orange-50/80"
                            : "hover:bg-[#FAF7F2]"
                        }`}
                      >
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-[#F3EFE6] border border-stone-200 overflow-hidden shrink-0">
                              {rest.image_url ? (
                                <img
                                  src={rest.image_url}
                                  alt={rest.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[#D94E1F]">
                                  <Store className="w-4 h-4" />
                                </div>
                              )}
                            </div>
                            <div>
                              <p className="font-bold text-zinc-900 text-sm">
                                {rest.name}
                              </p>
                              <p className="text-[11px] text-zinc-600">
                                {rest.cuisine} • {rest.totalOrders} orders
                              </p>
                            </div>
                          </div>
                        </td>

                        <td
                          className="py-3.5 px-4"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="space-y-0.5">
                            <p className="font-bold text-zinc-900 flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-[#D94E1F] shrink-0" />
                              <span>{ownerProfile.ownerName}</span>
                            </p>
                            {ownerProfile.ownerEmail ? (
                              <p className="text-[11px] text-zinc-700 flex items-center gap-1">
                                <Mail className="w-3 h-3 text-zinc-500 shrink-0" />
                                <span className="truncate max-w-[180px]">
                                  {ownerProfile.ownerEmail}
                                </span>
                              </p>
                            ) : (
                              <p className="text-[11px] text-zinc-400 italic">
                                No email on file
                              </p>
                            )}
                            {ownerProfile.ownerPhone && (
                              <a
                                href={`tel:${ownerProfile.ownerPhone}`}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                              >
                                <Phone className="w-3 h-3 shrink-0" />
                                {ownerProfile.ownerPhone}
                              </a>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-zinc-800">
                          <p className="font-semibold inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#D94E1F] shrink-0" />
                            <span>{rest.area}</span>
                          </p>
                          {ownerProfile.streetAddress ? (
                            <p className="text-[11px] text-zinc-600 line-clamp-1 max-w-[190px] mt-0.5">
                              {ownerProfile.streetAddress}
                            </p>
                          ) : (
                            <p className="text-[11px] text-zinc-400 italic mt-0.5">
                              Click Edit to add address
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-zinc-800 font-medium">
                              {rest.delivery_time}
                            </span>
                            {rest.discount_percent > 0 && (
                              <span className="bg-[#D94E1F] text-white font-extrabold px-2 py-0.5 rounded-full text-[10px] sa-on-dark">
                                {rest.discount_percent}% OFF
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {rest.isArchivedEffective ? (
                              <span className="bg-stone-200 text-stone-800 border border-stone-300 font-bold px-2.5 py-0.5 rounded-full text-[10px]">
                                Archived
                              </span>
                            ) : rest.isOpenEffective ? (
                              <span className="bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold px-2.5 py-0.5 rounded-full text-[10px]">
                                Open
                              </span>
                            ) : (
                              <span className="bg-zinc-200 text-zinc-800 border border-zinc-300 font-bold px-2.5 py-0.5 rounded-full text-[10px]">
                                Closed
                              </span>
                            )}

                            {!rest.isArchivedEffective &&
                              (rest.delayedCount > 0 ? (
                                <span className="bg-rose-100 text-rose-900 border border-rose-300 font-bold px-2.5 py-0.5 rounded-full text-[10px]">
                                  {rest.delayedCount} Delayed
                                </span>
                              ) : (
                                <span className="bg-sky-50 text-sky-900 border border-sky-200 font-semibold px-2.5 py-0.5 rounded-full text-[10px]">
                                  On Time
                                </span>
                              ))}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-right font-extrabold text-emerald-700 text-sm">
                          Rs. {rest.revenue.toLocaleString()}
                        </td>

                        <td
                          className="py-3.5 px-5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditDrawer(rest);
                              }}
                              className="inline-flex items-center gap-1 bg-white hover:bg-[#F3EFE6] border border-stone-300 text-zinc-900 font-bold px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                              title="View Profile & Edit Restaurant"
                            >
                              <Pencil className="w-3.5 h-3.5 text-[#D94E1F]" />
                              <span>Edit</span>
                            </button>

                            {rest.isArchivedEffective ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={(e) =>
                                  handleRestoreRestaurant(rest, e)
                                }
                                className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-950 font-bold px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                                title="Restore Archived Restaurant"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Restore</span>
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={(e) =>
                                    handleToggleRestaurantOpen(rest, e)
                                  }
                                  className={`inline-flex items-center gap-1 border font-bold px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
                                    rest.isOpenEffective
                                      ? "bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-950"
                                      : "bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-950"
                                  }`}
                                  title={
                                    rest.isOpenEffective
                                      ? "Close Restaurant"
                                      : "Reopen Restaurant"
                                  }
                                >
                                  <Power className="w-3.5 h-3.5" />
                                  <span>
                                    {rest.isOpenEffective ? "Close" : "Open"}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={(e) =>
                                    handleDeleteOrArchiveRestaurant(
                                      rest,
                                      rest.totalOrders,
                                      e
                                    )
                                  }
                                  className="inline-flex items-center justify-center bg-white hover:bg-rose-50 border border-stone-300 hover:border-rose-300 text-zinc-600 hover:text-rose-700 p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                                  title={
                                    rest.totalOrders > 0
                                      ? "Archive Restaurant (has order history)"
                                      : "Delete Restaurant"
                                  }
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* CUSTOMER ORDER RECORDS TABLE */}
        <section className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-stone-200 bg-[#F3EFE6]/60 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-zinc-900">
                Customer Order Records ({filteredOrders.length})
              </h2>
              <p className="text-xs text-zinc-600 mt-0.5">
                Click any order row to inspect full items, rider details, and
                status controls.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 bg-white border border-stone-300 rounded-xl px-3 py-2.5 sm:py-1.5 text-xs w-full sm:w-auto">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#D94E1F]" />
                <select
                  value={selectedRestaurantId}
                  onChange={(e) => setSelectedRestaurantId(e.target.value)}
                  className="[color-scheme:light] bg-white text-zinc-900 font-semibold outline-none cursor-pointer w-full sm:w-auto min-w-0"
                >
                  <option value="all" className="bg-white text-zinc-900">
                    All Restaurants
                  </option>
                  {restaurants.map((r) => (
                    <option
                      key={r.id}
                      value={r.id}
                      className="bg-white text-zinc-900"
                    >
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="[color-scheme:light] bg-white border border-stone-300 rounded-xl px-3 py-2.5 sm:py-1.5 text-xs text-zinc-900 font-semibold outline-none cursor-pointer w-full sm:w-auto"
              >
                <option value="all" className="bg-white text-zinc-900">
                  All Statuses
                </option>
                <option value="delayed" className="bg-white text-zinc-900">
                  Delayed Only
                </option>
                <option value="pending" className="bg-white text-zinc-900">
                  Pending
                </option>
                <option value="preparing" className="bg-white text-zinc-900">
                  Preparing
                </option>
                <option value="ready" className="bg-white text-zinc-900">
                  Ready
                </option>
                <option value="picked_up" className="bg-white text-zinc-900">
                  On the Way
                </option>
                <option value="delivered" className="bg-white text-zinc-900">
                  Delivered
                </option>
                <option value="cancelled" className="bg-white text-zinc-900">
                  Cancelled
                </option>
              </select>

              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-[#F3EFE6] border border-stone-300 text-xs font-bold text-zinc-900 px-3 py-2.5 sm:py-1.5 rounded-xl transition-colors cursor-pointer w-full sm:w-auto"
              >
                <Download className="w-3.5 h-3.5 text-[#D94E1F]" />
                Export CSV
              </button>
            </div>
          </div>

          {!loading && (
            <div className="md:hidden divide-y divide-stone-200/80">
              {filteredOrders.length === 0 ? (
                <p className="py-8 px-4 text-center text-sm text-zinc-600 font-medium">
                  No order records match your current search or filter.
                </p>
              ) : (
                filteredOrders.map((o) => {
                  const mins = getElapsedMins(o.created_at);
                  const delayed = isOrderDelayed(o);
                  return (
                    <div
                      key={`m-${o.id}`}
                      onClick={() => setSelectedOrder(o)}
                      className="p-4 space-y-2 cursor-pointer active:bg-[#FAF7F2]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-extrabold text-[#D94E1F]">
                          #{o.id.slice(0, 8)}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                            delayed
                              ? "bg-rose-100 text-rose-900 border-rose-300"
                              : STATUS_BADGE[o.status]
                          }`}
                        >
                          {o.status.replace("_", " ")}
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-bold text-zinc-900 text-sm truncate">
                            {o.customer_name || "Guest"}
                          </p>
                          <p className="text-xs text-zinc-600">
                            {o.customer_phone || "—"}
                          </p>
                          <p className="text-xs text-zinc-700 mt-1">
                            {o.restaurants?.name || "—"} •{" "}
                            {o.delivery_area || "Faisalabad"}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-extrabold text-zinc-900 text-sm">
                            Rs. {o.total_amount.toLocaleString()}
                          </p>
                          <p
                            className={`text-xs ${
                              delayed
                                ? "text-rose-700 font-extrabold"
                                : "text-zinc-600"
                            }`}
                          >
                            {mins}m ago
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-zinc-700">
                        Rider:{" "}
                        {o.rider_name ? (
                          <strong className="text-sky-800 capitalize">
                            {o.rider_name}
                          </strong>
                        ) : (
                          <span className="text-zinc-500 italic">
                            Unassigned
                          </span>
                        )}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {loading ? (
            <div className="p-6">
              <div className="h-40 rounded-xl bg-[#F3EFE6] animate-pulse" />
            </div>
          ) : (
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F3EFE6] border-b border-stone-200 text-zinc-700 uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-5">Order</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Restaurant</th>
                    <th className="py-3 px-4">Assigned Rider</th>
                    <th className="py-3 px-4">Delivery Area</th>
                    <th className="py-3 px-4">Age</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200/80">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-zinc-600 font-medium"
                      >
                        No order records match your current search or filter.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((o) => {
                      const mins = getElapsedMins(o.created_at);
                      const delayed = isOrderDelayed(o);
                      return (
                        <tr
                          key={o.id}
                          onClick={() => setSelectedOrder(o)}
                          className="cursor-pointer hover:bg-[#FAF7F2] transition-colors"
                        >
                          <td className="py-3.5 px-5 font-mono">
                            <span className="text-[#D94E1F] font-extrabold">
                              #{o.id.slice(0, 8)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-zinc-900">
                              {o.customer_name || "Guest"}
                            </div>
                            <div className="text-zinc-600">
                              {o.customer_phone || "—"}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-zinc-800 font-medium">
                            {o.restaurants?.name || "—"}
                          </td>
                          <td className="py-3.5 px-4">
                            {o.rider_name ? (
                              <div>
                                <div className="font-bold text-sky-800 capitalize">
                                  {o.rider_name}
                                </div>
                                <div className="text-zinc-600">
                                  {o.rider_phone || "—"}
                                </div>
                              </div>
                            ) : (
                              <span className="text-zinc-500 italic">
                                Unassigned
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-zinc-800">
                            {o.delivery_area || "Faisalabad"}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={
                                delayed
                                  ? "text-rose-700 font-extrabold"
                                  : "text-zinc-700 font-medium"
                              }
                            >
                              {mins}m
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                delayed
                                  ? "bg-rose-100 text-rose-900 border-rose-300"
                                  : STATUS_BADGE[o.status]
                              }`}
                            >
                              {o.status.replace("_", " ")}
                            </span>
                          </td>
                          <td className="py-3.5 px-5 text-right font-extrabold text-zinc-900">
                            Rs. {o.total_amount.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* ORDER INSPECTION POP-UP MODAL */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-xs"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="w-full max-w-lg bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 space-y-5 shadow-2xl max-h-[92dvh] overflow-y-auto text-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-extrabold text-[#D94E1F]">
                    #{selectedOrder.id.slice(0, 8)}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                      STATUS_BADGE[selectedOrder.status]
                    }`}
                  >
                    {selectedOrder.status.replace("_", " ")}
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-zinc-900 mt-1">
                  {selectedOrder.restaurants?.name || "Restaurant Order"}
                </h3>
                <p className="text-xs text-zinc-600">
                  Placed {new Date(selectedOrder.created_at).toLocaleString()} (
                  {getElapsedMins(selectedOrder.created_at)} mins ago)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-2 rounded-full bg-[#F3EFE6] border border-stone-300 text-zinc-700 hover:text-zinc-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-3.5 space-y-1.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D94E1F] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" /> Customer
                </p>
                <p className="font-bold text-zinc-900 text-sm">
                  {selectedOrder.customer_name || "Guest"}
                </p>
                <p className="text-zinc-700">
                  {selectedOrder.customer_phone || "No phone"}
                </p>
                <p className="text-zinc-600 pt-1">
                  {selectedOrder.delivery_address}
                </p>
                {selectedOrder.customer_phone && (
                  <a
                    href={`tel:${selectedOrder.customer_phone}`}
                    className="inline-flex items-center gap-1 text-[#D94E1F] font-bold pt-1 hover:underline"
                  >
                    <Phone className="w-3 h-3" /> Call Customer
                  </a>
                )}
              </div>

              <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-3.5 space-y-1.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-sky-800 flex items-center gap-1.5">
                  <Bike className="w-3.5 h-3.5" /> Assigned Rider
                </p>
                {selectedOrder.rider_name ? (
                  <>
                    <p className="font-bold text-sky-900 text-sm capitalize">
                      {selectedOrder.rider_name}
                    </p>
                    <p className="text-zinc-700">
                      {selectedOrder.rider_phone || "No phone"}
                    </p>
                    {selectedOrder.rider_phone && (
                      <a
                        href={`tel:${selectedOrder.rider_phone}`}
                        className="inline-flex items-center gap-1 text-sky-800 font-bold pt-1 hover:underline"
                      >
                        <Phone className="w-3 h-3" /> Call Rider
                      </a>
                    )}
                  </>
                ) : (
                  <p className="text-zinc-500 italic pt-1">
                    No rider assigned yet
                  </p>
                )}
              </div>
            </div>

            <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-4 space-y-2 text-xs">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-800 flex items-center gap-1.5 pb-1">
                <Receipt className="w-3.5 h-3.5 text-[#D94E1F]" /> Ordered Items
              </p>
              {selectedOrder.order_items.map((item) => (
                <div
                  key={item.id}
                  className="flex justify-between text-zinc-800"
                >
                  <span>
                    <strong className="text-[#D94E1F] mr-1.5">
                      {item.quantity}x
                    </strong>
                    {item.menu_items?.name || "Menu Item"}
                  </span>
                  <span className="font-semibold text-zinc-900">
                    Rs. {item.price * item.quantity}
                  </span>
                </div>
              ))}
              <div className="flex justify-between text-sm font-extrabold text-zinc-900 pt-2 border-t border-stone-200">
                <span>Total Payable (COD)</span>
                <span className="text-emerald-700">
                  Rs. {selectedOrder.total_amount.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-zinc-900">
                  Override Order Status:
                </label>
                <select
                  disabled={updatingOrderStatus}
                  value={selectedOrder.status}
                  onChange={(e) =>
                    handleUpdateOrderStatus(
                      selectedOrder.id,
                      e.target.value as SuperOrder["status"]
                    )
                  }
                  className="[color-scheme:light] bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs font-bold text-zinc-900 outline-none focus:border-[#D94E1F]"
                >
                  <option value="pending" className="bg-white text-zinc-900">
                    Pending
                  </option>
                  <option value="preparing" className="bg-white text-zinc-900">
                    Preparing
                  </option>
                  <option value="ready" className="bg-white text-zinc-900">
                    Ready for Pickup
                  </option>
                  <option value="picked_up" className="bg-white text-zinc-900">
                    Picked Up / On Way
                  </option>
                  <option value="delivered" className="bg-white text-zinc-900">
                    Delivered
                  </option>
                  <option value="cancelled" className="bg-white text-zinc-900">
                    Cancelled
                  </option>
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200">
                {selectedOrder.customer_id ? (
                  <button
                    type="button"
                    onClick={() => handleGrantApologyPoints(selectedOrder)}
                    className="inline-flex items-center gap-1.5 bg-amber-100 hover:bg-amber-200/80 border border-amber-300 text-xs font-extrabold text-amber-950 px-3.5 py-2 rounded-xl cursor-pointer"
                  >
                    {rewardedOrderId === selectedOrder.id ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        +50 Pts Sent
                      </>
                    ) : (
                      <>
                        <Coins className="w-3.5 h-3.5 text-amber-800" />
                        Grant +50 Apology Pts
                      </>
                    )}
                  </button>
                ) : (
                  <span className="text-[11px] text-zinc-500">
                    Guest order (no points account)
                  </span>
                )}

                <Link
                  href={`/order/${selectedOrder.id}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 bg-[#D94E1F] hover:bg-[#BD3F14] text-white text-xs font-bold px-4 py-2 rounded-xl sa-on-dark"
                >
                  Live Map Tracker <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SLIDE-OVER RESTAURANT PROFILE & MANAGEMENT DRAWER */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-zinc-950/50 backdrop-blur-xs"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white border-l border-stone-200 h-full overflow-y-auto p-4 sm:p-6 flex flex-col justify-between shadow-2xl text-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-stone-200 pb-4">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#D94E1F]">
                    {drawerMode === "edit"
                      ? "Restaurant Profile & Controls"
                      : "Onboard New Kitchen"}
                  </span>
                  <h2 className="text-xl font-extrabold text-zinc-900 mt-0.5">
                    {drawerMode === "edit"
                      ? activeRestaurant?.name
                      : "Add Faisalabad Restaurant"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-2 rounded-full bg-[#F3EFE6] border border-stone-300 text-zinc-700 hover:text-zinc-900 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Linked Account & Quick Links Summary */}
              {drawerMode === "edit" && activeRestaurant && (
                <div className="space-y-3">
                  <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#D94E1F]">
                        Account &amp; Contact Overview
                      </span>
                      {activeDrawerProfile && (
                        <span className="text-[10px] font-bold bg-white border border-stone-300 text-zinc-700 px-2 py-0.5 rounded-full">
                          {activeDrawerProfile.sourceLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-zinc-700">
                      Owner:{" "}
                      <strong className="text-zinc-900">
                        {activeDrawerProfile?.ownerName || "Unassigned"}
                      </strong>
                    </p>
                    <p className="text-zinc-700">
                      Login Email:{" "}
                      <strong className="text-zinc-900">
                        {activeDrawerProfile?.ownerEmail || "Not linked"}
                      </strong>
                    </p>
                    <p className="text-zinc-700">
                      Phone:{" "}
                      {activeDrawerProfile?.ownerPhone ? (
                        <a
                          href={`tel:${activeDrawerProfile.ownerPhone}`}
                          className="font-bold text-emerald-700 hover:underline"
                        >
                          {activeDrawerProfile.ownerPhone}
                        </a>
                      ) : (
                        <span className="text-zinc-500">Not set</span>
                      )}
                    </p>
                    {activeRestaurant.owner_id && (
                      <p className="text-[11px] font-mono text-zinc-500 pt-0.5">
                        Owner UUID: {activeRestaurant.owner_id}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRestaurantId(activeRestaurant.id);
                        setDrawerOpen(false);
                      }}
                      className="text-xs font-bold bg-orange-50 text-[#D94E1F] border border-orange-200 px-3 py-1.5 rounded-lg hover:bg-orange-100 cursor-pointer"
                    >
                      Filter Orders
                    </button>
                    <Link
                      href={`/restaurants/${activeRestaurant.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-xs font-bold bg-[#F3EFE6] text-zinc-900 border border-stone-300 px-3 py-1.5 rounded-lg hover:bg-stone-200/70"
                    >
                      Storefront <ExternalLink className="w-3 h-3" />
                    </Link>
                    <Link
                      href="/admin/menu"
                      className="text-xs font-bold bg-[#F3EFE6] text-zinc-900 border border-stone-300 px-3 py-1.5 rounded-lg hover:bg-stone-200/70"
                    >
                      Manage Menu &amp; Dish Photos
                    </Link>
                  </div>
                </div>
              )}

              <form onSubmit={handleSaveRestaurant} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                    Restaurant Name
                  </label>
                  <input
                    required
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Kohinoor Grill House"
                    className="w-full bg-white border border-stone-300 rounded-xl px-4 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                  />
                </div>

                {/* Partner Contact, Custom Zone & Street Address Fields */}
                <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-3.5 space-y-3">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-700">
                    Partner Contact, Zone &amp; Full Address
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-zinc-900 mb-1">
                        Owner Full Name
                      </label>
                      <input
                        type="text"
                        value={formOwnerName}
                        onChange={(e) => setFormOwnerName(e.target.value)}
                        placeholder="e.g. Bilal Ahmed"
                        className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-900 mb-1">
                        Owner Phone Number
                      </label>
                      <input
                        type="text"
                        value={formOwnerPhone}
                        onChange={(e) => setFormOwnerPhone(e.target.value)}
                        placeholder="0300-1234567"
                        className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-900 mb-1">
                      Owner Email (Studio Login)
                    </label>
                    <input
                      type="email"
                      value={formOwnerEmail}
                      onChange={(e) => setFormOwnerEmail(e.target.value)}
                      placeholder="owner@restaurant.pk"
                      className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-900 mb-1">
                      Faisalabad Zone (Custom or Quick-Pick)
                    </label>
                    <input
                      required
                      type="text"
                      value={formArea}
                      onChange={(e) => setFormArea(e.target.value)}
                      placeholder="Type any zone e.g. Satiana Road, D Ground, Kohinoor..."
                      className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs font-medium text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {QUICK_FAISALABAD_ZONES.map((zone) => {
                        const active =
                          formArea.trim().toLowerCase() === zone.toLowerCase();
                        return (
                          <button
                            key={zone}
                            type="button"
                            onClick={() => setFormArea(zone)}
                            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                              active
                                ? "bg-[#D94E1F] text-white border-[#D94E1F] sa-on-dark"
                                : "bg-white hover:bg-stone-100 text-zinc-700 border-stone-300"
                            }`}
                          >
                            {zone}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-900 mb-1">
                      Full Street Address
                    </label>
                    <input
                      type="text"
                      value={formAddress}
                      onChange={(e) => setFormAddress(e.target.value)}
                      placeholder="e.g. Main Satiana Road, Near Rescue 1122, Faisalabad"
                      className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                    Cuisine Category
                  </label>
                  <input
                    required
                    type="text"
                    value={formCuisine}
                    onChange={(e) => setFormCuisine(e.target.value)}
                    placeholder="e.g. Desi Cuisine, BBQ, Burgers, Pizza"
                    className="w-full bg-white border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                      Delivery Time Label
                    </label>
                    <div className="relative">
                      <Clock className="w-3.5 h-3.5 text-[#D94E1F] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={formDeliveryTime}
                        onChange={(e) => setFormDeliveryTime(e.target.value)}
                        placeholder="25-35 min"
                        className="w-full bg-white border border-stone-300 rounded-xl pl-9 pr-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#D94E1F]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                      Discount Offer (%)
                    </label>
                    <div className="relative">
                      <Tag className="w-3.5 h-3.5 text-[#D94E1F] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="number"
                        min={0}
                        max={80}
                        value={formDiscount}
                        onChange={(e) => setFormDiscount(Number(e.target.value))}
                        className="w-full bg-white border border-stone-300 rounded-xl pl-9 pr-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-[#D94E1F]"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between bg-[#FAF7F2] border border-stone-200 rounded-xl px-4 py-3">
                  <div>
                    <p className="text-xs font-bold text-zinc-900">
                      Storefront Availability
                    </p>
                    <p className="text-[11px] text-zinc-600">
                      {formIsOpen
                        ? "Currently open and accepting customer orders"
                        : "Temporarily closed to incoming orders"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormIsOpen((prev) => !prev)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition-colors cursor-pointer ${
                      formIsOpen
                        ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                        : "bg-zinc-200 text-zinc-800 border-zinc-300"
                    }`}
                  >
                    {formIsOpen ? "Open" : "Closed"}
                  </button>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-zinc-900">
                    Restaurant Cover Photo (Upload or Paste URL)
                  </label>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2"> <label className="cursor-pointer inline-flex items-center gap-1.5 bg-[#F3EFE6] hover:bg-stone-200/80 border border-stone-300 text-xs font-bold text-zinc-900 px-3.5 py-2.5 rounded-xl shrink-0">
                      <Upload className="w-3.5 h-3.5 text-[#D94E1F]" />
                      {uploadingImg ? "Uploading..." : "Upload Photo"}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingImg}
                        onChange={handleImageFileUpload}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="url"
                      value={formImageUrl}
                      onChange={(e) => setFormImageUrl(e.target.value)}
                      placeholder="Or paste image URL..."
                      className="w-full bg-white border border-stone-300 rounded-xl px-3.5 py-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                    />
                  </div>
                  {formImageUrl && (
                    <div className="h-28 w-full rounded-xl overflow-hidden border border-stone-200 bg-[#F3EFE6]">
                      <img
                        src={formImageUrl}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-900 mb-1.5">
                    Short Description
                  </label>
                  <textarea
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Signature smash burgers, charcoal grills, and fresh naan..."
                    className="w-full bg-white border border-stone-300 rounded-xl px-4 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]"
                  />
                </div>

                {restSaveMsg && (
                  <p
                    className={`text-xs font-bold ${
                      restSaveMsg.startsWith("Error") ||
                      restSaveMsg.startsWith("Upload error")
                        ? "text-rose-700"
                        : "text-emerald-700"
                    }`}
                  >
                    {restSaveMsg}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={savingRest || uploadingImg}
                    className="flex-1 min-w-[140px] bg-[#D94E1F] hover:bg-[#BD3F14] disabled:opacity-50 text-white text-sm font-extrabold py-3 rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer sa-on-dark"
                  >
                    <Save className="w-4 h-4" />
                    {savingRest
                      ? "Saving..."
                      : drawerMode === "edit"
                      ? "Save Changes"
                      : "Create Restaurant"}
                  </button>

                  {drawerMode === "edit" && activeRestaurant && (
                    <button
                      type="button"
                      disabled={restaurantActionId === activeRestaurant.id}
                      onClick={() => {
                        const orderCount = orders.filter(
                          (o) => o.restaurant_id === activeRestaurant.id
                        ).length;
                        handleDeleteOrArchiveRestaurant(
                          activeRestaurant,
                          orderCount
                        );
                      }}
                      className="bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-800 text-sm font-bold px-4 py-3 rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      {orders.filter(
                        (o) => o.restaurant_id === activeRestaurant.id
                      ).length > 0
                        ? "Archive"
                        : "Delete"}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="bg-[#F3EFE6] border border-stone-300 text-zinc-800 text-sm font-semibold px-4 py-3 rounded-xl hover:bg-stone-200/70 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}