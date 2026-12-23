import { FARE_SLABS, activeCityKey } from "./city";

export type Point = { lat: number; lng: number };

/** Roads are longer than straight lines: Haversine distance × 1.35 approximates city road distance. */
const ROAD_FACTOR = 1.35;
/** Conservative door-to-door city speed (bus / auto / metro mix), km/h. */
const CITY_SPEED_KMH = 18;

/** Straight-line (great-circle) distance in km. */
export function straightKm(a: Point, b: Point) {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Estimated road distance in km between two points. */
export function roadKm(a: Point, b: Point) {
  return straightKm(a, b) * ROAD_FACTOR;
}

export function travelMinutes(km: number) {
  return Math.max(5, Math.round(((km / CITY_SPEED_KMH) * 60) / 5) * 5);
}

export function formatKm(km: number) {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

export function formatMinutes(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/* ---------- Fares (estimates) ---------- */

/**
 * Distance slabs per city (see city.ts), e.g. Hyderabad Metro from ₹15 to ₹60 per ride.
 * The slab boundaries are an approximation, not any operator's official fare chart.
 */
/** Cheapest public transport in the active city: its Metro, or the city bus where there is no Metro. */
export function metroFare(km: number) {
  return FARE_SLABS[activeCityKey()].find(([max]) => km <= max)![1];
}

export const BIKE_RATE = 8;
export const AUTO_RATE = 14;
export const bikeFare = (km: number) => Math.round(km * BIKE_RATE);
export const autoFare = (km: number) => Math.round(km * AUTO_RATE);

/* ---------- Ordering ---------- */

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Stops that open within this many minutes of each other can be visited in either order. */
const FLEX_MINUTES = 30;

/**
 * Chronological first, geographical second: always serve the earliest-opening
 * stops, and among stops that open around the same time go to the nearest one.
 */
export function orderStops<T extends Point & { start: string }>(stops: T[], origin: Point | null): T[] {
  const remaining = [...stops].sort((a, b) => a.start.localeCompare(b.start));
  const ordered: T[] = [];
  let current: Point | null = origin;

  while (remaining.length) {
    const earliest = minutes(remaining[0].start);
    let best = 0;
    if (current) {
      for (let i = 1; i < remaining.length; i++) {
        if (minutes(remaining[i].start) - earliest > FLEX_MINUTES) break;
        if (roadKm(current, remaining[i]) < roadKm(current, remaining[best])) best = i;
      }
    }
    const next = remaining.splice(best, 1)[0];
    ordered.push(next);
    current = next;
  }
  return ordered;
}

/* ---------- Deep links ---------- */

const ll = (p: Point) => `${p.lat},${p.lng}`;

/** Google Maps directions deep link. Without an origin, Maps starts from the device location. */
export function mapsRouteUrl(stops: Point[], origin: Point | null) {
  if (!stops.length) return "https://www.google.com/maps";
  const params = new URLSearchParams({ api: "1", travelmode: "transit" });
  if (origin) params.set("origin", ll(origin));
  params.set("destination", ll(stops[stops.length - 1]));
  if (stops.length > 1) params.set("waypoints", stops.slice(0, -1).map(ll).join("|"));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function mapsPlaceUrl(p: Point) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ll(p))}`;
}

/** Uber universal link: opens the app (or mobile web) with pickup at the rider's location. */
export function bookRideUrl(p: Point, name: string) {
  const params = new URLSearchParams({ action: "setPickup", pickup: "my_location" });
  params.set("dropoff[latitude]", String(p.lat));
  params.set("dropoff[longitude]", String(p.lng));
  params.set("dropoff[nickname]", name);
  return `https://m.uber.com/ul/?${params.toString()}`;
}
