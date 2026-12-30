// @ts-check
/**
 * Urban Eats (Pvt) Ltd — Verified Catering, Grab N Go, and Urban Life catalog (LKR).
 * All prices are editable starter defaults grounded in public listings.
 */

export const URBAN_EATS_OUTLETS = [
  {
    id: "catering",
    name: "Urban Eats Catering HQ",
    shortName: "Catering HQ",
    address: "No: 63, 4th Lane, Epitamulla Rd, Pita Kotte 10100",
    phone: "+94 74 284 1842",
    hotline: "+94 11 785 1851",
    hours: "Mon–Tue 9 AM–5 PM · Wed–Sun 9 AM–6 PM",
  },
  {
    id: "grab-n-go",
    name: "Grab N Go by Urban Eats",
    shortName: "Grab N Go",
    address: "No: 518 Kotte Road, Pitakotte 10100",
    phone: "+94 74 184 1842",
    hours: "Lunch 11:30 AM–4:00 PM · Dinner 5:00 PM–11:00 PM",
  },
  {
    id: "urban-life",
    name: "Urban Life (Sister Store)",
    shortName: "Urban Life",
    address: "urbanlife.lk · Online & Pitakotte",
    phone: "+94 74 282 1921",
    hours: "Daily 8:00 AM–5:00 PM",
  },
];

export const EVENT_TYPES = [
  { id: "wedding", label: "Wedding / Engagement", defaultDepositPct: 50, urgent: false },
  { id: "corporate", label: "Corporate Function", defaultDepositPct: 50, urgent: false },
  { id: "dane", label: "Dane (Alms-Giving)", defaultDepositPct: 40, urgent: false },
  { id: "funeral", label: "Funeral Catering", defaultDepositPct: 0, urgent: true },
  { id: "birthday", label: "Birthday / Private Party", defaultDepositPct: 50, urgent: false },
  { id: "tea_party", label: "Morning / Evening Tea Table", defaultDepositPct: 50, urgent: false },
  { id: "grab_n_go", label: "Grab N Go / WhatsApp Pickup", defaultDepositPct: 0, urgent: false },
];

export const CATERING_PACKAGES = [
  {
    id: "morning_tea",
    name: "Morning Tea & Short-Eats Table",
    perHeadLkr: 950,
    minGuests: 20,
    includes: "Tea/coffee station, 3 savory short-eats, 2 sweet bites, napkins & setup",
  },
  {
    id: "shashrika",
    name: "Shashrika Ceremonial Table",
    perHeadLkr: 1450,
    minGuests: 30,
    includes: "Traditional milk rice, ceremonial accompaniments, sweets & styled table",
  },
  {
    id: "kevili",
    name: "Traditional Kevili Table",
    perHeadLkr: 1200,
    minGuests: 25,
    includes: "Curated assortment of Sri Lankan traditional sweets & presentation",
  },
  {
    id: "dane_pack",
    name: "Dane / Alms-Giving Menu",
    perHeadLkr: 1650,
    minGuests: 25,
    includes: "Keeri Samba rice, signature curries, traditional sides, dessert & service",
  },
  {
    id: "lunch_dinner_buffet",
    name: "Full Lunch / Dinner Buffet",
    perHeadLkr: 2450,
    minGuests: 30,
    includes: "2 rice varieties, 3 meats/seafood, 4 veg curries, salad, dessert & chafing setup",
  },
  {
    id: "corporate_box",
    name: "Corporate Refreshment Box",
    perHeadLkr: 1100,
    minGuests: 15,
    includes: "Individually packed meal/snacks, beverage & branded drop-off",
  },
];

export const CATERING_ADDONS = [
  { id: "wait_staff", label: "Dedicated Service Staff (per staff)", unitPriceLkr: 3500 },
  { id: "tableware", label: "Full Table Setting & Tableware (per head)", unitPriceLkr: 350 },
  { id: "transport_colombo", label: "Greater Colombo Setup & Delivery", unitPriceLkr: 6500 },
  { id: "urgent_surcharge", label: "Short-Notice / Urgent Prep (< 48h)", unitPriceLkr: 5000 },
];

export const GRAB_N_GO_SHIFTS = {
  lunch: { label: "Lunch Shift", hours: "11:30 AM – 4:00 PM" },
  dinner: { label: "Dinner Shift", hours: "5:00 PM – 11:00 PM" },
};

// Verified Uber Eats Sri Lanka prices (LKR) for Grab N Go by Urban Eats
export const GRAB_N_GO_MENU = [
  // Rice & Curry (Lunch only)
  { id: "rc-veg", category: "Rice & Curry", shift: "lunch", name: "Rice & Curry - Veg", priceLkr: 580, inStock: true },
  { id: "rc-egg", category: "Rice & Curry", shift: "lunch", name: "Rice & Curry - Egg", priceLkr: 600, inStock: true },
  { id: "rc-chicken", category: "Rice & Curry", shift: "lunch", name: "Rice & Curry - Chicken", priceLkr: 750, popular: true, inStock: true },
  { id: "rc-fish", category: "Rice & Curry", shift: "lunch", name: "Rice & Curry - Fish", priceLkr: 750, inStock: true },
  // Basmati Rice (Dinner / All-day)
  { id: "rice-veg", category: "Basmati Rice", shift: "dinner", name: "Vegetable Fried Rice", priceLkr: 900, inStock: true },
  { id: "rice-egg", category: "Basmati Rice", shift: "dinner", name: "Egg Fried Rice", priceLkr: 1130, inStock: true },
  { id: "rice-chicken", category: "Basmati Rice", shift: "dinner", name: "Chicken Fried Rice", priceLkr: 1370, inStock: true },
  { id: "rice-fish", category: "Basmati Rice", shift: "dinner", name: "Fish Fried Rice", priceLkr: 1370, inStock: true },
  { id: "rice-seafood", category: "Basmati Rice", shift: "dinner", name: "Seafood Fried Rice", priceLkr: 1630, inStock: true },
  { id: "rice-gng-special", category: "Basmati Rice", shift: "dinner", name: "GnG Special Fried Rice", priceLkr: 2280, popular: true, inStock: true },
  { id: "rice-mongolian-chk", category: "Basmati Rice", shift: "dinner", name: "Chicken Mongolian Rice", priceLkr: 1560, inStock: true },
  { id: "rice-nasi-chk", category: "Basmati Rice", shift: "dinner", name: "Chicken Nasi Goreng", priceLkr: 1820, inStock: true },
  { id: "rice-nasi-mix", category: "Basmati Rice", shift: "dinner", name: "Mixed Nasi Goreng", priceLkr: 2275, inStock: true },
  // Kottu
  { id: "kottu-egg", category: "Kottu", shift: "dinner", name: "Egg Kottu", priceLkr: 1110, inStock: true },
  { id: "kottu-chk", category: "Kottu", shift: "dinner", name: "Chicken Kottu", priceLkr: 1365, inStock: true },
  { id: "kottu-kochchi", category: "Kottu", shift: "dinner", name: "Kochchi Chicken Kottu", priceLkr: 1430, inStock: true },
  { id: "kottu-seafood", category: "Kottu", shift: "dinner", name: "Seafood Kottu", priceLkr: 1625, inStock: true },
  { id: "kottu-cheese-chk", category: "Kottu", shift: "dinner", name: "Chicken Cheese Kottu", priceLkr: 1755, popular: true, inStock: true },
  { id: "kottu-mix", category: "Kottu", shift: "dinner", name: "Mixed Kottu", priceLkr: 1820, inStock: true },
  // Noodles
  { id: "noodles-veg", category: "Noodles", shift: "dinner", name: "Vegetable Noodles", priceLkr: 900, inStock: true },
  { id: "noodles-egg", category: "Noodles", shift: "dinner", name: "Egg Noodles", priceLkr: 1110, inStock: true },
  { id: "noodles-chk", category: "Noodles", shift: "dinner", name: "Chicken Noodles", priceLkr: 1365, inStock: true },
  { id: "noodles-seafood", category: "Noodles", shift: "dinner", name: "Seafood Noodles", priceLkr: 1625, inStock: true },
  { id: "noodles-cheese-chk", category: "Noodles", shift: "dinner", name: "Creamy Cheese Chicken Noodles", priceLkr: 1755, inStock: true },
  { id: "noodles-mix", category: "Noodles", shift: "dinner", name: "Mixed Fried Noodles", priceLkr: 1820, inStock: true },
  // Pasta
  { id: "pasta-chk", category: "Pasta", shift: "dinner", name: "Chicken Pasta", priceLkr: 1430, popular: true, inStock: true },
  { id: "pasta-veg-cheese", category: "Pasta", shift: "dinner", name: "Creamy Veg Cheese Pasta", priceLkr: 1560, inStock: true },
  { id: "pasta-seafood", category: "Pasta", shift: "dinner", name: "Seafood Pasta", priceLkr: 1690, inStock: true },
  { id: "pasta-chk-tomato", category: "Pasta", shift: "dinner", name: "Creamy Chicken & Tomato Pasta", priceLkr: 2015, inStock: true },
  { id: "pasta-prawn", category: "Pasta", shift: "dinner", name: "Chilli Prawn Pasta", priceLkr: 2080, inStock: true },
  { id: "pasta-mix-cheese", category: "Pasta", shift: "dinner", name: "Creamy Mixed Cheese Pasta", priceLkr: 2340, inStock: true },
];

// Sister brand cross-sell items from urbanlife.lk (LKR)
export const URBAN_LIFE_ADDONS = [
  { id: "ul-cake-sweet", category: "Cakes", name: "Sweet Bliss Birthday Cake", priceLkr: 5900, inStock: true },
  { id: "ul-cake-oreo", category: "Cakes", name: "Oreo Delight Chocolate Cake", priceLkr: 5900, inStock: true },
  { id: "ul-flower-simply", category: "Flowers", name: "Simply You Rose Bouquet", priceLkr: 2100, inStock: true },
  { id: "ul-flower-red", category: "Flowers", name: "Simply Red Bouquet", priceLkr: 2250, inStock: true },
  { id: "ul-flower-valentine", category: "Flowers", name: "Be My Valentine Arrangement", priceLkr: 4250, inStock: true },
];

/**
 * Generates a standardized portion-control kitchen prep breakdown for an event headcount
 * (addresses occasional portion inconsistency noted in customer feedback).
 */
export function buildKitchenPortionChecklist({ guestCount = 50, packageId = "lunch_dinner_buffet" }) {
  const pax = Math.max(1, Math.floor(Number(guestCount) || 50));
  const bufferPax = Math.ceil(pax * 1.05); // 5% safety buffer
  const pkg = CATERING_PACKAGES.find((p) => p.id === packageId) || CATERING_PACKAGES[4];

  return {
    packageName: pkg.name,
    headcount: pax,
    bufferHeadcount: bufferPax,
    lines: [
      { item: "Main Carb / Rice (cooked)", qty: `${(bufferPax * 0.28).toFixed(1)} kg`, note: "~280g cooked / guest" },
      { item: "Primary Protein / Meat Curry", qty: `${(bufferPax * 0.16).toFixed(1)} kg`, note: "~160g / guest" },
      { item: "Vegetable / Side Curries (total)", qty: `${(bufferPax * 0.22).toFixed(1)} kg`, note: "~220g / guest across sides" },
      { item: "Dessert / Sweet Portion", qty: `${bufferPax} portions`, note: "Incl. 5% buffer" },
      { item: "Plates / Cutlery / Napkins", qty: `${bufferPax + 5} sets`, note: "Extra 5 backup sets" },
    ],
  };
}
