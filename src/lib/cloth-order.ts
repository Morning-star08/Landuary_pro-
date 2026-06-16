import type { BillItem, ClothType } from "@/lib/types";

export const clothItemOrder = [
  "Bed Sheet",
  "Bed Cover",
  "Duvet Cover",
  "Pillow Cover",
  "Bath Towel",
  "Hand Towel",
  "Bath Mat",
  "Face Towel",
  "Cook Coat",
  "Bathrobe",
  "Swimming Towel",
  "Table Cloth",
  "Chair Cover",
  "Bar Freel Cotton Silk",
  "Bed Runner",
  "Room Curtain",
  "Mattress Cover",
  "Table Skirt",
  "Coat",
  "Sweater",
  "Chair Bow",
  "Duster / Apron / Cap / Tie",
];

const orderLookup = new Map(clothItemOrder.map((name, index) => [normalizeName(name), index]));

const aliasLookup = new Map<string, string>([
  ["bed cover", "Duvet Cover"],
  ["duret cover", "Duvet Cover"],
  ["duvet cover", "Duvet Cover"],
  ["bar freel cotton silk", "Bar Freel Cotton Silk"],
  ["bar frill cotton silk", "Bar Freel Cotton Silk"],
  ["bar towel", "Bar Freel Cotton Silk"],
  ["cotton silk", "Bar Freel Cotton Silk"],
  ["apron", "Duster / Apron / Cap / Tie"],
  ["cap", "Duster / Apron / Cap / Tie"],
  ["tie", "Duster / Apron / Cap / Tie"],
  ["duster", "Duster / Apron / Cap / Tie"],
]);

function normalizeName(name: string) {
  return name.toLowerCase().replaceAll("&", "and").replace(/[^a-z0-9]+/g, " ").trim();
}

export function displayClothName(name: string | null | undefined) {
  if (!name) return "";

  return aliasLookup.get(normalizeName(name)) ?? name;
}

export function clothOrderIndex(name: string | null | undefined) {
  const displayName = displayClothName(name);
  const index = orderLookup.get(normalizeName(displayName));

  return index ?? clothItemOrder.length;
}

export function sortClothTypes<T extends Pick<ClothType, "name">>(items: T[]) {
  return [...items].sort((a, b) => {
    const aIndex = clothOrderIndex(a.name);
    const bIndex = clothOrderIndex(b.name);

    if (aIndex !== bIndex) return aIndex - bIndex;
    return displayClothName(a.name).localeCompare(displayClothName(b.name));
  });
}

export function sortBillItems<T extends Pick<BillItem, "cloth_types">>(items: T[]) {
  return [...items].sort((a, b) => {
    const aIndex = clothOrderIndex(a.cloth_types?.name);
    const bIndex = clothOrderIndex(b.cloth_types?.name);

    if (aIndex !== bIndex) return aIndex - bIndex;
    return displayClothName(a.cloth_types?.name).localeCompare(displayClothName(b.cloth_types?.name));
  });
}

export function sortBillItemsByHotelOrder<T extends Pick<BillItem, "cloth_type_id" | "cloth_types">>(
  items: T[],
  hotelRates: Array<{ cloth_type_id: string; sort_order?: number | null }>,
) {
  const orderMap = new Map(
    hotelRates.map((rate) => [rate.cloth_type_id, Number(rate.sort_order ?? 0)]),
  );

  return [...items].sort((a, b) => {
    const aOrder = orderMap.get(a.cloth_type_id) || (clothOrderIndex(a.cloth_types?.name) + 1) * 10;
    const bOrder = orderMap.get(b.cloth_type_id) || (clothOrderIndex(b.cloth_types?.name) + 1) * 10;

    if (aOrder !== bOrder) return aOrder - bOrder;
    return displayClothName(a.cloth_types?.name).localeCompare(displayClothName(b.cloth_types?.name));
  });
}
