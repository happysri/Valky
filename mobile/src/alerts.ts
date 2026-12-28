import { useEffect } from "react";
import { Platform } from "react-native";
import { clock } from "@core/scheduler";
import { useDay } from "./data";
import { useStore } from "./store";

/** Minutes of warning before the leave-by time. */
export const LEAVE_WARNING_MIN = 15;
const ID = "valky-leave";
const CHANNEL = "leave";

/** When the alert should ring for a plan `dayOffset` days from `now`, or null when that moment has passed. */
export function alertTime(now: Date, dayOffset: number, leaveMin: number): Date | null {
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, 0, leaveMin - LEAVE_WARNING_MIN, 0, 0);
  return at.getTime() > now.getTime() + 30_000 ? at : null;
}

/**
 * One local notification, 15 minutes before the leave-by time of the saved plan. It is
 * re-made whenever My Day, the area, Rain Mode or the switch in Profile changes, and it
 * is set on the phone itself: nothing is sent to a server. Notification permission is
 * asked for only once there is a saved drive to alert about.
 */
export function useLeaveAlert() {
  const { state, ready } = useStore();
  const day = useDay();
  const plan = day.mode === "saved" ? day.plan : null;
  const leaveMin = plan?.leaveMin ?? null;
  const dayOffset = plan?.day ?? 0;
  const first = plan?.drives[0];
  const company = first?.company ?? "";
  const fare = plan?.travel ?? null;
  const on = state.alerts;
  const home = state.home;

  useEffect(() => {
    // Phones only: the web build has no scheduled notifications.
    if (!ready || Platform.OS === "web") return;
    let stale = false;
    void (async () => {
      const N = await import("expo-notifications");
      await N.cancelScheduledNotificationAsync(ID).catch(() => {});
      const at = on && leaveMin !== null ? alertTime(new Date(), dayOffset, leaveMin) : null;
      if (!at || stale) return;
      N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
      // Android shows its permission prompt only after a channel exists.
      if (Platform.OS === "android") await N.setNotificationChannelAsync(CHANNEL, { name: "Time to leave", importance: N.AndroidImportance.HIGH });
      let perm = await N.getPermissionsAsync();
      if (!perm.granted && perm.canAskAgain) perm = await N.requestPermissionsAsync();
      if (!perm.granted || stale) return;
      await N.scheduleNotificationAsync({
        identifier: ID,
        content: {
          title: `Leave in ${LEAVE_WARNING_MIN} minutes for ${company}`,
          body: `Leave ${home || "your area"} by ${clock(leaveMin!)}${fare !== null ? ` • travel ≈ ₹${fare} there and back` : ""}. Times are estimates, so allow for traffic.`,
        },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
      });
    })().catch(() => {});
    return () => {
      stale = true;
    };
  }, [ready, on, leaveMin, dayOffset, company, fare, home]);
}
