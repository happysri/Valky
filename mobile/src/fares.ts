import { autoFare, bikeFare } from "@core/geo";

/** A booked ride is never free: short hops still cost the minimum fare. */
export const BIKE_MIN = 20;
export const AUTO_MIN = 30;
export const rideBike = (km: number) => Math.max(BIKE_MIN, bikeFare(km));
export const rideAuto = (km: number) => Math.max(AUTO_MIN, autoFare(km));
