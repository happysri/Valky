import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { areaPoint } from "@core/areas";
import { formatKm, mapsPlaceUrl, straightKm } from "@core/geo";
import { FOOD_MAX_PRICE, PRINT_MAX_RATE, cityPlaces } from "@core/places";
import { useDay } from "@/data";
import { useStore } from "@/store";
import { C } from "@/theme";
import { Card, Chip, Icon, Screen, Txt } from "@/ui";

export default function Nearby() {
  const { state } = useStore();
  const day = useDay();
  const [kind, setKind] = useState<"print" | "food">("print");
  const drive = day.drives[0];
  const from = drive ?? (state.home ? areaPoint(state.home) : null);
  const list = cityPlaces()
    .filter((p) => p.kind === kind && (kind === "print" ? p.price <= PRINT_MAX_RATE : p.price <= FOOD_MAX_PRICE))
    .map((p) => ({ p, km: from ? straightKm(from, p) : null }))
    .sort((a, b) => (a.km ?? 0) - (b.km ?? 0))
    .slice(0, 8);

  return (
    <Screen title="Print & Food" subtitle={`Print at ₹${PRINT_MAX_RATE}/page or less, meals under ₹${FOOD_MAX_PRICE}`}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Chip label="Print shops" active={kind === "print"} onPress={() => setKind("print")} />
        <Chip label="Budget food" active={kind === "food"} onPress={() => setKind("food")} />
      </View>
      <Txt size={13} color={C.body}>
        {from ? `Distance from ${drive ? drive.company : state.home}.` : "Set your area in Profile to sort by distance."} Sample places for this demo: check opening hours before you rely on them.
      </Txt>
      {list.map(({ p, km }) => (
        <Card key={p.id} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt size={15.500} weight="bold">
              {p.name}
            </Txt>
            <Txt size={13.500} color={C.body}>
              {p.detail}
            </Txt>
            <Txt size={13} color={C.mute}>
              {p.area} · {p.hours}
              {km !== null ? ` · ${formatKm(km)}` : ""}
            </Txt>
          </View>
          <Pressable accessibilityRole="link" accessibilityLabel={`Navigate to ${p.name}`} hitSlop={8} onPress={() => void Linking.openURL(mapsPlaceUrl(p))} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.tint, alignItems: "center", justifyContent: "center" }}>
            <Icon name="navigate" size={19} color={C.royal} />
          </Pressable>
        </Card>
      ))}
    </Screen>
  );
}
