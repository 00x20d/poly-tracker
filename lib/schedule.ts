import type { ScheduleBlock } from "./types";
import { planCore, planNap } from "./sleep";

export interface PlanPreset {
  id: string;
  name: string;
  blurb: string;
  blocks: ScheduleBlock[];
}

export const PLAN_PRESETS: PlanPreset[] = [
  {
    id: "monophasic",
    name: "Monophasic",
    blurb: "One long block at night, the way most people sleep.",
    blocks: [planCore(1380, 480)],
  },
  {
    id: "siesta",
    name: "Siesta",
    blurb: "A shorter night plus one early-afternoon nap.",
    blocks: [planCore(30, 390), planNap(1, 810)],
  },
  {
    id: "everyman-2",
    name: "Everyman 2",
    blurb: "4.5 hour core and two 20 minute naps.",
    blocks: [planCore(1380, 270), planNap(1, 420), planNap(2, 780)],
  },
  {
    id: "everyman-3",
    name: "Everyman 3",
    blurb: "3 hour core, three naps. The usual first step down.",
    blocks: [planCore(1380, 180), planNap(1, 420), planNap(2, 720), planNap(3, 1050)],
  },
  {
    id: "dymaxion",
    name: "Dymaxion",
    blurb: "4.5 hour core plus two naps, for people who crash at midnight.",
    blocks: [planCore(1410, 270), planNap(1, 660), planNap(2, 1020)],
  },
  {
    id: "uberman",
    name: "Uberman",
    blurb: "Six 20 minute naps, nothing else. Brutal, but it's the classic.",
    blocks: [planNap(1, 120), planNap(2, 360), planNap(3, 600), planNap(4, 840), planNap(5, 1080), planNap(6, 1320)],
  },
];

export function presetById(id: string): PlanPreset | undefined {
  return PLAN_PRESETS.find((preset) => preset.id === id);
}

export function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}
