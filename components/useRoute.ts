"use client";

import { useMemo, useState } from "react";
import { areaPoint } from "@/lib/areas";
import { activeCity, transitName } from "@/lib/city";
import { AUTO_RATE, BIKE_RATE, autoFare, bikeFare, metroFare, roadKm, travelMinutes, type Point } from "@/lib/geo";
import { EMPTY_IDS, KEYS, useStored } from "@/lib/hooks";
import { arrivalByKey } from "@/lib/hubs";
import { planOrder } from "@/lib/scheduler";
import { useWalkins } from "@/lib/walkins";

export const RAIN_BUFFER_MIN = 25;

/** Reporting time minus the trip, as "HH:MM" (never before midnight). */
export function leaveBy(start: string, tripMin: number) {
  const [h, m] = start.split(":").map(Number);
  const t = Math.max(0, h * 60 + m - tripMin);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

type LocState = { status: "idle" | "loading" | "error"; point: Point | null; message?: string };

/**
 * The saved drives for one day, ordered into a route, with the distance into each stop
 * and the three fare totals. Shared by My Day (the list) and Route & Fares (the numbers).
 */
export function useRoute() {
  const WALKINS = useWalkins("all");
  const [saved, setSaved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [home, setHome] = useStored<string>(KEYS.home, "");
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const [loc, setLoc] = useState<LocState>({ status: "idle", point: null });

  const stopsAll = useMemo(() => WALKINS.filter((w) => saved.includes(w.id)), [WALKINS, saved]);
  // Distances start from the phone's location when shared, otherwise from the user's PG / hostel area.
  // An out-of-station candidate starts from the railway or bus station they arrive at.
  const [arrivalKey, setArrivalKey] = useStored<string>(KEYS.arrival, "");
  const arrival = arrivalByKey(arrivalKey);
  const origin: Point | null = loc.point ?? arrival ?? areaPoint(home) ?? null;
  const originLabel = loc.point ? "your location" : arrival ? arrival.name : home;
  const addStops = (ids: string[]) => setSaved((list) => [...list, ...ids.filter((id) => !list.includes(id))]);
  const days = useMemo(() => Array.from(new Set(stopsAll.map((w) => w.dayOffset))).sort((a, b) => a - b), [stopsAll]);
  // Defaults to the earliest day with stops, which is today whenever today has any.
  const day = pickedDay !== null && days.includes(pickedDay) ? pickedDay : (days[0] ?? null);

  const [rain, setRain] = useStored<boolean>(KEYS.rain, false);
  const stops = useMemo(() => planOrder(stopsAll.filter((w) => w.dayOffset === day), origin, rain ? RAIN_BUFFER_MIN : 0), [stopsAll, day, origin, rain]);

  /** Road distance into each stop; null when there is nothing to measure from. */
  const legs = useMemo(() => {
    let prev: Point | null = origin;
    return stops.map((s) => {
      const km = prev ? roadKm(prev, s) : null;
      prev = s;
      return km;
    });
  }, [stops, origin]);

  // Rain / Heavy Traffic Mode: every hop gets extra time, and Metro is put ahead of bike taxis.
  const buffer = rain ? RAIN_BUFFER_MIN : 0;
  const measured = legs.filter((km): km is number => km !== null);
  const totalKm = measured.reduce((sum, km) => sum + km, 0);
  const totalMin = measured.reduce((sum, km) => sum + travelMinutes(km) + buffer, 0);
  const fares = [
    { key: "metro", label: transitName(), amount: measured.reduce((sum, km) => sum + metroFare(km), 0), basis: activeCity().transitNote },
    { key: "bike", label: "Rapido Bike Taxi", amount: bikeFare(totalKm), basis: `₹${BIKE_RATE}/km` },
    { key: "auto", label: "Auto / Uber Auto", amount: autoFare(totalKm), basis: `₹${AUTO_RATE}/km` },
  ];
  const cheapest = Math.min(...fares.map((f) => f.amount));

  const locate = () => {
    if (!("geolocation" in navigator)) {
      setLoc({ status: "error", point: null, message: "Location is not available on this device." });
      return;
    }
    setLoc((l) => ({ ...l, status: "loading" }));
    navigator.geolocation.getCurrentPosition(
      (pos) => setLoc({ status: "idle", point: { lat: pos.coords.latitude, lng: pos.coords.longitude } }),
      () => setLoc({ status: "error", point: null, message: "Could not get your location. Check the permission and try again." }),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  return { saved, setSaved, addStops, home, setHome, stopsAll, stops, legs, days, day, setPickedDay, origin, originLabel, arrivalKey, setArrivalKey, rain, setRain, buffer, totalKm, totalMin, fares, cheapest, loc, locate };
}
