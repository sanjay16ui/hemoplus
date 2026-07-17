"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useState } from "react";
import { MapContainer, Marker, Polyline, Popup, TileLayer } from "react-leaflet";
import { listAssignedPairs, listBanksForMap } from "@/lib/actions";
import { listActiveReservations } from "@/lib/reservationActions";
import type { AssignedPair, BankConfidence, MapBank } from "@/lib/types";

const CONFIDENCE_COLOR: Record<BankConfidence, string> = {
  verified: "#16a34a",
  fresh: "#eab308",
  aging: "#eab308",
  unknown: "#dc2626",
};

const RESERVED_COLOR = "#7c3aed";
const USER_COLOR = "#0ea5e9";

function colorFor(confidence: BankConfidence | null, reserved: boolean): string {
  if (reserved) return RESERVED_COLOR;
  return confidence ? CONFIDENCE_COLOR[confidence] : "#71717a";
}

function dotIcon(color: string, size: number) {
  return L.divIcon({
    className: "",
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid white;box-shadow:0 0 6px rgba(0,0,0,0.5);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

const CHENNAI_CENTER: [number, number] = [13.03, 80.24];

const LEGEND_ITEMS: { color: string; label: string }[] = [
  { color: CONFIDENCE_COLOR.verified, label: "Verified" },
  { color: CONFIDENCE_COLOR.fresh, label: "Fresh / aging" },
  { color: CONFIDENCE_COLOR.unknown, label: "Unknown" },
  { color: RESERVED_COLOR, label: "Reserved" },
  { color: USER_COLOR, label: "You" },
];

export default function BankMap() {
  const [banks, setBanks] = useState<MapBank[]>([]);
  const [reservedBankIds, setReservedBankIds] = useState<Set<number>>(
    new Set(),
  );
  const [assignedPairs, setAssignedPairs] = useState<AssignedPair[]>([]);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(
    null,
  );

  useEffect(() => {
    listBanksForMap().then(setBanks);
    listActiveReservations().then((reservations) =>
      setReservedBankIds(new Set(reservations.map((r) => r.bank_id))),
    );
    listAssignedPairs().then(setAssignedPairs);
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserLocation([pos.coords.latitude, pos.coords.longitude]),
      () => {
        /* silently ignore — map still works without it */
      },
      { timeout: 8000 },
    );
  }, []);

  return (
    <div className="relative overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
      <MapContainer
        center={userLocation ?? CHENNAI_CENTER}
        zoom={12}
        style={{ height: "360px", width: "100%" }}
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {assignedPairs.map((pair) => (
          <Polyline
            key={`${pair.requestId}-${pair.bankId}`}
            positions={[
              [pair.requestLat, pair.requestLng],
              [pair.bankLat, pair.bankLng],
            ]}
            pathOptions={{ color: RESERVED_COLOR, weight: 2, dashArray: "6 6" }}
          />
        ))}

        {userLocation && (
          <Marker position={userLocation} icon={dotIcon(USER_COLOR, 16)}>
            <Popup>You are here</Popup>
          </Marker>
        )}

        {banks.map((bank) => {
          const reserved = reservedBankIds.has(bank.id);
          return (
            <Marker
              key={bank.id}
              position={[bank.lat, bank.lng]}
              icon={dotIcon(colorFor(bank.confidence, reserved), 20)}
            >
              <Popup>
                <div className="text-sm">
                  <p className="font-semibold">{bank.name}</p>
                  {bank.distance !== null && (
                    <p>{bank.distance.toFixed(1)} km away</p>
                  )}
                  {bank.blood_type && bank.stock_count !== null && (
                    <p>
                      {bank.stock_count} unit(s) of {bank.blood_type}
                    </p>
                  )}
                  {bank.confidence && (
                    <p className="capitalize text-zinc-500">
                      {bank.confidence}
                    </p>
                  )}
                  {reserved && (
                    <p className="font-medium" style={{ color: RESERVED_COLOR }}>
                      Reserved
                    </p>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      <div className="pointer-events-none absolute bottom-2 left-2 z-[1000] rounded-md bg-white/90 p-2 text-xs shadow dark:bg-zinc-950/90">
        {LEGEND_ITEMS.map((item) => (
          <div key={item.label} className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <span className="text-zinc-700 dark:text-zinc-300">
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
