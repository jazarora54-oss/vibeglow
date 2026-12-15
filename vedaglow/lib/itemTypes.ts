/** "What item is this?" Picking one switches on the item-specific rows that fit it (like an eBay listing), so every box that matters is there and SEO gets filled. */
export interface ItemType { id: string; label: string; category: string; type: string; fields: string[] }
const BASE = ["Brand", "Type", "Product Line", "Volume", "Unit Quantity", "Department", "Country of Origin", "Features", "Free from", "Period After Opening", "California Prop 65 Warning"];
const mk = (id: string, label: string, category: string, type: string, extra: string[]): ItemType => ({ id, label, category, type, fields: [...new Set([BASE[0], BASE[1], ...extra, ...BASE.slice(2)])] });
export const ITEM_TYPES: ItemType[] = [
  mk("face-wash", "Face wash / cleanser", "skin-care", "Face Wash", ["Skin Type", "Formulation", "Key Ingredients", "Scent", "Body Area"]),
  mk("face-cream", "Face cream / moisturiser", "skin-care", "Face Cream", ["Skin Type", "Formulation", "Key Ingredients", "SPF", "Body Area"]),
  mk("serum", "Face serum", "skin-care", "Face Serum", ["Skin Type", "Active Ingredients", "Key Ingredients", "Formulation"]),
  mk("sunscreen", "Sunscreen", "skin-care", "Sunscreen", ["SPF", "Skin Type", "Formulation", "Key Ingredients"]),
  mk("face-mask", "Face mask / scrub", "skin-care", "Face Mask", ["Skin Type", "Formulation", "Key Ingredients", "Scent"]),
  mk("shampoo", "Shampoo", "hair-care", "Shampoo", ["Hair Type", "Formulation", "Key Ingredients", "Scent", "Hair Concern"]),
  mk("conditioner", "Conditioner / hair mask", "hair-care", "Conditioner", ["Hair Type", "Formulation", "Key Ingredients", "Scent", "Hair Concern"]),
  mk("hair-oil", "Hair oil", "hair-care", "Hair Oil", ["Hair Type", "Key Ingredients", "Scent", "Hair Concern", "Formulation"]),
  mk("hair-color", "Hair colour / dye", "hair-care", "Hair Color", ["Hair Color Shade", "Hair Type", "Ammonia Free", "Formulation", "Key Ingredients"]),
  mk("hair-serum", "Hair serum", "hair-care", "Hair Serum", ["Hair Type", "Active Ingredients", "Styling Effect", "Formulation"]),
  mk("body-lotion", "Body lotion / butter", "body-care", "Body Lotion", ["Skin Type", "Body Area", "Scent", "Key Ingredients", "Formulation"]),
  mk("body-oil", "Body / massage oil", "body-care", "Body Oil", ["Body Area", "Scent", "Key Ingredients", "Skin Type"]),
  mk("soap", "Soap / body wash", "body-care", "Soap", ["Skin Type", "Scent", "Key Ingredients", "Formulation", "Body Area"]),
  mk("toothpaste", "Toothpaste", "oral-care", "Toothpaste", ["Flavor", "Key Ingredients", "Formulation", "Active Ingredients"]),
  mk("oral-other", "Mouthwash / oral care", "oral-care", "Oral Care", ["Flavor", "Key Ingredients", "Formulation"]),
  mk("wellness", "Supplement / wellness", "health-wellness", "Wellness", ["Active Ingredients", "Form", "Dietary Need", "Key Ingredients", "Suggested Use"]),
  mk("other", "Something else", "skin-care", "", ["Suitable For", "Key Ingredients", "Formulation"]),
];
export const itemTypeById = (id: string) => ITEM_TYPES.find(t => t.id === id);
/** Keeps what is already typed, adds this type's rows (empty), puts the type's own rows first. */
export function applyItemType(current: { name: string; value: string }[], t: ItemType): { name: string; value: string }[] {
  const have = new Map(current.map(x => [x.name.trim().toLowerCase(), x])); const out = t.fields.map(f => have.get(f.toLowerCase()) ?? { name: f, value: "" });
  const used = new Set(t.fields.map(f => f.toLowerCase())); for (const x of current) if (!used.has(x.name.trim().toLowerCase()) && x.value.trim()) out.push(x);
  return out;
}
/** Like applyItemType, but also drops EMPTY rows that do not belong to this item (a cream never shows "Hair Color Shade"). Rows with a value are always kept. */
export function applyItemTypeOnly(current: { name: string; value: string }[], t: ItemType, core: string[]): { name: string; value: string }[] {
  const have = new Map(current.map(x => [x.name.trim().toLowerCase(), x])); const want: string[] = [];
  for (const f of [...core, ...t.fields]) if (!want.some(w => w.toLowerCase() === f.toLowerCase())) want.push(f);
  const out = want.map(f => have.get(f.toLowerCase()) ?? { name: f, value: "" }); const used = new Set(want.map(f => f.toLowerCase()));
  for (const x of current) if (!used.has(x.name.trim().toLowerCase()) && x.value.trim()) out.push(x);
  return out;
}
/** Guesses the item type from the product title (first match wins, most specific first). Returns undefined when nothing fits. */
const RULES: [string, RegExp][] = [
  ["hair-color", /hair\s*(colou?r|dye)|herbcolou?r|\bhenna\b/], ["hair-serum", /hair\s*serum/], ["hair-oil", /hair\s*oil/], ["shampoo", /shampoo/], ["conditioner", /conditioner|hair\s*mask/],
  ["toothpaste", /tooth\s*paste|toothpast|dant\s*manjan/], ["oral-other", /mouth\s*wash|\boral\b|tooth\s*powder|dental/], ["sunscreen", /sun\s*screen|sun\s*block|\bspf\b/],
  ["serum", /serum/], ["face-wash", /face\s*wash|cleanser|facewash/], ["face-mask", /face\s*mask|\bscrub\b|\bmask\b|face\s*pack/],
  ["body-lotion", /lotion|body\s*(butter|cream)/], ["body-oil", /body\s*oil|massage\s*oil|\boil\b/], ["soap", /\bsoap\b|body\s*wash|hand\s*wash|shower\s*gel/],
  ["face-cream", /cream|moisturi[sz]er|\bgel\b/], ["wellness", /supplement|capsule|tablet|vitamin|churna|gummies/],
];
export function detectItemType(name: string): ItemType | undefined {
  const n = name.toLowerCase(); for (const [id, re] of RULES) if (re.test(n)) return itemTypeById(id); return undefined;
}
