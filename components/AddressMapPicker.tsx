// components/AddressMapPicker.tsx
"use client";

import { useState, useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMapEvents,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import {
  calculateDeliveryDistanceAndFee,
  type FeeCalculationResult,
} from "@/lib/deliveryMath";

// Fix broken default marker icons in Next.js builds
const customPinIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export const FAISALABAD_ZONES = [
  { name: "D Ground", lat: 31.418, lng: 73.112 },
  { name: "People's Colony No. 1", lat: 31.4125, lng: 73.1155 },
  { name: "People's Colony No. 2", lat: 31.4065, lng: 73.108 },
  { name: "Kohinoor City", lat: 31.4138, lng: 73.1205 },
  { name: "Satiana Road", lat: 31.404, lng: 73.119 },
  { name: "Canal Road", lat: 31.429, lng: 73.126 },
  { name: "Madina Town", lat: 31.4255, lng: 73.1185 },
  { name: "Samanabad", lat: 31.3975, lng: 73.0845 },
];

interface AddressMapPickerProps {
  restaurantCoords: { lat: number; lng: number };
  onAddressVerified: (payload: {
    area: string;
    landmark: string;
    lat: number;
    lng: number;
    feeInfo: FeeCalculationResult;
  }) => void;
}

function RecenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], 16);
  }, [lat, lng, map]);
  return null;
}

function MapClickEvents({
  onSelect,
}: {
  onSelect: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function AddressMapPicker({
  restaurantCoords,
  onAddressVerified,
}: AddressMapPickerProps) {
  const [selectedArea, setSelectedArea] = useState(FAISALABAD_ZONES[0].name);
  const [landmark, setLandmark] = useState("");
  const [coords, setCoords] = useState({
    lat: FAISALABAD_ZONES[0].lat,
    lng: FAISALABAD_ZONES[0].lng,
  });
  const [locating, setLocating] = useState(false);

  const feeInfo = calculateDeliveryDistanceAndFee(
    restaurantCoords.lat,
    restaurantCoords.lng,
    coords.lat,
    coords.lng
  );

  // Sync changes back to parent checkout state
  useEffect(() => {
    onAddressVerified({
      area: selectedArea,
      landmark,
      lat: coords.lat,
      lng: coords.lng,
      feeInfo,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedArea, landmark, coords.lat, coords.lng]);

  const handleAreaChange = (areaName: string) => {
    setSelectedArea(areaName);
    const zone = FAISALABAD_ZONES.find((z) => z.name === areaName);
    if (zone) {
      setCoords({ lat: zone.lat, lng: zone.lng });
    }
  };

  const handleCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert("GPS is not supported by your browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocating(false);
      },
      () => {
        alert("Could not get GPS location. Please drag the pin on the map.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-4 rounded-2xl bg-[#181B20] border border-white/10 p-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-white">
            Pin Exact Delivery Location
          </h3>
          <p className="text-xs text-white/60">
            Select your area, then tap or drag the pin onto your street
          </p>
        </div>
        <button
          type="button"
          onClick={handleCurrentLocation}
          disabled={locating}
          className="px-3 py-2 rounded-xl bg-[#FF6B2B] hover:bg-[#ff7d45] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
        >
          {locating ? "Locating GPS..." : "Use My Current GPS"}
        </button>
      </div>

      {/* Area & Landmark Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-white/70 mb-1">
            Area / Colony *
          </label>
          <select
            value={selectedArea}
            onChange={(e) => handleAreaChange(e.target.value)}
            className="w-full rounded-xl bg-[#1C2029] border border-white/10 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF6B2B]"
          >
            {FAISALABAD_ZONES.map((z) => (
              <option key={z.name} value={z.name}>
                {z.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs text-white/70 mb-1">
            House #, Street & Nearest Landmark *
          </label>
          <input
            type="text"
            required
            placeholder="e.g. House 14, St 3, near Rex City"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
            className="w-full rounded-xl bg-[#1C2029] border border-white/10 px-3 py-2.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#FF6B2B]"
          />
        </div>
      </div>

      {/* Free OpenStreetMap Interactive Box */}
      <div className="h-64 w-full rounded-xl overflow-hidden border border-white/15 relative z-0">
        <MapContainer
          center={[coords.lat, coords.lng]}
          zoom={15}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap lat={coords.lat} lng={coords.lng} />
          <MapClickEvents
            onSelect={(lat, lng) => setCoords({ lat, lng })}
          />
          <Marker
            position={[coords.lat, coords.lng]}
            icon={customPinIcon}
            draggable={true}
            eventHandlers={{
              dragend: (e) => {
                const { lat, lng } = e.target.getLatLng();
                setCoords({ lat, lng });
              },
            }}
          />
        </MapContainer>
      </div>

      {/* Live Distance & Fee Status */}
      <div className="rounded-xl bg-[#1C2029] border border-white/10 p-3 flex items-center justify-between text-xs">
        <span className="text-white/70">
          Est. Distance: <strong className="text-white">{feeInfo.distanceKm} km</strong>
        </span>
        {feeInfo.isWithinZone ? (
          <span className="text-[#FFD43B] font-semibold">
            Delivery Fee: Rs. {feeInfo.deliveryFee}
          </span>
        ) : (
          <span className="text-red-400 font-semibold">
            Outside active zone (Max 8.5 km)
          </span>
        )}
      </div>
    </div>
  );
}