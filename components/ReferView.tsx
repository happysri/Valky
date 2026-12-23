"use client";

import { useT } from "@/lib/i18n";
import { ReferCard } from "./Refer";
import { PageHeader } from "./ui";

export function ReferView() {
  const t = useT();
  return (
    <>
      <PageHeader title={t("Refer & Earn")} subtitle="Your link, a WhatsApp invite and a PG notice-board poster." />
      <ReferCard />
    </>
  );
}
