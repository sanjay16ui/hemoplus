export interface AreaPreset {
  label: string;
  lat: number;
  lng: number;
}

// Chennai localities — matches the city of the real seeded banks.
export const AREA_PRESETS: AreaPreset[] = [
  { label: "T Nagar", lat: 13.0418, lng: 80.2341 },
  { label: "Anna Nagar", lat: 13.085, lng: 80.2101 },
  { label: "Adyar", lat: 13.0012, lng: 80.2565 },
  { label: "Velachery", lat: 12.9791, lng: 80.2201 },
  { label: "Mylapore", lat: 13.0339, lng: 80.2619 },
  { label: "Egmore", lat: 13.0732, lng: 80.2609 },
];

const EARTH_RADIUS_KM = 6371;

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}
