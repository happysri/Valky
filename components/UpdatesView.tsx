"use client";

import { useState } from "react";
import { UPDATES } from "@/lib/data";
import { ago } from "@/lib/format";
import { EMPTY_IDS, KEYS, toggle, useStored } from "@/lib/hooks";
import type { UpdateKind } from "@/lib/types";
import Link from "next/link";
import { Icon, type IconName } from "./icons";
import { useNotices } from "./MultiDay";
import { NotifySettings } from "./Notify";
import { Chip, ChipRow, EmptyState, PageHeader } from "./ui";

const KINDS: Record<UpdateKind, { label: string; icon: IconName; tone: string }> = {
  new: { label: "New", icon: "briefcase", tone: "bg-tint text-royal" },
  change: { label: "Changes", icon: "clock", tone: "bg-tint text-royal" },
  safety: { label: "Safety", icon: "shield", tone: "bg-amber-50 text-amber-700" },
  tip: { label: "Tips", icon: "sparkle", tone: "bg-emerald-50 text-emerald-700" },
};

export function UpdatesView() {
  const [read, setRead] = useStored<string[]>(KEYS.read, EMPTY_IDS);
  const [saved, setSaved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [filter, setFilter] = useState<UpdateKind | "all">("all");

  const list = UPDATES.filter((u) => filter === "all" || u.kind === filter);
  const reminders = useNotices();
  const unread = UPDATES.filter((u) => !read.includes(u.id)).length + reminders.unread;
  const markRead = (id: string) => setRead((r) => (r.includes(id) ? r : [...r, id]));

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle={unread ? `${unread} unread` : "You are all caught up."}
        action={
          unread > 0 && (
            <button
              type="button"
              onClick={() => {
                setRead(UPDATES.map((u) => u.id));
                reminders.markRead();
              }}
              className="min-h-11 shrink-0 text-sm font-semibold text-royal"
            >
              Mark all read
            </button>
          )
        }
      />

      <NotifySettings />

      <div className="mb-4">
        <ChipRow label="Filter updates">
          <Chip active={filter === "all"} onClick={() => setFilter("all")}>
            All
          </Chip>
          {(Object.keys(KINDS) as UpdateKind[]).map((k) => (
            <Chip key={k} active={filter === k} onClick={() => setFilter(k)}>
              {KINDS[k].label}
            </Chip>
          ))}
        </ChipRow>
      </div>

      {filter === "all" && reminders.notices.length > 0 && (
        <ul aria-label="Your reminders" className="mb-3 grid max-w-2xl gap-3">
          {reminders.notices.map((n) => (
            <li key={n.key} className="card rounded-xl p-4" onClick={() => reminders.markRead(n.key)}>
              <div className="flex items-start gap-3">
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${n.kind === "filled" ? "bg-amber-50 text-amber-700" : "bg-tint text-royal"}`}>
                  <Icon name={n.kind === "filled" ? "alert" : n.kind === "leave" ? "navigate" : "bell"} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className={`leading-snug ${n.read ? "font-medium text-slate-600" : "font-semibold"}`}>{n.title}</h2>
                    {!n.read && (
                      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-royal">
                        <span className="sr-only">Unread</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.body}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="text-xs text-slate-600">
                      {n.kind === "filled" ? "Alert" : n.kind === "leave" ? "Time to leave" : "Reminder"} · {new Date(n.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                    </span>
                    {n.links.map((l) => (
                      <Link key={l.href} href={l.href} className="inline-flex min-h-9 items-center text-sm font-semibold text-royal">
                        {l.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {list.length === 0 ? (
        <EmptyState title="Nothing here yet" body="Updates of this type will appear here." />
      ) : (
        <ul className="grid max-w-2xl gap-3">
          {list.map((u) => {
            const kind = KINDS[u.kind];
            const isRead = read.includes(u.id);
            const inRoute = u.walkinId ? saved.includes(u.walkinId) : false;
            return (
              <li key={u.id} className="card rounded-xl p-4" onClick={() => markRead(u.id)}>
                <div className="flex items-start gap-3">
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${kind.tone}`}>
                    <Icon name={kind.icon} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className={`leading-snug ${isRead ? "font-medium text-slate-600" : "font-semibold"}`}>{u.title}</h2>
                      {!isRead && (
                        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-royal">
                          <span className="sr-only">Unread</span>
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{u.body}</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-600">{ago(u.hoursAgo)}</span>
                      {u.walkinId && u.kind !== "safety" && (
                        <button
                          type="button"
                          aria-pressed={inRoute}
                          onClick={() => setSaved((s) => toggle(s, u.walkinId!))}
                          className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-royal"
                        >
                          <Icon name={inRoute ? "check" : "plus"} className="size-4" />
                          {inRoute ? "In Day Plan" : "Add to Day Plan"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
