"use client";

import { useEffect, useState } from "react";
import { Icon } from "./icons";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** Shown only when the browser says the app can be installed. */
export function InstallButton({ compact = false }: { compact?: boolean }) {
  const [event, setEvent] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallPromptEvent);
    };
    const onInstalled = () => setEvent(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!event) return null;

  const install = async () => {
    await event.prompt();
    await event.userChoice;
    setEvent(null);
  };

  return (
    <button
      type="button"
      onClick={install}
      className={
        compact
          ? "inline-flex min-h-9 items-center gap-1.5 rounded-full bg-royal/10 px-3 text-xs font-semibold text-royal active:scale-95"
          : "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-royal/10 px-4 text-sm font-semibold text-royal transition hover:bg-royal/15"
      }
    >
      <Icon name="download" className="size-4" />
      Install{compact ? "" : " Valky"}
    </button>
  );
}
