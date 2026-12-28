import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Linking, View } from "react-native";
import { areaPoint } from "@core/areas";
import { relativeDay, timeWindow } from "@core/format";
import { formatKm, mapsPlaceUrl, metroFare, roadKm } from "@core/geo";
import { nearestMetro } from "@core/hubs";
import { HELD_NOTE, REPORT_REASONS, type ReportReason } from "@core/reports";
import { makeGatePass } from "@core/survival";
import { api, hasServer } from "@/api";
import { rideAuto, rideBike } from "@/fares";
import { useWalkins } from "@/data";
import { Empty, Monogram, VerifiedStamp, useToggleSaved } from "@/parts";
import { useStore } from "@/store";
import { C } from "@/theme";
import { Btn, Card, Chip, Icon, Pill, Screen, Txt } from "@/ui";

export default function WalkinDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, set } = useStore();
  const toggle = useToggleSaved();
  const w = useWalkins().find((x) => x.id === id);
  if (!w) {
    return (
      <Screen title="Walk-in" subtitle="Drive details">
        <Empty icon="search" title="This drive is no longer listed" body="It may have ended. Check the other walk-ins." />
      </Screen>
    );
  }
  const saved = state.saved.includes(w.id);
  const pasted = state.external.find((x) => x.id === w.id);
  const origin = state.home ? areaPoint(state.home) : null;
  const km = origin ? roadKm(origin, w) : null;
  const metro = nearestMetro(w);
  const pass = () => {
    const p = makeGatePass(w, new Date());
    set({ passes: [p, ...state.passes.filter((x) => x.id !== p.id)].slice(0, 6), saved: saved ? state.saved : [...state.saved, w.id] });
    router.push({ pathname: "/gatepass", params: { id: p.id } });
  };

  return (
    <Screen title={w.company} subtitle={`${relativeDay(w.dayOffset)} · ${timeWindow(w)}`} footer={<Btn kind={saved ? "ghost" : "primary"} icon={saved ? "check" : "plus"} label={saved ? "In My Day · tap to remove" : "Add to My Day"} onPress={() => toggle(w.id)} />}>
      {w.underReview ? (
        <Card tone="amber" style={{ flexDirection: "row", gap: 10 }}>
          <Icon name="warn" color={C.amberInk} />
          <Txt size={13.500} color={C.body} style={{ flex: 1 }}>
            {HELD_NOTE}
          </Txt>
        </Card>
      ) : null}
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Monogram name={w.company} size={50} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt size={18} weight="heavy">
              {w.role}
            </Txt>
            <Txt size={14} color={C.body}>
              {w.venue}
            </Txt>
            <Txt size={13.500} color={C.mute}>
              {w.landmark} · ≈ {formatKm(metro.km)} to {metro.hub.name}
            </Txt>
          </View>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          <VerifiedStamp w={w} />
          <Pill label={w.verified ? "Fee Free" : "No fee wording found"} tone={w.verified ? "green" : "amber"} />
          {w.cab ? <Pill tone="blue" label="2-Way Cab" /> : null}
          {w.noBond ? <Pill tone="grey" label="No Bond" /> : null}
        </View>
      </Card>

      {pasted ? (
        <Card tone="amber" style={{ flexDirection: "row", gap: 10 }}>
          <Icon name="warn" color={C.amberInk} />
          <Txt size={13.5} color={C.body} style={{ flex: 1 }}>
            {`Source: a post you pasted on ${new Date(pasted.addedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}. Valky has not checked it. Confirm with the company before you travel.`}
          </Txt>
        </Card>
      ) : null}

      {km !== null ? (
        <Card style={{ gap: 8 }}>
          <Txt size={15} weight="bold">
            From {state.home} · ≈ {formatKm(km)}
          </Txt>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[
              ["Metro", metroFare(km)],
              ["Bike Taxi", rideBike(km)],
              ["Auto", rideAuto(km)],
            ].map(([name, fare], i) => (
              <View key={name} style={{ flex: 1, alignItems: "center", padding: 10, borderRadius: 12, backgroundColor: i === 0 ? C.verifiedSoft : C.mist }}>
                <Txt size={13} color={C.body}>
                  {name}
                </Txt>
                <Txt size={17} weight="heavy" color={i === 0 ? C.verifiedInk : C.ink}>
                  ₹{fare}
                </Txt>
              </View>
            ))}
          </View>
          <Txt size={13} color={C.mute}>
            One-way estimates. Actual fares vary.
          </Txt>
        </Card>
      ) : null}

      <Card style={{ gap: 10 }}>
        <Info label="Eligibility" value={w.eligibility} />
        <Info label="Expected CTC" value={w.salary} />
        {w.rounds.length ? <Info label="Rounds" value={w.rounds.join(" • ")} /> : null}
        {w.skills.length ? <Info label="This role asks for" value={w.skills.join(", ")} /> : null}
        <Info label="Carry" value={w.documents.join(", ")} />
      </Card>

      <Card tone="amber" style={{ flexDirection: "row", gap: 10 }}>
        <Icon name="shield" color={C.amberInk} />
        <Txt size={13.500} color={C.body} style={{ flex: 1 }}>
          Never hand over original certificates or pay a processing fee, even after selection. If anyone asks for money at the venue, leave.
        </Txt>
      </Card>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <Btn small kind="accent" icon="ticket" label="Drive Card" onPress={pass} style={{ flex: 1 }} />
        <Btn small kind="ghost" icon="navigate" label="Open in Maps" onPress={() => void Linking.openURL(mapsPlaceUrl(w))} style={{ flex: 1 }} />
      </View>

      <Report id={w.id} />
    </Screen>
  );
}

/** Report a problem with this listing: one fixed reason, no free text. */
function Report({ id }: { id: string }) {
  const { state, set } = useStore();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sent = REPORT_REASONS.find((r) => r.key === state.reported[id]);

  const send = async () => {
    if (!reason) return;
    setBusy(true);
    setError(null);
    const r = await api<{ ok: boolean }>("/api/report", { method: "POST", body: { drive: id, reason } });
    setBusy(false);
    if (!r.ok) return setError(r.status === 401 ? "Sign in from Profile to send a report." : r.message);
    set({ reported: { ...state.reported, [id]: reason } });
    setOpen(false);
  };

  if (sent && !open) {
    return (
      <Card style={{ gap: 4 }}>
        <Txt size={14} weight="bold">
          You reported this drive
        </Txt>
        <Txt size={13} color={C.body}>
          Reason: {sent.label}. Valky reviews a listing once three students report it. Your name is not shown to anyone.
        </Txt>
        <Btn small kind="ghost" label="Change reason" onPress={() => { setReason(sent.key); setOpen(true); }} />
      </Card>
    );
  }
  if (!open) return <Btn small kind="ghost" icon="warn" label="Report this drive" onPress={() => setOpen(true)} />;
  return (
    <Card style={{ gap: 10 }}>
      <Txt size={15} weight="bold">
        What is wrong with this drive?
      </Txt>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {REPORT_REASONS.map((r) => (
          <Chip key={r.key} label={r.label} active={reason === r.key} onPress={() => setReason(r.key)} />
        ))}
      </View>
      <Txt size={13} color={C.mute}>
        {state.user || !hasServer ? "Valky reviews a listing once three students report it. Your name is not shown to anyone." : "You need to be signed in to report, so one person counts once."}
      </Txt>
      {error ? (
        <Txt size={13} weight="semibold" color={C.red}>
          {error}
        </Txt>
      ) : null}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Btn small kind="ghost" label="Cancel" onPress={() => { setOpen(false); setError(null); }} style={{ flex: 1 }} />
        <Btn small kind="danger" label={busy ? "Sending…" : "Send report"} disabled={!reason || busy} onPress={() => void send()} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Txt size={13} weight="semibold" color={C.mute}>
        {label}
      </Txt>
      <Txt size={14.500}>{value}</Txt>
    </View>
  );
}
