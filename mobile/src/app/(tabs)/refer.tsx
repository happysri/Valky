import * as Clipboard from "expo-clipboard";
import { LinearGradient } from "expo-linear-gradient";
import * as Print from "expo-print";
import { useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import makeQr from "qrcode-generator";
import { useEffect, useState } from "react";
import { Linking, Share, View } from "react-native";
import { INVITE_TEXT, inviteUrl, isLocalOrigin, type ReferralStats } from "@core/referral";
import { HighFiveArt, PosterArt } from "@/art";
import { LOGO_DATA_URI } from "@/logo64";
import { API_URL, api, hasServer } from "@/api";
import { useStore } from "@/store";
import { C, R } from "@/theme";
import { Btn, Card, DataNote, Screen, SectionTitle, Txt } from "@/ui";

/** The public address friends open. A local test address is of no use to them, so it is left out. */
const SITE = (process.env.EXPO_PUBLIC_SITE_URL ?? API_URL).replace(/\/+$/, "");
const publicSite = SITE && !isLocalOrigin(SITE) ? SITE : null;

export default function Refer() {
  const router = useRouter();
  const { state } = useStore();
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const signedIn = Boolean(state.user);

  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    void api<ReferralStats>("/api/referral").then((r) => alive && r.ok && setStats(r.data));
    return () => {
      alive = false;
    };
  }, [signedIn]);

  const code = stats?.code ?? null;
  const link = publicSite ? inviteUrl(publicSite, code) : null;
  const message = [INVITE_TEXT, code ? `Use my code ${code} when you sign up.` : null, link].filter(Boolean).join("\n");

  const copy = async () => {
    if (!code) return;
    await Clipboard.setStringAsync(code);
    setNote("Copied. Paste it in any chat.");
  };
  const whatsapp = async () => {
    const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
    // Opens the chat picker; if no chat app takes the link, the phone's own share sheet is used.
    await Linking.openURL(url).catch(() => Share.share({ message }));
  };
  const poster = async () => {
    setNote(null);
    try {
      const qr = makeQr(0, "M");
      qr.addData(link ?? code ?? "Valky");
      qr.make();
      const html = `<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>@page{size:A4;margin:0}body{margin:0;font-family:Helvetica,Arial,sans-serif;color:#0f172a;text-align:center}.top{padding:26px 40px 10px;border-bottom:4px solid #3b5bdb}.top img{width:230px;height:230px}.mid{padding:30px 60px}.mid h2{font-size:32px;margin:0 0 10px}.mid p{font-size:21px;color:#475569;margin:6px 0}.qr svg{width:290px;height:290px}.code{display:inline-block;margin-top:14px;padding:12px 26px;border:3px dashed #3b5bdb;border-radius:14px;font-size:34px;font-weight:800;letter-spacing:2px}.foot{position:fixed;bottom:36px;left:0;right:0;font-size:17px;color:#64748b}</style></head><body><div class="top"><img src="${LOGO_DATA_URI}" alt="Valky"></div><div class="mid"><h2>Stop checking 10 groups for walk-ins</h2><p>Zero-fee walk-ins checked daily • Metro and auto fare saver • Print Pack in one tap</p><div class="qr" style="margin-top:34px">${qr.createSvgTag({ cellSize: 8, margin: 2 })}</div>${code ? `<div class="code">${code}</div>` : ""}<p style="margin-top:22px">Scan to open Valky${code ? ", or enter the code when you sign up" : ""}.</p></div><div class="foot">Valky never charges candidates to attend a drive.</div></body></html>`;
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Valky notice board poster", UTI: "com.adobe.pdf" });
      else setNote("Poster saved on this phone.");
    } catch {
      setNote("Could not make the poster on this phone.");
    }
  };

  return (
    <Screen title="Refer & Earn" subtitle="Get Free Resume Prints & Passes">
      <LinearGradient colors={["#4f6ef0", "#7b5be0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: R.xl, padding: 16, alignItems: "center", gap: 6 }}>
        <HighFiveArt width={280} height={122} />
        <Txt size={22} weight="heavy" color="#fff" style={{ textAlign: "center" }}>
          Share Valky, Earn Free Resume Credits!
        </Txt>
        <Txt size={13.500} color="#e6eaff" style={{ textAlign: "center" }}>
          Both you & your friend get +1 free resume download when they sign up and add their resume
        </Txt>
      </LinearGradient>

      <Card style={{ gap: 10 }}>
        {code ? (
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            <View style={{ flex: 1, borderWidth: 1.500, borderStyle: "dashed", borderColor: "#aab8ee", borderRadius: R.md, paddingVertical: 11, alignItems: "center", backgroundColor: C.mist }}>
              <Txt size={19} weight="heavy" style={{ letterSpacing: 1 }}>
                {code}
              </Txt>
            </View>
            <Btn kind="ghost" label="Copy Code" onPress={() => void copy()} />
          </View>
        ) : (
          <View style={{ gap: 8 }}>
            <Txt size={14} color={C.body}>
              {signedIn ? "Could not load your referral code. Check your connection and reopen this page." : hasServer ? "Sign in to get your own referral code. You can already share Valky with your roommates." : "Referral codes need an account. You can already share Valky with your roommates."}
            </Txt>
            {!signedIn && hasServer ? <Btn small kind="accent" label="Sign in from Profile" onPress={() => router.push("/profile")} /> : null}
          </View>
        )}
        <Btn kind="green" icon="whatsapp" label="Invite Roommates on WhatsApp" onPress={() => void whatsapp()} />
        {stats ? (
          <Txt size={13} color={C.body}>
            {stats.joined} joined • {stats.rewarded} {stats.rewarded === 1 ? "credit" : "credits"} earned{stats.pending ? ` • ${stats.pending} waiting for a resume` : ""}
          </Txt>
        ) : null}
        {note ? (
          <Txt size={13.500} weight="semibold" color={C.verifiedInk}>
            {note}
          </Txt>
        ) : null}
      </Card>

      <SectionTitle>Hostel & PG Notice Board</SectionTitle>
      <Card tone="amber" style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Txt size={15.500} weight="bold" color={C.amberInk}>
            Download Hostel Notice Board Poster
          </Txt>
          <Txt size={13.500} color={C.body}>
            Print it on A4 and pin it on your PG notice board. Friends scan the QR{code ? " and you earn a credit for each one who joins" : ""}.
          </Txt>
          <Btn small kind="ghost" label="Download Poster PDF" trailing="download" onPress={() => void poster()} style={{ alignSelf: "flex-start" }} />
        </View>
        <PosterArt />
      </Card>
      <DataNote where="device">The poster and its QR code are made on this phone.</DataNote>
    </Screen>
  );
}
