export const HOLIDAY_THEMES = [
  {
    id: "none",
    label: "None (Classic)",
    emoji: "🌿",
    description: "Standard resort look with no seasonal decorations.",
    accent: "#a6b4a1",
  },
  {
    id: "christmas",
    label: "Christmas",
    emoji: "🎄",
    description: "Snowfall, evergreen garland, snowmen, trees & reindeer.",
    accent: "#ef4444",
  },
  {
    id: "avurudu",
    label: "Sinhala & Tamil New Year",
    emoji: "☀️",
    description: "Gokkola thoranam, brass pahana lamps, kiri ithirima, raban & erabadu blossoms.",
    accent: "#f59e0b",
  },
  {
    id: "vesak",
    label: "Vesak Poya",
    emoji: "🏮",
    description: "Glowing Vesak lanterns, drifting lotus petals & serene lights.",
    accent: "#fbbf24",
  },
  {
    id: "thai_pongal",
    label: "Thai Pongal",
    emoji: "🌾",
    description: "Harvest gold & terracotta bunting with warm sunlit sparkles.",
    accent: "#ea580c",
  },
  {
    id: "deepavali",
    label: "Deepavali",
    emoji: "🪔",
    description: "Radiant golden diya glow, saffron lights & floating embers.",
    accent: "#f97316",
  },
  {
    id: "independence",
    label: "Independence Day",
    emoji: "🇱🇰",
    description: "Ceremonial maroon, gold, green & saffron bunting with confetti.",
    accent: "#991b1b",
  },
  {
    id: "new_year",
    label: "New Year",
    emoji: "🎆",
    description: "Champagne & gold starlight sparkles with celebratory lights.",
    accent: "#eab308",
  },
];

export const VALID_HOLIDAY_THEME_IDS = new Set(HOLIDAY_THEMES.map((t) => t.id));
