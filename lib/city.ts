/**
 * The city hub the app is showing. Everything that depends on the city (area lists,
 * fare slabs, stations, arrival points, listings) reads the active city from here.
 *
 * The active key is set by the app shell while it renders, from the saved choice, so
 * every screen below it sees the same city on the server and in the browser.
 *
 * All coordinates are approximate (area centres and station positions good to a few
 * hundred metres) and every fare is an estimate, not an operator's fare chart.
 */

export type Point = { lat: number; lng: number };
export type CityKey = "hyd" | "blr" | "chn" | "apc";
export type Hub = Point & { name: string; kind: "metro" | "bus" | "rail" };
export type Arrival = Hub & { key: string; label: string; tips: string[] };
export type FareSlabs = [maxKm: number, fare: number][];

export type CityInfo = {
  key: CityKey;
  label: string;
  /** City names a listing may carry for this hub. */
  names: string[];
  /** Centres used to decide which sample places belong to this hub. */
  centres: Point[];
  /** The cheap public transport the fare estimate is based on. */
  transit: "Metro" | "City Bus";
  transitNote: string;
};

export const CITIES: CityInfo[] = [
  { key: "hyd", label: "Hyderabad", names: ["Hyderabad", "Secunderabad"], centres: [{ lat: 17.44, lng: 78.44 }], transit: "Metro", transitNote: "₹15–₹60 per ride" },
  { key: "blr", label: "Bengaluru", names: ["Bengaluru", "Bangalore"], centres: [{ lat: 12.97, lng: 77.62 }], transit: "Metro", transitNote: "₹10–₹90 per ride" },
  { key: "chn", label: "Chennai", names: ["Chennai"], centres: [{ lat: 13.03, lng: 80.23 }], transit: "Metro", transitNote: "₹10–₹50 per ride" },
  {
    key: "apc",
    label: "Vijayawada / Vizag",
    names: ["Vijayawada", "Visakhapatnam", "Vizag"],
    centres: [
      { lat: 16.51, lng: 80.64 },
      { lat: 17.73, lng: 83.31 },
    ],
    transit: "City Bus",
    transitNote: "₹10–₹50 per ride",
  },
];

export const DEFAULT_CITY: CityKey = "hyd";
export const isCityKey = (v: unknown): v is CityKey => CITIES.some((c) => c.key === v);
export const cityInfo = (key: CityKey) => CITIES.find((c) => c.key === key)!;

let active: CityKey = DEFAULT_CITY;
export const setActiveCity = (key: string) => {
  active = isCityKey(key) ? key : DEFAULT_CITY;
};
export const activeCityKey = () => active;
export const activeCity = () => cityInfo(active);
/** "Metro" or "City Bus": the word to put beside the cheap fare. */
export const transitName = () => activeCity().transit;
export const cityOfName = (name: string): CityKey => CITIES.find((c) => c.names.some((n) => n.toLowerCase() === name.trim().toLowerCase()))?.key ?? DEFAULT_CITY;

/* ---------- Fare slabs (estimates) ---------- */

export const FARE_SLABS: Record<CityKey, FareSlabs> = {
  hyd: [[2, 15], [5, 25], [10, 35], [15, 45], [20, 55], [Infinity, 60]],
  blr: [[2, 10], [4, 20], [6, 30], [8, 40], [10, 50], [15, 60], [20, 70], [25, 80], [Infinity, 90]],
  chn: [[2, 10], [5, 20], [12, 30], [21, 40], [Infinity, 50]],
  // No Metro: city bus estimate.
  apc: [[2, 10], [6, 15], [10, 20], [16, 30], [25, 40], [Infinity, 50]],
};

/* ---------- Areas outside Hyderabad (Hyderabad's live in areas.ts) ---------- */

export const OTHER_AREAS: Record<Exclude<CityKey, "hyd">, Record<string, Point>> = {
  blr: {
    Whitefield: { lat: 12.9698, lng: 77.75 },
    "Electronic City": { lat: 12.8452, lng: 77.6602 },
    Koramangala: { lat: 12.9352, lng: 77.6245 },
    Marathahalli: { lat: 12.9569, lng: 77.7011 },
    "HSR Layout": { lat: 12.9116, lng: 77.6474 },
    "BTM Layout": { lat: 12.9166, lng: 77.6101 },
    Indiranagar: { lat: 12.9719, lng: 77.6412 },
    Bellandur: { lat: 12.9304, lng: 77.6784 },
    Hebbal: { lat: 13.0358, lng: 77.597 },
    "Manyata Tech Park": { lat: 13.048, lng: 77.62 },
    Jayanagar: { lat: 12.9308, lng: 77.5838 },
    Majestic: { lat: 12.9767, lng: 77.5713 },
    Yeshwanthpur: { lat: 13.028, lng: 77.54 },
    "KR Puram": { lat: 13.0075, lng: 77.695 },
    Bommanahalli: { lat: 12.901, lng: 77.618 },
    "Silk Board": { lat: 12.9177, lng: 77.6238 },
    "MG Road": { lat: 12.975, lng: 77.606 },
    Rajajinagar: { lat: 12.99, lng: 77.553 },
    Banashankari: { lat: 12.9255, lng: 77.5468 },
    "JP Nagar": { lat: 12.9063, lng: 77.5857 },
  },
  chn: {
    Sholinganallur: { lat: 12.901, lng: 80.2279 },
    Perungudi: { lat: 12.9654, lng: 80.2461 },
    Guindy: { lat: 13.0067, lng: 80.2206 },
    "T Nagar": { lat: 13.0418, lng: 80.2341 },
    Tambaram: { lat: 12.9249, lng: 80.1278 },
    Velachery: { lat: 12.9815, lng: 80.218 },
    Ambattur: { lat: 13.1143, lng: 80.1548 },
    Siruseri: { lat: 12.823, lng: 80.219 },
    Taramani: { lat: 12.9863, lng: 80.2432 },
    Thoraipakkam: { lat: 12.94, lng: 80.234 },
    Porur: { lat: 13.0382, lng: 80.1565 },
    "Anna Nagar": { lat: 13.085, lng: 80.2101 },
    Egmore: { lat: 13.0732, lng: 80.2609 },
    Nungambakkam: { lat: 13.0569, lng: 80.2425 },
    Adyar: { lat: 13.0012, lng: 80.2565 },
    Chromepet: { lat: 12.9516, lng: 80.1462 },
    Vadapalani: { lat: 13.05, lng: 80.2121 },
    Koyambedu: { lat: 13.0694, lng: 80.1948 },
    Navalur: { lat: 12.8459, lng: 80.2265 },
    "Mount Road": { lat: 13.06, lng: 80.264 },
  },
  apc: {
    "Benz Circle": { lat: 16.4975, lng: 80.656 },
    Governorpet: { lat: 16.512, lng: 80.625 },
    "Auto Nagar": { lat: 16.489, lng: 80.68 },
    Gannavaram: { lat: 16.541, lng: 80.803 },
    Labbipet: { lat: 16.502, lng: 80.64 },
    Gunadala: { lat: 16.525, lng: 80.66 },
    Rushikonda: { lat: 17.782, lng: 83.385 },
    "Dwaraka Nagar": { lat: 17.728, lng: 83.308 },
    Gajuwaka: { lat: 17.685, lng: 83.203 },
    Madhurawada: { lat: 17.817, lng: 83.344 },
    "MVP Colony": { lat: 17.741, lng: 83.337 },
    Siripuram: { lat: 17.72, lng: 83.318 },
  },
};

/** The areas offered as quick filters on the feed. */
export const FEATURED_AREAS: Record<CityKey, string[]> = {
  hyd: ["Hitech City", "Madhapur", "Ameerpet", "Gachibowli", "Begumpet"],
  blr: ["Whitefield", "Electronic City", "Koramangala", "Marathahalli", "Manyata Tech Park"],
  chn: ["Sholinganallur", "Guindy", "Perungudi", "T Nagar", "Ambattur"],
  apc: ["Benz Circle", "Governorpet", "Rushikonda", "Dwaraka Nagar", "Gajuwaka"],
};

export const OTHER_ALIASES: Record<Exclude<CityKey, "hyd">, Record<string, string>> = {
  blr: {
    "e city": "Electronic City",
    "ecity": "Electronic City",
    "electronics city": "Electronic City",
    itpl: "Whitefield",
    "manyata": "Manyata Tech Park",
    "manyata embassy": "Manyata Tech Park",
    hsr: "HSR Layout",
    btm: "BTM Layout",
    "k r puram": "KR Puram",
    "kempegowda bus station": "Majestic",
    "outer ring road": "Bellandur",
    "m g road": "MG Road",
  },
  chn: {
    omr: "Thoraipakkam",
    "t nagar": "T Nagar",
    "t. nagar": "T Nagar",
    "thyagaraya nagar": "T Nagar",
    sipcot: "Siruseri",
    "tidel park": "Taramani",
    "dlf it park": "Porur",
    "olympia tech park": "Guindy",
    "anna salai": "Mount Road",
    cmbt: "Koyambedu",
  },
  apc: {
    "it hill": "Rushikonda",
    "it sez": "Rushikonda",
    "rtc complex": "Dwaraka Nagar",
    "mg road vijayawada": "Labbipet",
    "bandar road": "Labbipet",
    "mvp": "MVP Colony",
    "medha towers": "Gannavaram",
  },
};

/* ---------- Stations outside Hyderabad ---------- */

const metro = (name: string, lat: number, lng: number): Hub => ({ name: `${name} Metro`, kind: "metro", lat, lng });
const bus = (name: string, lat: number, lng: number): Hub => ({ name, kind: "bus", lat, lng });
const rail = (name: string, lat: number, lng: number): Hub => ({ name, kind: "rail", lat, lng });

/** Main stations a candidate can get public transport from. */
export const OTHER_STATIONS: Record<Exclude<CityKey, "hyd">, Hub[]> = {
  blr: [
    metro("Whitefield (Kadugodi)", 12.9957, 77.7577),
    metro("Pattandur Agrahara (ITPL)", 12.9876, 77.7376),
    metro("KR Puram", 13.0003, 77.677),
    metro("Baiyappanahalli", 12.9907, 77.6525),
    metro("Indiranagar", 12.9783, 77.6387),
    metro("MG Road", 12.9755, 77.6068),
    metro("Majestic", 12.9757, 77.5728),
    metro("Central Silk Board", 12.9177, 77.6238),
    metro("Electronic City", 12.8456, 77.6603),
    metro("Bommasandra", 12.8165, 77.689),
    metro("RV Road", 12.9213, 77.5802),
    metro("Jayanagar", 12.9296, 77.5802),
    metro("Banashankari", 12.9152, 77.5736),
    metro("Yeshwanthpur", 13.0235, 77.55),
    metro("Nagasandra", 13.048, 77.5001),
    metro("Kengeri", 12.908, 77.4766),
    bus("Majestic Bus Station", 12.9774, 77.5713),
    bus("Shantinagar Bus Station", 12.9553, 77.5937),
    bus("Hebbal Bus Stop", 13.0358, 77.597),
  ],
  chn: [
    metro("Chennai Central", 13.0827, 80.2757),
    metro("Egmore", 13.079, 80.261),
    metro("Thousand Lights", 13.0585, 80.2585),
    metro("Teynampet", 13.044, 80.2473),
    metro("Nandanam", 13.0308, 80.2398),
    metro("Saidapet", 13.0237, 80.2283),
    metro("Little Mount", 13.0147, 80.2241),
    metro("Guindy", 13.0085, 80.2206),
    metro("Alandur", 13.0042, 80.2015),
    metro("St Thomas Mount", 12.9951, 80.2),
    metro("Airport", 12.9807, 80.1642),
    metro("Ashok Nagar", 13.0354, 80.2114),
    metro("Vadapalani", 13.0505, 80.2121),
    metro("CMBT", 13.0685, 80.2056),
    metro("Koyambedu", 13.0733, 80.1948),
    metro("Thirumangalam", 13.0852, 80.1998),
    metro("Anna Nagar Tower", 13.085, 80.2087),
    metro("Washermanpet", 13.1077, 80.2807),
    rail("Velachery MRTS Station", 12.9785, 80.2206),
    rail("Thiruvanmiyur MRTS Station", 12.9866, 80.2595),
    rail("Tambaram Railway Station", 12.9249, 80.127),
    bus("Koyambedu Bus Terminus (CMBT)", 13.0694, 80.2056),
    bus("Sholinganallur Bus Stop", 12.901, 80.2279),
    bus("Ambattur Estate Bus Stand", 13.098, 80.162),
  ],
  apc: [
    bus("Vijayawada Bus Station (PNBS)", 16.5088, 80.617),
    bus("Benz Circle Bus Stop", 16.499, 80.656),
    bus("Auto Nagar Bus Terminal", 16.489, 80.678),
    rail("Vijayawada Junction", 16.518, 80.619),
    bus("Dwaraka Bus Station (RTC Complex)", 17.726, 83.307),
    bus("Maddilapalem Bus Station", 17.736, 83.321),
    bus("Gajuwaka Bus Station", 17.69, 83.21),
    bus("Madhurawada Bus Stop", 17.8, 83.355),
    bus("Rushikonda Bus Stop", 17.782, 83.385),
    rail("Visakhapatnam Junction", 17.722, 83.29),
  ],
};

const CLOAK = "Cloakroom: large stations have a cloakroom for locked bags. Carry your ticket and a photo ID, and confirm the counter and timings at the enquiry desk.";
const FRESH = "Freshen up: use the waiting hall and pay-and-use washrooms to change into formals before you leave; venues rarely have a place to do it.";

export const OTHER_ARRIVALS: Record<Exclude<CityKey, "hyd">, Arrival[]> = {
  blr: [
    { key: "sbc", label: "KSR Bengaluru", name: "KSR Bengaluru City Station", kind: "rail", lat: 12.9781, lng: 77.5695, tips: [CLOAK, FRESH, "Onward: Majestic Metro and the main city bus station are a short walk from the station."] },
    { key: "ypr", label: "Yesvantpur", name: "Yesvantpur Junction", kind: "rail", lat: 13.0237, lng: 77.551, tips: [CLOAK, FRESH, "Onward: Yeshwanthpur Metro is beside the station. Check which exit you need before you walk."] },
    { key: "kbs", label: "Majestic Bus Station", name: "Majestic Bus Station", kind: "bus", lat: 12.9774, lng: 77.5713, tips: ["Cloakroom: ask at the enquiry counter whether the luggage room is open; if not, the railway station cloakroom is across the road.", FRESH, "Onward: Majestic Metro is inside the same complex, and city buses leave from the next platform block."] },
  ],
  chn: [
    { key: "mas", label: "Chennai Central", name: "Chennai Central Station", kind: "rail", lat: 13.0827, lng: 80.2757, tips: [CLOAK, FRESH, "Onward: Chennai Central Metro is under the station, and suburban trains leave from the adjoining terminal."] },
    { key: "ms", label: "Chennai Egmore", name: "Chennai Egmore Station", kind: "rail", lat: 13.0779, lng: 80.2616, tips: [CLOAK, FRESH, "Onward: Egmore Metro is at the station. For OMR venues, plan a bus or shared auto for the last stretch."] },
    { key: "cmbt", label: "Koyambedu (CMBT)", name: "Koyambedu Bus Terminus (CMBT)", kind: "bus", lat: 13.0694, lng: 80.2056, tips: ["Arriving by bus: many long-distance buses now end at Kilambakkam instead of Koyambedu. Check your ticket for the terminus.", "Cloakroom and washrooms: ask at the terminus enquiry counter; lock your bag and keep the receipt.", "Onward: CMBT Metro is beside the terminus."] },
  ],
  apc: [
    { key: "bza", label: "Vijayawada Jn", name: "Vijayawada Junction", kind: "rail", lat: 16.518, lng: 80.619, tips: [CLOAK, FRESH, "Onward: city buses and autos leave from the main entrance. There is no Metro; agree the auto fare before you get in."] },
    { key: "pnbs", label: "Vijayawada PNBS", name: "Vijayawada Bus Station (PNBS)", kind: "bus", lat: 16.5088, lng: 80.617, tips: ["Cloakroom: ask at the enquiry counter for the luggage room; lock your bag and keep the receipt.", FRESH, "Onward: city buses leave from the same complex."] },
    { key: "vskp", label: "Visakhapatnam Jn", name: "Visakhapatnam Junction", kind: "rail", lat: 17.722, lng: 83.29, tips: [CLOAK, FRESH, "Onward: city buses to Rushikonda and Madhurawada pass the RTC Complex, a short auto ride away."] },
    { key: "dbs", label: "Vizag RTC Complex", name: "Dwaraka Bus Station (RTC Complex)", kind: "bus", lat: 17.726, lng: 83.307, tips: ["Cloakroom: ask at the enquiry counter for the luggage room; lock your bag and keep the receipt.", FRESH, "Onward: city buses to the IT Hill side leave from here."] },
  ],
};

/* ---------- Weekend / holiday guard ---------- */

/** Fixed-date national holidays (month-day). Festivals whose date moves each year are not listed. */
const FIXED_HOLIDAYS: Record<string, string> = {
  "1-1": "New Year's Day",
  "1-26": "Republic Day",
  "5-1": "May Day",
  "8-15": "Independence Day",
  "10-2": "Gandhi Jayanti",
  "12-25": "Christmas",
};

/** Why a drive date deserves a second check: a weekend or a fixed public holiday. Null on a working day. */
export function offDayOf(date: Date): { kind: "weekend" | "holiday"; label: string } | null {
  const holiday = FIXED_HOLIDAYS[`${date.getMonth() + 1}-${date.getDate()}`];
  if (holiday) return { kind: "holiday", label: holiday };
  const day = date.getDay();
  if (day === 0 || day === 6) return { kind: "weekend", label: day === 0 ? "Sunday" : "Saturday" };
  return null;
}
