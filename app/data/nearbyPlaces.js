// Starter nearby attractions — replace with your own local recommendations.

export const NEARBY_PLACES = [
  {
    id: "attraction-1",
    name: "Local Landmark 1",
    distance: "10 min drive",
    category: "Nature",
    description: "Replace with a nearby attraction or point of interest.",
  },
  {
    id: "attraction-2",
    name: "Local Landmark 2",
    distance: "20 min drive",
    category: "Culture",
    description: "Replace with another local highlight for guests.",
  },
];

export function formatNearbyPlacesWhatsApp() {
  if (!NEARBY_PLACES.length) return "";
  const lines = NEARBY_PLACES.map(
    (p, idx) => `${idx + 1}. *${p.name}* (${p.distance}) — ${p.description}`
  );
  return ["*Nearby Places to Explore*", ...lines].join("\n");
}

export function formatNearbyPlacesHtml() {
  if (!NEARBY_PLACES.length) return "";
  const items = NEARBY_PLACES.map(
    (p) => `<li><strong>${p.name}</strong> (${p.distance}) — ${p.description}</li>`
  ).join("");
  return `<ul>${items}</ul>`;
}
