// components/CheckoutPinMap.tsx
"use client";

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMapEvents,
  useMap,
} from "react-leaflet";
import L from "leaflet";

const pinIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export const AREA_COORDINATES: Record<string, { lat: number; lng: number }> = {
  "D Ground": { lat: 31.418, lng: 73.112 },
  "People's Colony No. 1": { lat: 31.4125, lng: 73.1155 },
  "People's Colony No. 2": { lat: 31.4065, lng: 73.108 },
  "Kohinoor": { lat: 31.4138, lng: 73.1205 },
  "Kohinoor City": { lat: 31.4138, lng: 73.1205 },
  "Satiana Road": { lat: 31.404, lng: 73.119 },
  "Canal Road": { lat: 31.429, lng: 73.126 },
  "Madina Town": { lat: 31.4255, lng: 73.1185 },
  "Samanabad": { lat: 31.3975, lng: 73.0845 },
  "Batala Colony": { lat: 31.402, lng: 73.103 },
};

interface CheckoutPinMapProps {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
}

function RecenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], 16);
  }, [lat, lng, map]);
  return null;
}

function ClickHandler({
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

export default function CheckoutPinMap({
  lat,
  lng,
  onChange,
}: CheckoutPinMapProps) {
  return (
    <div className="h-56 w-full rounded-xl overflow-hidden border border-stone-300 relative z-0">
      <MapContainer
        center={[lat, lng]}
        zoom={15}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterMap lat={lat} lng={lng} />
        <ClickHandler onSelect={onChange} />
        <Marker
          position={[lat, lng]}
          icon={pinIcon}
          draggable={true}
          eventHandlers={{
            dragend: (e) => {
              const pos = e.target.getLatLng();
              onChange(pos.lat, pos.lng);
            },
          }}
        />
      </MapContainer>
    </div>
  );
}