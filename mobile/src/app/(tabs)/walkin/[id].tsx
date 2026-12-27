import { useLocalSearchParams, useRouter } from "expo-router";
import { Linking, View } from "react-native";
import { areaPoint } from "@core/areas";
import { relativeDay, timeWindow } from "@core/format";
import { formatKm, mapsPlaceUrl, metroFare, roadKm } from "@core/geo";
import { nearestMetro } from "@core/hubs";
import { makeGatePass } from "@core/survival";
import { rideAuto, rideBike } from "@/fares";
import { useWalkins } from "@/data";
import { Empty, Monogram, VerifiedStamp, useToggleSaved } from "@/parts";
import { useStore } from "@/store";
import { C } from "@/theme";
import { Btn, Card, Icon, Pill, Screen, Txt } from "@/ui";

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
          <Pill label="Fee Free" />
          {w.cab ? <Pill tone="blue" label="2-Way Cab" /> : null}
          {w.noBond ? <Pill tone="grey" label="No Bond" /> : null}
        </View>
      </Card>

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
                <Txt size={12.500} color={C.body}>
                  {name}
                </Txt>
                <Txt size={17} weight="heavy" color={i === 0 ? C.verifiedInk : C.ink}>
                  ₹{fare}
                </Txt>
              </View>
            ))}
          </View>
          <Txt size={12} color={C.mute}>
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
        <Btn small kind="accent" icon="ticket" label="Gate Pass" onPress={pass} style={{ flex: 1 }} />
        <Btn small kind="ghost" icon="navigate" label="Open in Maps" onPress={() => void Linking.openURL(mapsPlaceUrl(w))} style={{ flex: 1 }} />
      </View>
    </Screen>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Txt size={12.500} weight="semibold" color={C.mute}>
        {label}
      </Txt>
      <Txt size={14.500}>{value}</Txt>
    </View>
  );
}
