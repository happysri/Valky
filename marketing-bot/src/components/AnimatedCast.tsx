import React from "react";
import type { CastMember, Traits } from "../types";
import { ProceduralCharacter, type CharacterProps } from "./ProceduralCharacter";

/**
 * The recurring cast, as presets on the procedural rig. A script may bring its own traits
 * (the API sends them for every character); these are the house characters used by previews
 * and by any script that names one of them without traits.
 */
export const CAST_PRESETS = {
  raju: {
    gender: "male",
    hairStyle: "side_part",
    outfitType: "formal",
    outfitColor: "sky",
    skinTone: "wheatish",
    glasses: false,
    prop: "resume_folder",
    facialHair: "none",
    build: "slim",
  },
  priya: {
    gender: "female",
    hairStyle: "braid",
    outfitType: "kurti",
    outfitColor: "teal",
    skinTone: "medium",
    glasses: false,
    prop: "smartphone",
    facialHair: "none",
    build: "regular",
  },
  karthik: {
    gender: "male",
    hairStyle: "curly",
    outfitType: "hoodie",
    outfitColor: "royal_blue",
    skinTone: "tan",
    glasses: true,
    prop: "smartphone",
    facialHair: "stubble",
    build: "regular",
  },
  auto_anna: {
    gender: "male",
    hairStyle: "short",
    outfitType: "khaki",
    outfitColor: "khaki",
    skinTone: "tan",
    glasses: false,
    prop: "auto_wheel",
    facialHair: "moustache",
    build: "stout",
  },
  gate_security: {
    gender: "male",
    hairStyle: "cap",
    outfitType: "guard",
    outfitColor: "sky",
    skinTone: "deep",
    glasses: false,
    prop: "clipboard",
    facialHair: "moustache",
    build: "stout",
  },
} satisfies Record<string, Traits>;

export type PresetName = keyof typeof CAST_PRESETS;

type Staged = Omit<CharacterProps, "traits">;

export const Raju: React.FC<Staged> = (p) => <ProceduralCharacter traits={CAST_PRESETS.raju} seed={1} {...p} />;
export const Priya: React.FC<Staged> = (p) => <ProceduralCharacter traits={CAST_PRESETS.priya} seed={2} {...p} />;
export const Karthik: React.FC<Staged> = (p) => <ProceduralCharacter traits={CAST_PRESETS.karthik} seed={3} {...p} />;
export const AutoAnna: React.FC<Staged> = (p) => <ProceduralCharacter traits={CAST_PRESETS.auto_anna} seed={4} {...p} />;
export const GateSecurity: React.FC<Staged> = (p) => <ProceduralCharacter traits={CAST_PRESETS.gate_security} seed={5} {...p} />;

/** Traits for a cast member: the script's own, or the house preset for that name or role. */
export function traitsOf(member: Pick<CastMember, "name" | "role"> & { traits?: Traits }): Traits {
  if (member.traits) return member.traits;
  const key = member.name.toLowerCase().replace(/\s+/g, "_");
  if (key in CAST_PRESETS) return CAST_PRESETS[key as PresetName];
  if (member.role === "auto_driver") return CAST_PRESETS.auto_anna;
  if (member.role === "guard") return CAST_PRESETS.gate_security;
  if (member.role === "friend") return CAST_PRESETS.karthik;
  return CAST_PRESETS.raju;
}

/** A character from the script, staged. */
export const CastCharacter: React.FC<Staged & { member: CastMember; index: number }> = ({ member, index, ...p }) => (
  <ProceduralCharacter traits={traitsOf(member)} seed={index + 1} {...p} />
);
