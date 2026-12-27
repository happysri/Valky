import { rideAuto, rideBike } from "@/fares";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { Linking, ScrollView, View } from "react-native";
import { cabFare, splitEach } from "@core/areas";
import { time12 } from "@core/format";
import { formatKm, formatMinutes, mapsRouteUrl, metroFare, roadKm, travelMinutes, type Point } from "@core/geo";
import { nearestMetro } from "@core/hubs";
import { RAIN_EXTRA_MIN, clock } from "@core/scheduler";
import { AutoArt, BikeArt, CabArt, MascotArt, TrainArt } from "@/art";
import { useDay } from "@/data";
import { Empty } from "@/parts";
import { useStore } from "@/store";
import { C, R, shadow } from "@/theme";
import { Btn, Card, Chip, Icon, Screen, Txt } from "@/ui";

type Tab = "fares" | "rain" | "split";

export default function RouteScreen() {
  const router = useRouter();
  const { state, set } = useStore();
  const day = useDay();
  const [tab, setTab] = useState<Tab>("fares");
  const [people, setPeople] = useState(2);
  const stops = day.plan?.drives ?? [];
  const origin = day.origin;

  if (!stops.length) {
    return (
      <Screen title="Route & Fares" subtitle="Cheapest way to your drives">
        <Empty icon="route" title="No stops yet" body="Add a walk-in to My Day and Valky orders your stops and compares the fares." />
        <Btn kind="accent" label="Show walk-ins" trailing="arrow" onPress={() => router.push("/walkins")} />
      </Screen>
    );
  }

  // One-way legs: start point (when known) to each stop in order.
  const points: Point[] = [...(origin ? [origin] : []), ...stops];
  const legs = points.slice(1).map((p, i) => roadKm(points[i], p));
  const km = legs.reduce((a, b) => a + b, 0);
  const hops = Math.max(legs.length, 1);
  const extra = state.rain ? RAIN_EXTRA_MIN * hops : 0;
  const mins = (speedUp: number) => legs.reduce((a, k) => a + Math.max(5, Math.round((travelMinutes(k) * speedUp) / 5) * 5), 0) + extra;
  const last = stops[stops.length - 1];
  const station = nearestMetro(last);
  const walkMin = Math.max(2, Math.round((station.km * 1000) / 80));
  const options = [
    { key: "metro", name: "Metro", detail: `${state.home || "Start"} → ${station.hub.name} • ${formatMinutes(mins(1))} + ${walkMin} min walk`, fare: legs.reduce((a, k) => a + metroFare(k), 0), time: mins(1) + walkMin, art: <TrainArt /> },
    { key: "bike", name: "Bike Taxi", detail: `Direct to gate • ${formatMinutes(mins(0.700))}${state.rain ? " • not advised in rain" : ""}`, fare: legs.reduce((a, k) => a + rideBike(k), 0), time: mins(0.700), art: <BikeArt /> },
    { key: "auto", name: "Auto", detail: `Shared or private • ${formatMinutes(mins(0.850))}`, fare: legs.reduce((a, k) => a + rideAuto(k), 0), time: mins(0.850), art: <AutoArt /> },
  ];
  // In the rain the Metro goes first; otherwise the lowest fare does.
  const best = state.rain ? "metro" : [...options].sort((a, b) => a.fare - b.fare)[0].key;
  const park = stops.find((s) => s.itPark);
  const autoTotal = legs.reduce((a, k) => a + rideAuto(k), 0);
  const cabTotal = legs.reduce((a, k) => a + cabFare(k), 0);
  const hasFares = legs.length > 0;

  return (
    <Screen
      title="Route & Fares"
      subtitle={`${stops.length} ${stops.length === 1 ? "Stop" : "Stops"} • ${state.home ? `${state.home} to ${last.area}` : last.area}`}
      footer={<Btn kind="accent" label="Open Full Route in Maps" trailing="arrow" onPress={() => void Linking.openURL(mapsRouteUrl(stops, origin))} />}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label="Sequence & Fares" active={tab === "fares"} onPress={() => setTab("fares")} />
        <Chip label="Rain Mode" icon="rain" active={tab === "rain"} onPress={() => setTab("rain")} />
        <Chip label="Roommate Split" icon="people" active={tab === "split"} onPress={() => setTab("split")} />
      </ScrollView>

      {!origin ? (
        <Card tone="amber">
          <Txt size={14} weight="semibold" color={C.amberInk}>
            {hasFares ? "These fares only cover the hops between your drives. Set your PG / hostel area to add the trip from home and get a leave-by time." : "Choose where you start from to see fares."}
          </Txt>
          <Btn small kind="accent" label="Set my area in Profile" onPress={() => router.push("/profile")} style={{ marginTop: 10 }} />
        </Card>
      ) : null}

      {tab === "rain" ? (
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Icon name="rain" color={C.royal} />
            <Txt size={16} weight="bold" style={{ flex: 1 }}>
              Rain Mode is {state.rain ? "on" : "off"}
            </Txt>
          </View>
          <Txt size={14} color={C.body}>
            Adds +{RAIN_EXTRA_MIN} min per hop and puts Metro ahead of bike taxis.
          </Txt>
          <Btn kind={state.rain ? "ghost" : "accent"} label={state.rain ? "Turn Rain Mode off" : "Turn Rain Mode on"} onPress={() => set({ rain: !state.rain })} />
        </Card>
      ) : null}

      {tab === "split" && hasFares ? (
        <Card style={{ gap: 12 }}>
          <Txt size={16} weight="bold">
            Roommate Split
          </Txt>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[2, 3, 4].map((n) => (
              <Chip key={n} label={`${n} people`} active={people === n} onPress={() => setPeople(n)} />
            ))}
          </View>
          <Fare art={<AutoArt size={44} />} name="Auto" detail={`₹${autoTotal} total • up to 3 riders`} fare={`₹${splitEach(autoTotal, Math.min(people, 3))} each`} />
          <Fare art={<CabArt size={44} />} name="Cab" detail={`₹${cabTotal} total • up to 4 riders`} fare={`₹${splitEach(cabTotal, people)} each`} />
          <Txt size={12.500} color={C.mute}>
            For ≈ {formatKm(km)} of road. Estimates without surge; agree the fare before you start.
          </Txt>
        </Card>
      ) : null}

      {tab !== "split" && hasFares
        ? options.map((o) => {
            const top = o.key === best;
            return (
              <View key={o.key} style={{ marginTop: top ? 10 : 0 }}>
                <View style={{ backgroundColor: top ? C.verifiedSoft : C.white, borderRadius: R.lg, borderWidth: top ? 2 : 1, borderColor: top ? C.verified : C.line, padding: 14, ...shadow }}>
                  <Fare art={o.art} name={o.name} detail={o.detail} fare={`₹${o.fare}`} green={top} />
                </View>
                {top ? (
                  <View style={{ position: "absolute", top: -11, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.verified, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 3 }}>
                    <Icon name="check" size={13} color="#fff" stroke={3} />
                    <Txt size={12.500} weight="bold" color="#fff">
                      {state.rain ? "Best in rain" : "Cheapest"} • {formatMinutes(o.time)}
                    </Txt>
                  </View>
                ) : null}
              </View>
            );
          })
        : null}

      {tab === "fares" ? (
        <Card style={{ gap: 10 }}>
          <Txt size={15} weight="bold">
            Stop order
          </Txt>
          {stops.map((s, i) => (
            <View key={s.id} style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.royal, alignItems: "center", justifyContent: "center" }}>
                <Txt size={13} weight="bold" color="#fff">
                  {i + 1}
                </Txt>
              </View>
              <View style={{ flex: 1 }}>
                <Txt size={14.500} weight="semibold">
                  {s.company}
                </Txt>
                <Txt size={13} color={C.body}>
                  {time12(s.start)} • {s.landmark}
                  {hasFares && legs[origin ? i : i - 1] !== undefined ? ` • ≈ ${formatKm(legs[origin ? i : i - 1])}` : ""}
                </Txt>
              </View>
            </View>
          ))}
          {day.plan?.leaveMin != null ? (
            <Txt size={13.500} weight="semibold" color={C.royalDark}>
              Leave by {clock(day.plan.leaveMin)}
            </Txt>
          ) : null}
        </Card>
      ) : null}

      {park && tab === "fares" ? (
        <Card tone="amber" style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <MascotArt />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt size={16} weight="bold" color={C.amberInk}>
              Save ₹40 on Surge!
            </Txt>
            <Txt size={13.500} color={C.body}>
              {park.company} is inside an IT park. Walk about {formatKm(Math.min(station.km, 0.400))} from {station.hub.name} to the main gate instead of booking from the gate.
            </Txt>
            <View style={{ alignSelf: "flex-start", backgroundColor: "#fde9a8", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
              <Txt size={12} weight="medium" color={C.amberInk}>
                Avoid high auto fares outside the station
              </Txt>
            </View>
          </View>
        </Card>
      ) : null}

      <Txt size={12.500} color={C.mute}>
        Fares are estimates from straight-line distance × 1.35. Actual fares vary with route, traffic and surge.
      </Txt>
    </Screen>
  );
}

function Fare({ art, name, detail, fare, green }: { art: ReactNode; name: string; detail: string; fare: string; green?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      {art}
      <View style={{ flex: 1 }}>
        <Txt size={16} weight="bold">
          {name}
        </Txt>
        <Txt size={13} color={C.body}>
          {detail}
        </Txt>
      </View>
      <Txt size={18} weight="heavy" color={green ? C.verifiedInk : C.ink}>
        {fare}
      </Txt>
    </View>
  );
}
