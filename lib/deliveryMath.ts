// lib/deliveryMath.ts

export type DeliveryMode = "SELF" | "SP_RIDER";

export interface FeeCalculationResult {
  distanceKm: number;
  deliveryFee: number | null; // null = out of delivery range
  isWithinZone: boolean;
  riderNavUrl: string;
}

export interface OrderCommissionBreakdown {
  foodSubtotal: number;
  deliveryFee: number;
  customerTotal: number;
  commissionRate: number;
  platformCommission: number;
  riderPayout: number;
  restaurantNetPayout: number;
  platformNetProfit: number;
}

/**
 * Calculates road distance (Haversine * 1.3 Faisalabad road factor) & delivery fee
 */
export function calculateDeliveryDistanceAndFee(
  restLat: number,
  restLng: number,
  custLat: number,
  custLng: number
): FeeCalculationResult {
  const R = 6371; // Earth radius in km
  const dLat = ((custLat - restLat) * Math.PI) / 180;
  const dLng = ((custLng - restLng) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((restLat * Math.PI) / 180) *
      Math.cos((custLat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const straightKm = R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  const roadKm = Number((straightKm * 1.3).toFixed(1));

  let deliveryFee: number | null = null;
  if (roadKm <= 3) deliveryFee = 70;
  else if (roadKm <= 6) deliveryFee = 100;
  else if (roadKm <= 8.5) deliveryFee = 140;

  return {
    distanceKm: roadKm,
    deliveryFee,
    isWithinZone: deliveryFee !== null,
    riderNavUrl: `https://www.google.com/maps/dir/?api=1&destination=${custLat},${custLng}`,
  };
}

/**
 * Calculates exact split between Restaurant, Rider, and The SP Food
 */
export function calculateOrderFinancials(
  foodSubtotal: number,
  deliveryFee: number,
  deliveryMode: DeliveryMode,
  customCommissionRate?: number
): OrderCommissionBreakdown {
  const customerTotal = foodSubtotal + deliveryFee;

  // Default rates: 10% if restaurant uses own rider, 18% if SP rider delivers
  const rate =
    customCommissionRate ?? (deliveryMode === "SELF" ? 0.1 : 0.18);

  const platformCommission = Math.round(foodSubtotal * rate);

  if (deliveryMode === "SELF") {
    // Restaurant delivers with own rider & keeps delivery fee
    return {
      foodSubtotal,
      deliveryFee,
      customerTotal,
      commissionRate: rate,
      platformCommission,
      riderPayout: 0,
      restaurantNetPayout: customerTotal - platformCommission,
      platformNetProfit: platformCommission,
    };
  }

  // SP_RIDER delivers: Rider gets 100% delivery fee + Rs. 20 peak subsidy
  const riderSubsidy = 20;
  const riderPayout = deliveryFee + riderSubsidy;

  return {
    foodSubtotal,
    deliveryFee,
    customerTotal,
    commissionRate: rate,
    platformCommission,
    riderPayout,
    restaurantNetPayout: foodSubtotal - platformCommission,
    platformNetProfit: platformCommission - riderSubsidy,
  };
}