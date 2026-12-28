import { useMemo, useState } from "react";
import { ScrollView, TextInput, View } from "react-native";
import { areaPoint } from "@core/areas";
import { FEATURED_AREAS } from "@core/city";
import { useWalkins } from "@/data";
import { Empty, WalkinCard } from "@/parts";
import { useStore } from "@/store";
import { C } from "@/theme";
import { Chip, Icon, TabScreen, Txt, styles, useTe } from "@/ui";

export default function Walkins() {
  const te = useTe();
  const { state } = useStore();
  const walkins = useWalkins();
  const [query, setQuery] = useState("");
  const [area, setArea] = useState<string | null>(null);
  const [when, setWhen] = useState<"all" | "today">("all");
  const origin = state.home ? areaPoint(state.home) : null;
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return walkins
      .filter((w) => (when === "today" ? w.dayOffset === 0 : true))
      .filter((w) => !area || w.area === area)
      .filter((w) => !q || `${w.company} ${w.role} ${w.area} ${w.skills.join(" ")}`.toLowerCase().includes(q))
      .sort((a, b) => a.dayOffset - b.dayOffset || a.start.localeCompare(b.start));
  }, [walkins, query, area, when]);

  return (
    <TabScreen
      header={
        <View style={{ paddingHorizontal: 16, paddingVertical: 10, gap: 10 }}>
          <View>
            <Txt size={20} weight="heavy">
              Walk-ins
            </Txt>
            <Txt size={13} color={C.body}>
              Hyderabad · {list.length} {list.length === 1 ? "drive" : "drives"} · zero-fee only
            </Txt>
          </View>
          <View style={[styles.input, { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 0 }]}>
            <Icon name="search" size={18} color={C.mute} />
            <TextInput accessibilityLabel="Search walk-ins" value={query} onChangeText={setQuery} placeholder={te("Search company, role or skill")} placeholderTextColor={C.mute} style={{ flex: 1, fontSize: 15, color: C.ink, minHeight: 46 }} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="All days" active={when === "all"} onPress={() => setWhen("all")} />
            <Chip label="Today" active={when === "today"} onPress={() => setWhen("today")} />
            {FEATURED_AREAS.hyd.map((a) => (
              <Chip key={a} label={a} active={area === a} onPress={() => setArea(area === a ? null : a)} />
            ))}
          </ScrollView>
        </View>
      }
    >
      {list.length ? list.map((w) => <WalkinCard key={w.id} w={w} origin={origin} />) : <Empty icon="search" title="No walk-ins match" body="Try another area, or clear your filters." />}
    </TabScreen>
  );
}
