"use client";

import { useCallback, useEffect } from "react";
import { KEYS, useStored } from "./hooks";

export type Lang = "en" | "te";

/**
 * Telugu for the labels a candidate reads on the move: navigation, the Home launcher,
 * main buttons and the survival tips. English text is the key, so anything without an
 * entry here simply stays in English. Listings and AI output are not translated.
 */
const TE: Record<string, string> = {
  // Navigation
  Home: "హోమ్",
  "Walk-ins": "వాక్-ఇన్స్",
  "My Day": "నా రోజు",
  Profile: "ప్రొఫైల్",
  "Back to Home": "హోమ్‌కు తిరిగి",
  "Battery saver": "బ్యాటరీ సేవర్",
  Offline: "ఆఫ్‌లైన్",
  City: "నగరం",

  // Home
  Welcome: "స్వాగతం",
  "Any stream": "ఏ స్ట్రీమ్ అయినా",
  credit: "క్రెడిట్",
  credits: "క్రెడిట్లు",
  "Sign in": "సైన్ ఇన్",
  "Demo mode": "డెమో మోడ్",
  "Today's progress": "నేటి పురోగతి",
  "Resume Ready": "రెజ్యూమే సిద్ధం",
  "Drives Picked": "డ్రైవ్‌లు ఎంపిక",
  "Fare Planned": "ఛార్జీ ప్లాన్",
  "Gate Pass": "గేట్ పాస్",
  Details: "వివరాలు",
  "Today's Drives": "నేటి డ్రైవ్‌లు",
  "Verified walk-in feed": "ధృవీకరించిన వాక్-ఇన్స్",
  "Route & Fares": "రూట్ & ఛార్జీలు",
  "Metro, Rapido, Auto": "మెట్రో, రాపిడో, ఆటో",
  "Print & Food": "ప్రింట్ & భోజనం",
  "Shops, meals under ₹80": "షాపులు, ₹80 లోపు భోజనం",
  "Resume Fixer": "రెజ్యూమే ఫిక్సర్",
  "PDF, ATS fixes, templates": "PDF, ATS సవరణలు, టెంప్లేట్లు",
  "AI Mock Prep": "AI మాక్ ప్రిపరేషన్",
  "Pitch, English, JAM": "పిచ్, ఇంగ్లీష్, JAM",
  "Works with no network": "నెట్‌వర్క్ లేకుండా పనిచేస్తుంది",
  "Paste Walk-in": "వాక్-ఇన్ పేస్ట్",
  "WhatsApp post or poster": "వాట్సాప్ పోస్ట్ లేదా పోస్టర్",
  "Refer & Earn": "రిఫర్ చేసి సంపాదించండి",
  "Invite, get credits": "ఆహ్వానించండి, క్రెడిట్లు పొందండి",
  Tip: "చిట్కా",

  // Command hub
  Back: "వెనుకకు",
  "Today's Readiness": "నేటి సంసిద్ధత",
  Resume: "రెజ్యూమే",
  Drives: "డ్రైవ్‌లు",
  Route: "రూట్",
  "est. today": "నేటి అంచనా",
  "Set your area for spend": "ఖర్చు కోసం మీ ఏరియా ఎంచుకోండి",
  "Resume Studio": "రెజ్యూమే స్టూడియో",
  "Pocket Coach": "పాకెట్ కోచ్",
  "Paste Drive": "డ్రైవ్ పేస్ట్",
  "Mock Interview": "మాక్ ఇంటర్వ్యూ",
  Updates: "అప్‌డేట్లు",
  Direct: "డైరెక్ట్",
  "Overview & CTC": "అవలోకనం & CTC",
  "Travel & Print": "ప్రయాణం & ప్రింట్",
  "Prep & Live Gate": "ప్రిపరేషన్ & లైవ్ గేట్",
  "All days": "అన్ని రోజులు",

  // Feed and drive sheet
  "Today's Verified Walk-ins": "నేటి ధృవీకరించిన వాక్-ఇన్స్",
  "Search company, role or area": "కంపెనీ, రోల్ లేదా ఏరియా వెతకండి",
  Filters: "ఫిల్టర్లు",
  Today: "ఈరోజు",
  Tomorrow: "రేపు",
  "Show walk-ins": "వాక్-ఇన్స్ చూపించు",
  "Clear all": "అన్నీ తొలగించు",
  Verified: "ధృవీకరించబడింది",
  Unverified: "ధృవీకరించలేదు",
  Saved: "సేవ్ అయింది",
  "Save to My Day": "నా రోజుకు సేవ్ చేయండి",
  "Saved to My Day": "నా రోజులో సేవ్ అయింది",
  Overview: "అవలోకనం",
  "Prep & Live Gate Status": "ప్రిపరేషన్ & గేట్ స్థితి",
  "No walk-ins match": "సరిపోయే వాక్-ఇన్స్ లేవు",
  "Set area for fare": "ఛార్జీ కోసం ఏరియా ఎంచుకోండి",

  // My Day and route
  "Your saved walk-ins, in order.": "మీరు సేవ్ చేసిన వాక్-ఇన్స్, వరుసలో.",
  "Nothing saved yet": "ఇంకా ఏమీ సేవ్ చేయలేదు",
  "Browse walk-ins": "వాక్-ఇన్స్ చూడండి",
  Remove: "తీసివేయి",
  Attended: "హాజరయ్యాను",
  Shortlisted: "షార్ట్‌లిస్ట్ అయ్యాను",
  "Not Selected": "ఎంపిక కాలేదు",
  "Reached final round": "ఫైనల్ రౌండ్‌కు చేరాను",
  "Carry list": "తీసుకెళ్లాల్సినవి",
  "Total route fare": "మొత్తం రూట్ ఛార్జీ",
  "Rain / Heavy Traffic Mode": "వర్షం / భారీ ట్రాఫిక్ మోడ్",
  "Open route in Google Maps": "గూగుల్ మ్యాప్స్‌లో రూట్ తెరవండి",
  "Start from my location": "నా లొకేషన్ నుండి ప్రారంభించు",
  "Print shops": "ప్రింట్ షాపులు",
  "Budget food": "బడ్జెట్ భోజనం",

  // Survival tips
  "Never pay to attend. Genuine walk-ins do not charge registration, training or deposit fees.":
    "హాజరు కావడానికి ఎప్పుడూ డబ్బు చెల్లించకండి. నిజమైన వాక్-ఇన్స్ రిజిస్ట్రేషన్, ట్రైనింగ్ లేదా డిపాజిట్ ఫీజులు అడగవు.",
  "This venue is inside an IT park. Walk about 400 m to the main road or station to save ₹35–₹50 on surge fares.":
    "ఈ వేదిక IT పార్క్ లోపల ఉంది. మెయిన్ రోడ్ లేదా స్టేషన్ వరకు సుమారు 400 మీ. నడిస్తే సర్జ్ ఛార్జీలలో ₹35–₹50 ఆదా అవుతుంది.",
  "Carry 2 resume copies, a photo ID copy and 2 photos.": "2 రెజ్యూమే కాపీలు, ఫోటో ID కాపీ, 2 ఫోటోలు తీసుకెళ్లండి.",
  "In rain, leave 25 minutes early and take the Metro first.": "వర్షంలో 25 నిమిషాలు ముందుగా బయలుదేరండి, ముందు మెట్రో ఎంచుకోండి.",
  "Never hand over original certificates or pay a processing fee, even after selection.":
    "ఎంపికైన తర్వాత కూడా ఒరిజినల్ సర్టిఫికెట్లు ఇవ్వకండి, ప్రాసెసింగ్ ఫీజు చెల్లించకండి.",
  "Put your phone on silent before you enter.": "లోపలికి వెళ్లే ముందు ఫోన్ సైలెంట్‌లో పెట్టండి.",
  "Save the Gate Pass before you leave: it opens with no network.": "బయలుదేరే ముందు గేట్ పాస్ సేవ్ చేయండి: నెట్‌వర్క్ లేకుండా తెరుచుకుంటుంది.",
};

/** One of these shows on Home each day. */
export const SURVIVAL_TIPS = [
  "Never pay to attend. Genuine walk-ins do not charge registration, training or deposit fees.",
  "Carry 2 resume copies, a photo ID copy and 2 photos.",
  "In rain, leave 25 minutes early and take the Metro first.",
  "Never hand over original certificates or pay a processing fee, even after selection.",
  "Put your phone on silent before you enter.",
  "Save the Gate Pass before you leave: it opens with no network.",
];

export function useLang() {
  const [stored, setLang] = useStored<string>(KEYS.lang, "en");
  const lang: Lang = stored === "te" ? "te" : "en";
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return [lang, setLang as (l: Lang) => void] as const;
}

/** t("Home") gives the label in the chosen language, falling back to the English text. */
export function useT() {
  const [stored] = useStored<string>(KEYS.lang, "en");
  return useCallback((text: string) => (stored === "te" ? (TE[text] ?? text) : text), [stored]);
}
