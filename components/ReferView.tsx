"use client";

import { useT } from "@/lib/i18n";
import { ReferCard } from "./Refer";

export function ReferView() {
  const t = useT();
  return (
    <>
      <h1 className="sr-only">{t("Refer & Earn")}</h1>
      <ReferCard />
    </>
  );
}
