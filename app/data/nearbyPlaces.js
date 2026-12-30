// Urban Eats (Pvt) Ltd — key outlets & delivery zones in Greater Colombo

export const NEARBY_PLACES = [
  {
    id: "urban-eats-hq",
    name: "Urban Eats Catering HQ",
    distance: "Pita Kotte",
    category: "Catering & Events",
    description: "No: 63, 4th Lane, Epitamulla Rd, Sri Jayawardenepura Kotte 10100 · +94 74 284 1842",
  },
  {
    id: "grab-n-go-kotte",
    name: "Grab N Go by Urban Eats",
    distance: "Kotte Rd",
    category: "Takeout & Delivery",
    description: "No: 518 Kotte Road, Pitakotte · Lunch 11:30–4:00 · Dinner 5:00–11:00 PM · +94 74 184 1842",
  },
  {
    id: "urban-life-gifting",
    name: "Urban Life (Sister Store)",
    distance: "Online",
    category: "Cakes & Gifts",
    description: "Custom cakes, flowers & gift boxes · urbanlife.lk · +94 74 282 1921",
  },
];

export function formatNearbyPlacesWhatsApp() {
  if (!NEARBY_PLACES.length) return "";
  const lines = NEARBY_PLACES.map(
    (p, idx) => `${idx + 1}. *${p.name}* (${p.distance}) — ${p.description}`
  );
  return ["*Urban Eats Locations & Sister Brands*", ...lines].join("\n");
}

export function formatNearbyPlacesHtml() {
  if (!NEARBY_PLACES.length) return "";
  const items = NEARBY_PLACES.map(
    (p) => `<li><strong>${p.name}</strong> (${p.distance}) — ${p.description}</li>`
  ).join("");
  return `<ul>${items}</ul>`;
}
