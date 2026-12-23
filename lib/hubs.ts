import { OTHER_ARRIVALS, OTHER_STATIONS, activeCityKey, type Arrival, type Hub } from "./city";
import { roadKm, type Point } from "./geo";

export type { Arrival, Hub };

/**
 * Hyderabad transit points. Coordinates are approximate (good to a few hundred metres),
 * so every distance built on them is shown as an estimate.
 */

const metro = (name: string, lat: number, lng: number): Hub => ({ name: `${name} Metro`, kind: "metro", lat, lng });

export const METRO_STATIONS: Hub[] = [
  metro("Miyapur", 17.4967, 78.3716),
  metro("JNTU College", 17.4985, 78.389),
  metro("KPHB Colony", 17.4937, 78.4018),
  metro("Kukatpally", 17.4849, 78.4138),
  metro("Bharat Nagar", 17.464, 78.43),
  metro("Erragadda", 17.4575, 78.4335),
  metro("ESI Hospital", 17.4474, 78.4381),
  metro("SR Nagar", 17.4415, 78.4419),
  metro("Ameerpet", 17.4375, 78.4483),
  metro("Punjagutta", 17.4285, 78.4505),
  metro("Khairatabad", 17.4114, 78.4609),
  metro("Lakdi-ka-pul", 17.4042, 78.4647),
  metro("Nampally", 17.3924, 78.469),
  metro("MGBS", 17.3784, 78.486),
  metro("Malakpet", 17.376, 78.499),
  metro("Dilsukhnagar", 17.3688, 78.5247),
  metro("LB Nagar", 17.3496, 78.5476),
  metro("Raidurg", 17.4421, 78.3772),
  metro("Hitech City", 17.448, 78.3812),
  metro("Durgam Cheruvu", 17.4436, 78.3876),
  metro("Madhapur", 17.441, 78.3915),
  metro("Peddamma Gudi", 17.4318, 78.404),
  metro("Jubilee Hills Check Post", 17.429, 78.413),
  metro("Yusufguda", 17.4353, 78.4268),
  metro("Madhura Nagar", 17.4372, 78.4398),
  metro("Begumpet", 17.4375, 78.4567),
  metro("Prakash Nagar", 17.4449, 78.466),
  metro("Rasoolpura", 17.4442, 78.4762),
  metro("Paradise", 17.4435, 78.487),
  metro("Parade Ground", 17.444, 78.498),
  metro("Secunderabad East", 17.436, 78.505),
  metro("Tarnaka", 17.428, 78.5386),
  metro("Habsiguda", 17.4081, 78.5412),
  metro("Uppal", 17.401, 78.559),
  metro("Narayanguda", 17.3966, 78.4895),
  metro("Sultan Bazar", 17.3846, 78.4836),
];

export const BUS_RAIL_HUBS: Hub[] = [
  { name: "MGBS Bus Station", kind: "bus", lat: 17.378, lng: 78.4853 },
  { name: "Jubilee Bus Station (JBS)", kind: "bus", lat: 17.448, lng: 78.4983 },
  { name: "Koti Bus Terminal", kind: "bus", lat: 17.385, lng: 78.486 },
  { name: "Secunderabad Railway Station", kind: "rail", lat: 17.4337, lng: 78.5016 },
  { name: "Kacheguda Railway Station", kind: "rail", lat: 17.3912, lng: 78.4996 },
  { name: "Lingampally Railway Station", kind: "rail", lat: 17.4835, lng: 78.3167 },
];

export type Nearest = { hub: Hub; km: number };

function nearestOf(list: Hub[], p: Point): Nearest {
  let best = { hub: list[0], km: roadKm(p, list[0]) };
  for (const hub of list.slice(1)) {
    const km = roadKm(p, hub);
    if (km < best.km) best = { hub, km };
  }
  return best;
}

/** Main stations of the active city. */
function stations(): Hub[] {
  const key = activeCityKey();
  return key === "hyd" ? [...METRO_STATIONS, ...BUS_RAIL_HUBS.filter((h) => h.kind === "bus")] : OTHER_STATIONS[key];
}

/** Nearest Metro station; in a city without a Metro, the nearest main bus or rail station. */
export const nearestMetro = (p: Point) => {
  const all = stations();
  const metros = all.filter((h) => h.kind === "metro");
  return nearestOf(metros.length ? metros : all, p);
};
/** Nearest Metro station or main bus station: where a candidate can get public transport home. */
export const nearestTransit = (p: Point) => nearestOf(stations(), p);

/* ---------- Out-of-station arrival points ---------- */


/**
 * Where out-of-town candidates get down. The tips are general guidance on what such
 * stations offer; counters and charges change, so each one says to confirm on arrival.
 */
export const ARRIVALS: Arrival[] = [
  {
    key: "sc",
    label: "Secunderabad Station",
    name: "Secunderabad Railway Station",
    kind: "rail",
    lat: 17.4337,
    lng: 78.5016,
    tips: [
      "Cloakroom: leave your luggage at the station cloakroom. It needs a locked bag, your ticket and a photo ID. Ask at the enquiry counter for the platform it is on.",
      "Freshen up: use the pay-and-use washrooms or the waiting hall on the main platform to change into formals before you leave.",
      "Onward: Secunderabad East Metro is a short walk from the station. Buses and autos leave from the main entrance.",
    ],
  },
  {
    key: "kcg",
    label: "Kacheguda",
    name: "Kacheguda Railway Station",
    kind: "rail",
    lat: 17.3912,
    lng: 78.4996,
    tips: [
      "Cloakroom: the station has a cloakroom for locked bags. Carry your ticket and a photo ID, and confirm timings at the enquiry counter.",
      "Freshen up: use the waiting hall and pay-and-use washrooms inside the station to change into formals.",
      "Onward: there is no Metro at the station gate. Take a bus or a short auto ride to the nearest Metro station shown below.",
    ],
  },
  {
    key: "mgbs",
    label: "MGBS",
    name: "MGBS Bus Station",
    kind: "bus",
    lat: 17.378,
    lng: 78.4853,
    tips: [
      "Cloakroom: MGBS has a luggage cloakroom. Lock your bag, keep the receipt safe and check the closing time before you leave.",
      "Freshen up: pay-and-use washrooms are inside the terminal. Change into formals here; venues rarely have a place to do it.",
      "Onward: MGBS Metro station is attached to the bus station, and city buses leave from the same complex.",
    ],
  },
];

/** Arrival points of the active city. */
export const arrivals = (): Arrival[] => (activeCityKey() === "hyd" ? ARRIVALS : OTHER_ARRIVALS[activeCityKey() as "blr" | "chn" | "apc"]);
export const arrivalByKey = (key: string) => arrivals().find((a) => a.key === key) ?? null;
