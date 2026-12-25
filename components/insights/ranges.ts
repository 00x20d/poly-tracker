export const RANGES = [
  { id: "7", label: "7d", days: 7 },
  { id: "14", label: "14d", days: 14 },
  { id: "30", label: "30d", days: 30 },
  { id: "all", label: "All", days: 0 },
] as const;

export type RangeId = (typeof RANGES)[number]["id"];
