"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { KEYS, useHydrated, useStored } from "@/lib/hooks";
import { NO_NOTICES, type Notice } from "@/lib/reminders";
import { Icon } from "./icons";
import { btnAccent, btnGhost, btnPrimary } from "./ui";

export type NotifyPermission = "granted" | "denied" | "default" | "unsupported";
export const notifyPermission = (): NotifyPermission => (typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported");

const PERMISSION_EVENT = "valky:notify-permission";

/** Asks once, and only from a tap. Reminders show inside the app whatever the answer. */
export async function askNotifyPermission(): Promise<NotifyPermission> {
  if (notifyPermission() !== "default") return notifyPermission();
  try {
    await Notification.requestPermission();
  } catch {
    // Older browsers: reminders still show inside the app.
  }
  window.dispatchEvent(new Event(PERMISSION_EVENT));
  return notifyPermission();
}

/** Shows a system notification when the user has allowed them. Never throws. */
export async function systemNotify(n: Pick<Notice, "title" | "body" | "key" | "links">) {
  if (notifyPermission() !== "granted") return false;
  const url = n.links[0]?.href ?? "/";
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) {
      await reg.showNotification(n.title, { body: n.body, tag: n.key, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", data: { url } });
      return true;
    }
    const note = new Notification(n.title, { body: n.body, tag: n.key });
    note.onclick = () => {
      window.focus();
      window.location.assign(url);
    };
    return true;
  } catch {
    return false;
  }
}

export function useNotifyPermission() {
  const [perm, setPerm] = useState<NotifyPermission>("default");
  useEffect(() => {
    const sync = () => setPerm(notifyPermission());
    sync();
    window.addEventListener(PERMISSION_EVENT, sync);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener(PERMISSION_EVENT, sync);
      window.removeEventListener("focus", sync);
    };
  }, []);
  return perm;
}

/**
 * What the bell counts: the reminders and gate alerts delivered to this phone for your own
 * drives. General listing updates are on the Notifications page but never raise the badge,
 * so the number is always something that happened to you.
 */
export function useUnreadCount() {
  const hydrated = useHydrated();
  const [notices] = useStored<Notice[]>(KEYS.notices, NO_NOTICES);
  if (!hydrated) return 0;
  return notices.filter((n) => !n.read).length;
}

/** The bell in the header: opens Notifications and carries the unread count. */
export function Bell() {
  const unread = useUnreadCount();
  return (
    <Link
      href="/updates"
      data-testid="bell"
      aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      className="relative flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-white text-slate-700"
    >
      <Icon name="bell" />
      {unread > 0 && (
        <span data-testid="bell-count" className="num absolute -right-1 -top-1 min-w-[18px] rounded-full bg-action px-1 text-center text-[10px] font-bold leading-[18px] text-ink ring-2 ring-white">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}

/** Notifications page: whether phone notifications are on, and a way to switch them on or test them. */
export function NotifySettings() {
  const perm = useNotifyPermission();
  const [tested, setTested] = useState<string | null>(null);

  const test = async () => {
    const ok = await systemNotify({ key: "valky-test", title: "Valky notifications are on", body: "You will get your leave-by time, drive reminders and gate alerts here.", links: [{ label: "Open", href: "/updates" }] });
    setTested(ok ? "Sent. Check your notification shade." : "It did not come through. Your reminders will still appear inside Valky.");
  };

  const state = {
    granted: { title: "Phone notifications are on", body: "Leave-by time, night-before and morning reminders, and gate alerts for the drives in My Day." },
    default: { title: "Turn on phone notifications", body: "Get your leave-by time and drive reminders even when Valky is in the background." },
    // Switched off on the phone, or not available on it: the calendar is the dependable route, so lead with that.
    denied: { title: "Your reminders are in Valky", body: "They appear here and at the top of the app. Add your drives to your phone calendar to be alerted on time." },
    unsupported: { title: "Your reminders are in Valky", body: "They appear here and at the top of the app. Add your drives to your phone calendar to be alerted on time." },
  }[perm];

  return (
    <section data-testid="notify-settings" data-permission={perm} aria-label="Phone notifications" className="card mb-4 rounded-2xl p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tint text-royal">
          <Icon name="bell" className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold leading-snug">{state.title}</h2>
          <p className="mt-0.5 text-[13px] leading-snug text-slate-600">{state.body}</p>
          {perm === "default" && (
            <button type="button" onClick={() => void askNotifyPermission()} className={`${btnPrimary} mt-2.5`}>
              Turn on notifications
            </button>
          )}
          {perm === "granted" && (
            <button type="button" onClick={() => void test()} className={`${btnGhost} mt-2.5`}>
              Send a test notification
            </button>
          )}
          {tested && (
            <p role="status" className="mt-2 text-xs font-medium">
              {tested}
            </p>
          )}
          <Link href="/plan" data-testid="ics-link" className={`${perm === "default" || perm === "granted" ? "mt-2 inline-flex min-h-10 items-center gap-1.5 text-[13px] font-semibold text-royal" : `${btnAccent} mt-3`}`}>
            <Icon name="clock" className="size-4" />
            Add to Phone Calendar (.ics) for offline alerts
          </Link>
        </div>
      </div>
    </section>
  );
}
