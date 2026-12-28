import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { dayCost } from "@core/areas";
import { verifyLabel } from "@core/verify";
import { relativeDay, time12, timeWindow } from "@core/format";
import { formatKm } from "@core/geo";
import { megaLabel } from "@core/multiday";
import type { Walkin } from "@core/types";
import { useStore } from "./store";
import { C, R } from "./theme";
import { Btn, Card, Icon, Pill, Txt } from "./ui";

/** Two-letter monogram for a company. Never a third-party logo. */
export function Monogram({ name, size = 44 }: { name: string; size?: number }) {
  const letters = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
  return (
    <View style={{ width: size, height: size, borderRadius: R.md, backgroundColor: C.tint, alignItems: "center", justifyContent: "center" }}>
      <Txt size={size * 0.36} weight="heavy" color={C.royal}>
        {letters}
      </Txt>
    </View>
  );
}

/** "Verified Today • 11:02 AM" and "Gate Cutoff: 4:00 PM" for drives the founder approved. */
export function VerifiedStamp({ w }: { w: Walkin }) {
  // Built-in listings carry no verification record: they are samples, and say so.
  if (!w.verifiedAt) return w.verified ? <Pill label="Sample listing" tone="blue" /> : <Pill label="Not verified by Valky" tone="grey" />;
  const at = new Date(w.verifiedAt);
  const today = at.toDateString() === new Date().toDateString();
  const time = at.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toUpperCase();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      <Pill icon="check" label={`${today ? "Verified Today" : `Verified ${at.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`} • ${time}`} />
      {verifyLabel(w.verifyMethod) ? <Pill tone="grey" label={`Checked by: ${verifyLabel(w.verifyMethod)}`} /> : null}
      {w.gateCutoff ? <Pill tone="amber" label={`Gate Cutoff: ${time12(w.gateCutoff)}`} /> : null}
    </View>
  );
}

export function useToggleSaved() {
  const { state, set } = useStore();
  return (id: string) => set({ saved: state.saved.includes(id) ? state.saved.filter((s) => s !== id) : [...state.saved, id] });
}

export function WalkinCard({ w, origin }: { w: Walkin; origin: { lat: number; lng: number } | null }) {
  const router = useRouter();
  const { state } = useStore();
  const toggle = useToggleSaved();
  const saved = state.saved.includes(w.id);
  const cost = origin ? dayCost(origin, w) : null;
  const mega = megaLabel(w);
  return (
    <Card style={{ gap: 10 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${w.company}, ${w.role}`} onPress={() => router.push({ pathname: "/walkin/[id]", params: { id: w.id } })} style={{ flexDirection: "row", gap: 12 }}>
        <Monogram name={w.company} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt size={16} weight="bold">
            {w.company}
          </Txt>
          <Txt size={14} color={C.body}>
            {w.role}
          </Txt>
          <Txt size={13} color={C.mute}>
            {relativeDay(w.dayOffset)} · {timeWindow(w)} · {w.area}
          </Txt>
        </View>
      </Pressable>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <VerifiedStamp w={w} />
        <Pill tone={w.verified ? "green" : "amber"} label={w.verified ? "Fee Free" : "No fee wording found"} />
        {mega ? <Pill tone="blue" label={mega} /> : null}
        {w.noBond ? <Pill tone="grey" label="No Bond" /> : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          {cost ? (
            <Txt size={13} color={C.body}>
              ≈ {formatKm(cost.km)} · travel there and back ≈ ₹{cost.travel}
            </Txt>
          ) : (
            <Txt size={13} color={C.mute}>
              Set your area in Profile to see fares
            </Txt>
          )}
        </View>
        <Btn small kind={saved ? "ghost" : "accent"} icon={saved ? "check" : "plus"} label={saved ? "In My Day" : "My Day"} onPress={() => toggle(w.id)} />
      </View>
    </Card>
  );
}

export function Empty({ title, body, icon = "calendar" }: { title: string; body: string; icon?: Parameters<typeof Icon>[0]["name"] }) {
  return (
    <Card style={{ alignItems: "center", gap: 6, paddingVertical: 26 }}>
      <Icon name={icon} size={30} color={C.mute} />
      <Txt size={16} weight="bold">
        {title}
      </Txt>
      <Txt size={14} color={C.body} style={{ textAlign: "center" }}>
        {body}
      </Txt>
    </Card>
  );
}
