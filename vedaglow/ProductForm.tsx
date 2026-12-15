"use client";
import { ITEM_TYPES, applyItemTypeOnly, detectItemType, itemTypeById, type ItemType } from "@/lib/itemTypes";
import PriceCheck from "./PriceCheck";
import type { BulkTier } from "@/types";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import type { Product, ProductVariant } from "@/types";
import { autoSeo, slugify, type ProductInput } from "@/lib/data/mappers";
import { deleteProduct, saveProduct } from "@/app/admin/actions";
import { lbOzToG, shippingBadge, splitLbOz, weightText, DEFAULT_HANDLING_DAYS } from "@/lib/shipping/rules";
import ImageUploader from "./ImageUploader";
import { btn, btn2, btnDanger, card, inp, lbl } from "./ui";

const SPEC_ALL = ["Brand", "Type", "Size", "Suitable For", "Department", "Color", "Hair Color Shade", "Product Line", "Formulation", "Features", "Active Ingredients", "Key Ingredients", "Hair Type", "Skin Type", "Scent", "Volume", "Unit Quantity", "Unit Type", "Body Area", "Package Type", "Period After Opening", "California Prop 65 Warning"];
/** Brand, Type, Size and Suitable For are typed ONCE, in Item specifics (like eBay). They are copied to the product fields on save. */
const CORE: [string, "brand" | "product_type" | "size" | "suitable_for"][] = [["Brand", "brand"], ["Type", "product_type"], ["Size", "size"], ["Suitable For", "suitable_for"]];
const SPEC_STD = ["Brand", "Type", "Size", "Suitable For", "Features"];
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Existing products: show their saved brand/type/size/suitable-for inside the specifics list so nothing is typed twice. */
const withCore = (x: ProductInput): ProductInput => { const sp = x.specifics ?? [];
  const core = CORE.map(([n, k]) => ({ name: n, value: (sp.find(s => same(s.name, n))?.value ?? "").trim() || String((k === "size" ? x.size || x.size_quantity : x[k]) ?? "").trim() }));
  return { ...x, specifics: [...core, ...sp.filter(s => !CORE.some(([n]) => same(s.name, n)))] }; };
/** On save: the specifics rows win; an emptied row clears the field. */
const syncCore = (x: ProductInput): ProductInput => { const sp = x.specifics ?? []; const out: ProductInput = { ...x };
  for (const [n, k] of CORE) { const row = sp.find(s => same(s.name, n)); if (row) out[k] = row.value.trim() || undefined; } return out; };
export const emptyProduct = (): ProductInput => ({ id: "", slug: "", name: "", short_description: "", category: "skin-care", price: 0, images: [], visual: { kind: "bottle", label: "", color: "#E9D2B4" }, tags: [], stock: 0, is_active: true, sort_priority: 0, condition: "New", specifics: SPEC_STD.map(name => ({ name, value: "" })) });
const TAGS: Product["tags"][number][] = ["new", "best-seller", "featured", "sale"];
const KINDS = ["bottle", "jar", "tube", "dropper", "pump"] as const;
const SPEC_IDEAS = ["Department", "Color", "Hair Color Shade", "Product Line", "Formulation", "Features", "Active Ingredients", "Key Ingredients", "Hair Type", "Skin Type", "Scent", "Volume", "Unit Quantity", "Unit Type", "Body Area", "Package Type", "Period After Opening", "California Prop 65 Warning", "Free from", "Certification", "Target age"];
const TEXTS: [keyof ProductInput, string][] = [["description", "Description"], ["benefits", "Benefits"], ["ingredients", "Ingredients (full list)"], ["how_to_use", "How to use"]];

export default function ProductForm({ initial, isNew, defaultFlat = 5.99, categories }: { initial: ProductInput; isNew: boolean; defaultFlat?: number; categories: { slug: string; name: string }[] }) {
  const [p, setP] = useState<ProductInput>(() => withCore(initial)); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null); const [pending, start] = useTransition(); const [slugTouched, setSlugTouched] = useState(!isNew); const router = useRouter();
  // Safety net: what you type is kept in this browser every second, so a refresh or an error never loses it.
  const DKEY = `vg-product-draft:${initial.id || "new"}`; const base0 = useRef(JSON.stringify(withCore(initial)));
  const [restore, setRestore] = useState<{ at: number; data: ProductInput } | null>(null);
  useEffect(() => { try { const raw = localStorage.getItem(DKEY); if (!raw) return; const j = JSON.parse(raw); if (j?.data && j.at && JSON.stringify(j.data) !== base0.current) setRestore(j); } catch { /* ignore */ } }, [DKEY]);
  useEffect(() => { if (JSON.stringify(p) === base0.current) return; const t = setTimeout(() => { try { localStorage.setItem(DKEY, JSON.stringify({ at: Date.now(), data: p })); } catch { /* storage full: ignore */ } }, 900); return () => clearTimeout(t); }, [p, DKEY]);
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => setP(x => ({ ...x, [k]: v }));
  const variants = p.variants ?? [];
  const [itype, setItype] = useState(() => ITEM_TYPES.find(t => t.type && same(t.type, initial.product_type ?? ""))?.id ?? ""); const [typeTouched, setTypeTouched] = useState(!isNew); const [catTouched, setCatTouched] = useState(!isNew);
  /** Shows only the specifics that fit this item (a cream never shows "Hair Color Shade"). Typed values are kept. */
  const retype = (x: ProductInput, t: ItemType, prev?: ItemType): ProductInput => ({ ...x, specifics: applyItemTypeOnly(x.specifics ?? [], t, CORE.map(c => c[0])).map(r => same(r.name, "Type") && (!r.value.trim() || (prev && same(r.value, prev.type))) ? { ...r, value: t.type } : r) });
  const pickType = (t: ItemType, auto: boolean) => { const prev = itemTypeById(itype); setItype(t.id); setP(x => ({ ...retype(x, t, prev), ...(categories.some(c => c.slug === t.category) && (!auto || !catTouched) ? { category: t.category as Product["category"] } : {}) })); };
  const onName = (v: string) => { set("name", v); if (!slugTouched) set("slug", slugify(v)); if (!typeTouched) { const t = detectItemType(v); if (t && t.id !== itype) pickType(t, true); } };
  const OPTS = [["size", "Size", "100ml"], ["color", "Color / shade", "Natural Black"], ["scent", "Scent / flavor", "Rose"]] as const;
  const vLabel = (v: Pick<ProductVariant, "size" | "color" | "scent">) => [v.size, v.color, v.scent].map(x => (x ?? "").trim()).filter(Boolean).join(" / ");
  const [many, setMany] = useState<{ kind: "size" | "color" | "scent"; text: string }>({ kind: "color", text: "" });
  const addMany = () => { const have = new Set(variants.map(v => (v[many.kind] ?? "").trim().toLowerCase())); const add = [...new Set(many.text.split(/[,\n]/).map(x => x.trim()).filter(Boolean))].filter(x => !have.has(x.toLowerCase()));
    if (!add.length) return; set("variants", [...variants, ...add.map((x, k) => ({ id: `v_${Date.now().toString(36)}${k}`, sku: "", label: x, [many.kind]: x, price: Number(p.price) || 0, stock: 0 }))]); setMany({ ...many, text: "" }); };
  const w0 = splitLbOz(initial.weight_g); const [lb, setLb] = useState(w0.lb ? String(w0.lb) : ""); const [oz, setOz] = useState(w0.oz ? String(w0.oz) : "");
  const setWeight = (nl: string, no: string) => { setLb(nl); setOz(no); set("weight_g", Number(nl) > 0 || Number(no) > 0 ? lbOzToG(Number(nl), Number(no)) : undefined); };
  const mode = p.shipping_mode ?? "flat"; const badge = shippingBadge({ shipping_mode: mode, shipping_flat_price: p.shipping_flat_price, weight_g: p.weight_g }, { freeOver: 0, defaultFlat });
  const numOrU = (v: string) => (v === "" ? undefined : Number(v));
  const setVar = (i: number, patch: Partial<ProductVariant>) => set("variants", variants.map((v, k) => k === i ? { ...v, ...patch, label: vLabel({ ...v, ...patch }) } : v));
  const addVar = () => set("variants", [...variants, { id: `v_${Date.now().toString(36)}`, sku: "", label: "", price: p.price || 0, stock: 0 }]);
  const tiers = p.bulk_tiers ?? [];
  const setTiers = (next: BulkTier[]) => set("bulk_tiers", next.length || initial.bulk_tiers?.length ? next : undefined);
  const specifics = p.specifics ?? [];
  const setSpec = (i: number, patch: Partial<{ name: string; value: string }>) => set("specifics", specifics.map((x, k) => k === i ? { ...x, ...patch } : x));
  const addSpec = (name = "") => set("specifics", [...specifics, { name, value: "" }]);
  const addAllSpecs = () => set("specifics", [...specifics, ...SPEC_ALL.filter(n => !specifics.some(x => x.name.trim().toLowerCase() === n.toLowerCase())).map(name => ({ name, value: "" }))]);
  const eff = syncCore(p); const auto = autoSeo(eff); const effT = (p.seo_title ?? "").trim() || auto.title, effD = (p.seo_description ?? "").trim() || auto.description;
  const fillSeo = () => setP(x => ({ ...x, seo_title: auto.title, seo_description: auto.description, seo_keywords: auto.keywords }));
  const checks: [boolean, string][] = [
    [p.name.trim().split(/\s+/).filter(Boolean).length >= 3, "Product name has 3 or more words (e.g. “Onion Hair Oil 100ml”)"],
    [effT.length >= 30 && effT.length <= 60, "Search title is 30 to 60 characters"],
    [effD.length >= 120 && effD.length <= 160, "Search description is 120 to 160 characters"],
    [new Set([...p.images, ...variants.map(v => v.image ?? "").filter(Boolean)]).size >= 3, "3 or more photos (group photos + each option's own photo all count)"],
    [(p.description ?? "").trim().length >= 150, "Description is 150+ characters"],
    [specifics.filter(x => x.name.trim() && x.value.trim()).length >= 3, "3 or more item specifics (like eBay)"],
    [Boolean(eff.brand?.trim()), "Brand is filled in"],
    [Boolean(p.gtin?.trim()), "Barcode (GTIN/UPC) added. Needed for Google Shopping"],
  ];
  const score = Math.round((checks.filter(c => c[0]).length / checks.length) * 100);
  const r2 = (n: number) => Math.round(n * 100) / 100;
  /** asDraft: saves what you have, hidden, even when the price, photos or bulk prices are not finished. */
  const save = (asDraft = false) => start(async () => {
    setMsg(null); const basePrice = Number(p.price) || 0;
    if (!p.name.trim()) { setMsg({ ok: false, t: "Type the product name first (it is the only thing a draft needs)." }); return; }
    const tierOk = (t: BulkTier) => t.min_qty >= 2 && (t.percent ? t.percent > 0 && t.percent < 100 && basePrice > 0 : t.price > 0 && t.price < basePrice);
    const tiersOut = tiers.filter(t => tierOk(t)).map(t => (t.percent ? { ...t, price: r2(basePrice * (1 - t.percent / 100)) } : t));
    let out: ProductInput = { ...syncCore(p), slug: slugify(p.slug || p.name) }; const notes: string[] = [];
    if (asDraft) {
      const seen = new Set<string>(); const vs = variants.filter(v => { const l = vLabel(v).toLowerCase(); if (!l || seen.has(l)) return false; seen.add(l); return true; });
      if (vs.length < variants.length) notes.push("unfinished options were left out");
      if (tiersOut.length < tiers.length) notes.push("unfinished bulk prices were left out");
      out = { ...out, is_active: false, price: basePrice, variants: vs.length ? vs : undefined, ...(p.bulk_tiers !== undefined ? { bulk_tiers: tiersOut } : {}) };
    } else {
      if (!(basePrice > 0)) { setMsg({ ok: false, t: "Enter the price (or press Save draft to finish it later)." }); return; }
      if (variants.some(v => !vLabel(v))) { setMsg({ ok: false, t: "Every variant needs a size, colour or scent (e.g. 100ml, Natural Black, Rose). Or press Save draft." }); return; }
      if (new Set(variants.map(v => vLabel(v).toLowerCase())).size < variants.length) { setMsg({ ok: false, t: "Two variants have the same options. Change or remove one." }); return; }
      if (tiers.some(t => !tierOk(t))) { setMsg({ ok: false, t: "Each bulk price needs a quantity of 2 or more and either a % off (1-99) or a price lower than the normal price." }); return; }
      if (new Set(tiers.map(t => t.min_qty)).size < tiers.length) { setMsg({ ok: false, t: "Two bulk prices have the same quantity." }); return; }
      out = { ...out, ...(p.bulk_tiers !== undefined ? { bulk_tiers: tiersOut } : {}) };
    }
    const r = await saveProduct(out);
    if (!r.ok) { setMsg({ ok: false, t: `${r.message ?? "Could not save."} Everything you typed is still on this page and kept in this browser.` }); return; }
    try { localStorage.removeItem(DKEY); localStorage.removeItem("vg-product-draft:new"); } catch { /* ignore */ }
    setMsg({ ok: true, t: asDraft ? `Draft saved (hidden from customers)${notes.length ? ", " + notes.join(", ") : ""}. Finish it any time in Products → Hidden.` : "Saved. Changes are live on the website." });
    if (asDraft) setP(x => ({ ...x, is_active: false }));
    if (isNew) router.replace(`/admin/products/${r.id}`); else router.refresh();
  });
  const del = () => { if (!confirm(`Delete “${p.name}” permanently? This cannot be undone. (Tip: you can just turn it off with “Visible on website”.)`)) return; start(async () => { const r = await deleteProduct(p.id); if (r.ok) router.push("/admin/products"); else setMsg({ ok: false, t: r.message ?? "Could not delete." }); }); };
  return (
    <div className="space-y-5">
      {restore && <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"><span><b>Unsaved work found</b> from {new Date(restore.at).toLocaleString()} (kept in this browser).</span><button type="button" className={btn} onClick={() => { setP(withCore(restore.data)); setRestore(null); }}>Restore it</button><button type="button" className={btn2} onClick={() => { try { localStorage.removeItem(DKEY); } catch { /* ignore */ } setRestore(null); }}>Throw it away</button></div>}
      <nav aria-label="Product form sections" className="flex flex-wrap gap-2 text-sm">{([["basics", "1. Title & category"], ["photos", "2. Photos"], ["specifics", "3. Item specifics"], ["details", "4. Description"], ["price", "5. Price & stock"], ["variants", "6. Variants"], ["online", "7. Online price check"], ["shipping", "8. Shipping"], ["seo", "9. Google search (SEO)"]] as const).map(([id, l]) => <a key={id} href={`#sec-${id}`} className="rounded-full border border-forest/20 bg-white px-3 py-1.5 font-medium text-forest hover:bg-forest-100">{l}</a>)}</nav>
      <section id="sec-basics" className={`${card} scroll-mt-4`}><h2 className="mb-4 font-display text-2xl font-semibold text-forest">1. Title &amp; category</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className={lbl} htmlFor="n">Product name *</label><input id="n" className={inp} value={p.name} onChange={e => onName(e.target.value)} /></div>
          <div><label className={lbl} htmlFor="s">URL slug</label><input id="s" className={inp} value={p.slug} onChange={e => { setSlugTouched(true); set("slug", e.target.value); }} /><p className="mt-1 text-xs text-ink/50">/product/{slugify(p.slug || p.name) || "…"}</p></div>
          <div><label className={lbl} htmlFor="c">Category</label><select id="c" className={inp} value={p.category} onChange={e => { setCatTouched(true); set("category", e.target.value as Product["category"]); }}>{[...categories, ...(categories.some(c => c.slug === p.category) ? [] : [{ slug: p.category, name: `${p.category} (not in your category list)` }])].map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select><p className="mt-1 text-xs text-ink/50">Add or rename categories in admin → Categories.</p></div>
          <div className="sm:col-span-2"><label className={lbl} htmlFor="sd">Short description</label><input id="sd" className={inp} value={p.short_description} onChange={e => set("short_description", e.target.value)} /></div>
        </div></section>

      <section id="sec-photos" className={`${card} scroll-mt-4`}><h2 className="mb-1 font-display text-2xl font-semibold text-forest">2. Photos</h2><p className="mb-3 text-sm text-ink/60">First image is the main one. Without photos the site shows a branded placeholder bottle.</p>
        <ImageUploader value={p.images} onChange={v => set("images", v)} folder="products" /></section>

      <section id="sec-specifics" className={`${card} scroll-mt-4`}><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-2xl font-semibold text-forest">3. Item specifics &amp; identifiers</h2><p className="text-sm text-ink/60">Like eBay: the more details, the more buyers (and Google) trust the listing. Shown once on the product page, under “Item specifics”. Brand, Type, Size and Suitable For are typed here only.</p></div></div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><label className={lbl} htmlFor="cond">Condition</label><select id="cond" className={inp} value={p.condition ?? "New"} onChange={e => set("condition", e.target.value)}><option>New</option><option>New – open box</option></select></div>
          <div><label className={lbl} htmlFor="gtin">Barcode (GTIN / UPC / EAN)</label><input id="gtin" className={inp} value={p.gtin ?? ""} onChange={e => set("gtin", e.target.value)} /></div>
          <div><label className={lbl} htmlFor="mpn">MPN (manufacturer part no.)</label><input id="mpn" className={inp} value={p.mpn ?? ""} onChange={e => set("mpn", e.target.value)} /></div>
          <div><label className={lbl} htmlFor="coo">Country of origin</label><input id="coo" className={inp} value={p.country_of_origin ?? ""} onChange={e => set("country_of_origin", e.target.value)} /></div>
          <div><label className={lbl} htmlFor="shelf">Shelf life / expiry</label><input id="shelf" className={inp} value={p.shelf_life ?? ""} onChange={e => set("shelf_life", e.target.value)} placeholder="24 months" /></div>
          <div className="sm:col-span-3"><label className={lbl} htmlFor="dim">Dimensions</label><input id="dim" className={inp} value={p.dimensions ?? ""} onChange={e => set("dimensions", e.target.value)} placeholder="12 × 5 × 5 cm (auto-filled from the package size)" /></div></div>
        <div className="mt-5 rounded-xl border border-gold/40 bg-gold/5 p-3"><label className={lbl} htmlFor="itype">What item is this? (picked from the title, you can change it. Only the boxes that fit are shown, like eBay)</label><select id="itype" className={inp} value={itype} onChange={e => { const t = itemTypeById(e.target.value); setTypeTouched(true); if (t) pickType(t, false); else setItype(""); }}><option value="">Choose: face wash, shampoo, hair colour…</option>{ITEM_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></div>
        <div className="mt-5"><span className={lbl}>Item specifics (type the value next to each name; empty rows are ignored; add your own with “Add specific”)</span>
          {specifics.map((x, i) => <div key={i} className="mb-2 grid gap-2 sm:grid-cols-[1fr_2fr_auto]"><input aria-label="Specific name" className={inp} placeholder="Name (e.g. Skin type)" value={x.name} onChange={e => setSpec(i, { name: e.target.value })} /><input aria-label="Specific value" className={inp} placeholder="Value (e.g. All skin types)" value={x.value} onChange={e => setSpec(i, { value: e.target.value })} /><button type="button" aria-label="Remove" onClick={() => set("specifics", specifics.filter((_, k) => k !== i))} className="p-2 text-red-700"><Trash2 size={18} /></button></div>)}
          <div className="mt-2 flex flex-wrap items-center gap-2"><button type="button" onClick={() => addSpec()} className={`${btn2} flex items-center gap-1`}><Plus size={16} />Add specific</button><button type="button" onClick={addAllSpecs} className={btn2}>Add all eBay fields</button>
            <span className="text-xs text-ink/50">Quick add:</span>{SPEC_IDEAS.filter(n => !specifics.some(x => x.name === n)).map(n => <button key={n} type="button" onClick={() => addSpec(n)} className="rounded-full border border-forest/20 bg-white px-3 py-1 text-xs text-forest hover:bg-forest-100">{n}</button>)}</div></div></section>

      <section id="sec-details" className={`${card} scroll-mt-4`}><h2 className="mb-4 font-display text-2xl font-semibold text-forest">4. Description</h2>
        <div className="grid gap-4">{TEXTS.map(([k, label]) => <div key={k}><label className={lbl} htmlFor={k}>{label}</label><textarea id={k} rows={k === "description" ? 4 : 2} className={inp} value={(p[k] as string) ?? ""} onChange={e => set(k, e.target.value as never)} /></div>)}</div></section>

      <section id="sec-price" className={`${card} scroll-mt-4`}><h2 className="mb-4 font-display text-2xl font-semibold text-forest">5. Price &amp; stock</h2>
        <div className="grid gap-4 sm:grid-cols-4">
          <div><label className={lbl} htmlFor="pr">Price (USD) *</label><input id="pr" type="number" min={0} step="0.01" className={inp} value={p.price} onChange={e => { const v = e.target.value === "" ? ("" as unknown as number) : Number(e.target.value); setP(x => ({ ...x, price: v, bulk_tiers: x.bulk_tiers?.map(t => (t.percent && Number(v) > 0 ? { ...t, price: Math.round(Number(v) * (1 - t.percent / 100) * 100) / 100 } : t)) })); }} /></div>
          <div><label className={lbl} htmlFor="cp">Old price (strikethrough)</label><input id="cp" type="number" min={0} step="0.01" className={inp} value={p.compare_at_price ?? ""} onChange={e => set("compare_at_price", e.target.value ? Number(e.target.value) : undefined)} /></div>
          <div><label className={lbl} htmlFor="st">Stock</label>{variants.length ? <p className="rounded-lg bg-cream-dark px-3 py-2 text-sm">{variants.reduce((s, v) => s + (Number(v.stock) || 0), 0)} <span className="text-ink/50">(from variants)</span></p> : <input id="st" type="number" min={0} step="1" className={inp} value={p.stock} onChange={e => set("stock", Number(e.target.value))} />}</div>
          <div><label className={lbl} htmlFor="sk">SKU</label><input id="sk" className={inp} value={p.sku ?? ""} onChange={e => set("sku", e.target.value)} /></div>
        </div>
        <div className="mt-4"><span className={lbl}>Badges / sections on website</span><div className="flex flex-wrap gap-4">{TAGS.map(t => <label key={t} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-forest" checked={p.tags.includes(t)} onChange={e => set("tags", e.target.checked ? [...p.tags, t] : p.tags.filter(x => x !== t))} />{t === "best-seller" ? "Best seller" : t[0].toUpperCase() + t.slice(1)}</label>)}</div></div>
        <div className="mt-5 rounded-xl border border-gold/40 bg-gold/5 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><span className={lbl}>Bulk savings (optional, like eBay)</span><p className="text-xs text-ink/60">Customers pay less each when they buy more of this product (all options count together). Easiest: type only a <b>% off</b>, e.g. Buy 2 = 5%, Buy 3 = 10%. The price is worked out for you and the website shows “Buy 2 or more: 5% off”. You can also type the price yourself.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setTiers([...tiers, { min_qty: (tiers[tiers.length - 1]?.min_qty ?? 1) + 1, price: 0 }])} disabled={tiers.length >= 6} className={`${btn2} flex items-center gap-1`}><Plus size={16} />Add bulk price</button><button type="button" onClick={() => { const b = Number(p.price) || 0; setTiers([2, 3, 4].map((q, k) => ({ min_qty: q, percent: [5, 10, 15][k], price: Math.round(b * (1 - [5, 10, 15][k] / 100) * 100) / 100 }))); }} disabled={!(Number(p.price) > 0)} title={Number(p.price) > 0 ? "" : "Enter the price first"} className={btn2}>Quick: 5% / 10% / 15%</button></div></div>
          {tiers.map((t, i) => { const base = Number(p.price) || 0; const rr = (n: number) => Math.round(n * 100) / 100; const pctShown = t.percent ?? (base > 0 && t.price > 0 && t.price < base ? Math.round((1 - t.price / base) * 1000) / 10 : ""); const bad = (t.percent ? false : t.price > 0 && base > 0 && t.price >= base) || (Number(t.percent) >= 100);
            const upd = (patch: BulkTier) => setTiers(tiers.map((x, k) => (k === i ? patch : x)));
            return <div key={i} className="mt-2"><div className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]"><div><label className={lbl}>Buy this many or more</label><input type="number" min={2} step="1" className={inp} value={t.min_qty} onChange={e => upd({ ...t, min_qty: Number(e.target.value) })} /></div>
              <div><label className={lbl}>% off each</label><input type="number" min={0} max={95} step="0.5" className={inp} placeholder="e.g. 5" value={pctShown} onChange={e => { const v = Number(e.target.value); if (e.target.value === "") upd({ min_qty: t.min_qty, price: 0 }); else upd({ min_qty: t.min_qty, percent: v, price: base > 0 && v > 0 && v < 100 ? rr(base * (1 - v / 100)) : 0 }); }} /></div>
              <div><label className={lbl}>or price each (USD)</label><input type="number" min={0} step="0.01" className={inp} value={t.price || ""} onChange={e => upd({ min_qty: t.min_qty, price: Number(e.target.value) })} /></div>
              <button type="button" aria-label="Remove bulk price" onClick={() => setTiers(tiers.filter((_, k) => k !== i))} className="p-2 text-red-700"><Trash2 size={18} /></button></div>
              <p className={`mt-1 text-sm ${bad ? "font-semibold text-red-700" : "text-ink/60"}`}>{bad ? "The price must be lower than the normal price (or use a % between 1 and 99)." : !(base > 0) && t.percent ? "Enter the product price above first." : t.price > 0 && t.min_qty >= 2 ? `Website shows: Buy ${t.min_qty} or more → ${typeof pctShown === "number" && pctShown > 0 ? pctShown + "% off, " : ""}$${t.price.toFixed(2)} each` : ""}</p></div>; })}</div></section>

      <section id="sec-variants" className={`${card} scroll-mt-4`}><div className="mb-3 flex items-center justify-between gap-3"><div><h2 className="font-display text-2xl font-semibold text-forest">6. Variants</h2><p className="text-sm text-ink/60">Optional: sizes, shades or scents/flavours of the same product, each with its own price, stock and photo. Put the group photos in section 2; upload each option's single photo here. Customers pick an option and see its photo.</p></div><button type="button" onClick={addVar} className={`${btn2} flex items-center gap-1`}><Plus size={16} />Add variant</button></div>
        <div className="mb-4 flex flex-wrap items-end gap-2 rounded-xl border border-gold/40 bg-gold/5 p-3"><div><label className={lbl} htmlFor="mk">Add many at once</label><select id="mk" className={inp} value={many.kind} onChange={e => setMany({ ...many, kind: e.target.value as typeof many.kind })}>{OPTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="min-w-[14rem] flex-1"><label className={lbl} htmlFor="mt">Names, separated by commas</label><input id="mt" className={inp} placeholder="Natural Black, Dark Brown, Burgundy" value={many.text} onChange={e => setMany({ ...many, text: e.target.value })} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addMany(); } }} /></div>
          <button type="button" onClick={addMany} className={btn2}>Add</button></div>
        {variants.map((v, i) => (<div key={v.id} className="mb-3 rounded-lg border border-forest/10 p-3">
          <p className="mb-2 text-sm font-semibold text-forest">{vLabel(v) || "New variant"}</p>
          <div className="grid gap-2 sm:grid-cols-3">{OPTS.map(([k, l, ph]) => <div key={k}><label className={lbl}>{l}</label><input className={inp} placeholder={ph} value={v[k] ?? ""} onChange={e => setVar(i, { [k]: e.target.value })} /></div>)}</div>
          <div className="mt-3 rounded-lg border border-forest/10 bg-cream p-2"><span className={lbl}>This option&apos;s own photo (shown when the customer picks it; Google counts it too)</span>
            <ImageUploader multiple={false} folder="products" value={v.image ? [v.image] : []} onChange={u => setVar(i, { image: u[0] || undefined })} />
            {p.images.length > 0 && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink/60">Or use one of the group photos above:<select aria-label="Use a group photo for this option" className={`${inp} !w-auto !py-1.5 text-sm`} value={p.images.includes(v.image ?? "") ? (v.image ?? "") : ""} onChange={e => setVar(i, { image: e.target.value || undefined })}><option value="">— none —</option>{p.images.map((u, k) => <option key={u} value={u}>Photo {k + 1}</option>)}</select></div>}</div>
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]">
            <div><label className={lbl}>SKU</label><input className={inp} value={v.sku} onChange={e => setVar(i, { sku: e.target.value })} /></div>
            <div><label className={lbl}>Price</label><input type="number" min={0} step="0.01" className={inp} value={v.price} onChange={e => setVar(i, { price: Number(e.target.value) })} /></div>
            <div><label className={lbl}>Old price</label><input type="number" min={0} step="0.01" className={inp} value={v.compare_at_price ?? ""} onChange={e => setVar(i, { compare_at_price: e.target.value ? Number(e.target.value) : undefined })} /></div>
            <div><label className={lbl}>Stock</label><input type="number" min={0} step="1" className={inp} value={v.stock} onChange={e => setVar(i, { stock: Number(e.target.value) })} /></div>
            <button type="button" aria-label="Remove variant" onClick={() => set("variants", variants.filter((_, k) => k !== i))} className="self-end p-2 text-red-700"><Trash2 size={18} /></button></div></div>))}
        {variants.length === 0 && <p className="text-sm text-ink/50">No variants. The product uses the single price and stock above.</p>}</section>

      <div id="sec-online" className="scroll-mt-4"><PriceCheck name={p.name} brand={eff.brand} size={eff.size} price={Number(p.price)} /></div>

      <section id="sec-shipping" className={`${card} scroll-mt-4`}><h2 className="mb-1 font-display text-2xl font-semibold text-forest">8. Shipping</h2><p className="mb-4 text-sm text-ink/60">Choose how shipping works for this listing, like on eBay. Customers see it on the product page and at checkout.</p>
        <div className="grid gap-3 md:grid-cols-3" role="radiogroup" aria-label="Shipping type">
          {([["free", "Free shipping", "You pay the shipping. Customers see a “Free shipping” badge."], ["flat", "Flat rate", "Customer pays a fixed amount that you set."], ["calculated", "Calculated", "Real USPS / UPS / FedEx price from the weight and box size."]] as const).map(([m, t, d]) =>
            <label key={m} className={`cursor-pointer rounded-xl border-2 p-4 text-sm ${mode === m ? "border-forest bg-forest-100" : "border-forest/15 hover:border-forest/40"}`}><span className="flex items-center gap-2 font-semibold text-forest"><input type="radio" name="shipmode" className="h-4 w-4 accent-forest" checked={mode === m} onChange={() => set("shipping_mode", m)} />{t}</span><span className="mt-1 block text-xs text-ink/60">{d}</span></label>)}</div>
        {mode === "flat" && <div className="mt-4 grid gap-4 sm:grid-cols-2"><div><label className={lbl} htmlFor="sfp">Shipping price, first item (USD)</label><input id="sfp" type="number" min={0} step="0.01" className={inp} value={p.shipping_flat_price ?? ""} placeholder={`${defaultFlat.toFixed(2)} (store default)`} onChange={e => set("shipping_flat_price", numOrU(e.target.value))} /><p className="mt-1 text-xs text-ink/50">Leave empty to use the store default. Type 0 for free.</p></div>
          <div><label className={lbl} htmlFor="sep">Each additional item (USD)</label><input id="sep" type="number" min={0} step="0.01" className={inp} value={p.shipping_extra_price ?? ""} placeholder="0.00" onChange={e => set("shipping_extra_price", numOrU(e.target.value))} /><p className="mt-1 text-xs text-ink/50">When a customer buys several. Empty = no extra charge.</p></div></div>}
        {mode === "free" && <p className="mt-4 rounded-lg bg-cream p-3 text-sm text-ink/70">Free shipping means <b>you</b> pay the carrier. Tip: add part of the shipping cost into the product price.</p>}
        {mode === "calculated" && <p className="mt-4 rounded-lg bg-cream p-3 text-sm text-ink/70">The customer pays the real carrier price for their address. <b>Weight is required.</b> Add the box size below for accurate prices.</p>}
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2"><span className={lbl}>Package weight {mode === "calculated" ? "*" : ""}</span><div className="flex items-center gap-2"><input aria-label="Pounds" type="number" min={0} step="1" className={inp} value={lb} placeholder="0" onChange={e => setWeight(e.target.value, oz)} /><span className="text-sm">lb</span><input aria-label="Ounces" type="number" min={0} step="0.1" className={inp} value={oz} placeholder="0" onChange={e => setWeight(lb, e.target.value)} /><span className="text-sm">oz</span></div>{p.weight_g ? <p className="mt-1 text-xs text-ink/50">= {weightText(p.weight_g)} ({Math.round(p.weight_g)} g)</p> : <p className="mt-1 text-xs text-ink/50">One item, packed, without the shipping box.</p>}</div>
          <div className="sm:col-span-2"><span className={lbl}>Package size, inches (L × W × H)</span><div className="flex items-center gap-2">{(["pkg_length_in", "pkg_width_in", "pkg_height_in"] as const).map((k, i) => <span key={k} className="flex flex-1 items-center gap-2">{i > 0 && <span className="text-ink/40">×</span>}<input aria-label={["Length", "Width", "Height"][i]} type="number" min={0} step="0.1" className={inp} value={p[k] ?? ""} placeholder={["L", "W", "H"][i]} onChange={e => set(k, numOrU(e.target.value))} /></span>)}</div></div>
          <div className="sm:col-span-2"><label className={lbl} htmlFor="hd">Handling time</label><select id="hd" className={inp} value={p.handling_days ?? ""} onChange={e => set("handling_days", e.target.value === "" ? undefined : Number(e.target.value))}><option value="">Store default ({DEFAULT_HANDLING_DAYS} business days)</option><option value={0}>Same day</option><option value={1}>1 business day</option><option value={2}>2 business days</option><option value={3}>3 business days</option><option value={5}>5 business days</option><option value={7}>7 business days</option><option value={10}>10 business days</option></select><p className="mt-1 text-xs text-ink/50">How long you need to pack it and hand it to the carrier.</p></div></div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2"><div><label className={lbl} htmlFor="shi">Shipping note (optional, shown on the product page)</label><textarea id="shi" rows={2} className={inp} value={p.shipping_info ?? ""} onChange={e => set("shipping_info", e.target.value)} /></div><div><label className={lbl} htmlFor="ret">Return note (optional)</label><textarea id="ret" rows={2} className={inp} value={p.return_info ?? ""} onChange={e => set("return_info", e.target.value)} /></div></div>
        <p className="mt-4 text-sm">Customers will see: <span className={`ml-1 rounded-md px-2.5 py-1 text-xs font-semibold ${badge.kind === "free" ? "bg-forest text-onforest" : "bg-cream-dark text-forest"}`}>{badge.text}</span></p></section>

      <section id="sec-seo" className={`${card} scroll-mt-4`}><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-2xl font-semibold text-forest">9. Google search (SEO) &amp; ranking</h2><p className="text-sm text-ink/60">Leave search fields empty and they are written for you automatically when you save.</p></div><button type="button" onClick={fillSeo} className={btn2}>Auto-fill search text</button></div>
        <div className="rounded-xl border border-forest/10 bg-cream p-4"><p className="truncate text-lg text-blue-700">{effT}</p><p className="truncate text-xs text-green-700">{(process.env.NEXT_PUBLIC_SITE_URL || "your-website").replace(/^https?:\/\//, "")} › product › {slugify(p.slug || p.name) || "…"}</p><p className="mt-1 text-sm text-ink/70">{effD}</p></div>
        <label className="mt-3 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-4 w-4 accent-forest" checked={Boolean(p.seo_noindex)} onChange={e => set("seo_noindex", e.target.checked)} />Hide this product from Google (customers can still buy it with the link)</label>
        <div className="mt-4 grid gap-4">
          <div><label className={lbl} htmlFor="seot">Search title <span className="font-normal normal-case">({(p.seo_title ?? "").length}/60)</span></label><input id="seot" className={inp} maxLength={90} value={p.seo_title ?? ""} onChange={e => set("seo_title", e.target.value)} placeholder={auto.title} /></div>
          <div><label className={lbl} htmlFor="sdsc">Search description <span className="font-normal normal-case">({(p.seo_description ?? "").length}/160)</span></label><textarea id="sdsc" rows={2} maxLength={300} className={inp} value={p.seo_description ?? ""} onChange={e => set("seo_description", e.target.value)} placeholder={auto.description} /></div>
          <div><label className={lbl} htmlFor="skw">Keywords (separate with commas)</label><input id="skw" className={inp} value={p.seo_keywords ?? ""} onChange={e => set("seo_keywords", e.target.value)} placeholder={auto.keywords} /></div></div>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div><div className="mb-2 flex items-center gap-3"><div className="h-2.5 flex-1 overflow-hidden rounded-full bg-forest/10"><div className={`h-full ${score >= 75 ? "bg-green-600" : score >= 50 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${score}%` }} /></div><b className="text-forest">{score}%</b></div>
            <ul className="space-y-1 text-sm">{checks.map(([ok, t]) => <li key={t} className={ok ? "text-green-700" : "text-ink/60"}>{ok ? "✓" : "○"} {t}</li>)}</ul></div>
          <div><label className={lbl} htmlFor="rank">Show higher in the shop</label><select id="rank" className={inp} value={p.sort_priority ?? 0} onChange={e => set("sort_priority", Number(e.target.value))}><option value={0}>Normal (newest first)</option><option value={10}>Boosted (above normal products)</option><option value={100}>Top (first on shop &amp; homepage lists)</option></select>
            <p className="mt-2 text-xs text-ink/50">Use “Top” for the products you want to sell fastest. You can also tick the “Best seller”, “New” or “Sale” badges above so it appears in those homepage sections.</p></div></div></section>

      <details className={card}><summary className="cursor-pointer font-semibold text-forest">Placeholder look (only used when there are no photos)</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-3"><div><label className={lbl}>Shape</label><select className={inp} value={p.visual.kind} onChange={e => set("visual", { ...p.visual, kind: e.target.value as Product["visual"]["kind"] })}>{KINDS.map(k => <option key={k}>{k}</option>)}</select></div>
          <div><label className={lbl}>Label on pack</label><input className={inp} value={p.visual.label} onChange={e => set("visual", { ...p.visual, label: e.target.value })} /></div>
          <div><label className={lbl}>Color</label><input type="color" className="h-10 w-full rounded-lg border border-forest/20" value={p.visual.color} onChange={e => set("visual", { ...p.visual, color: e.target.value })} /></div></div></details>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-forest/10 bg-cream/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-4 w-4 accent-forest" checked={p.is_active} onChange={e => set("is_active", e.target.checked)} />Visible on website</label>
        <button type="button" onClick={() => save(false)} disabled={pending} className={btn}>{pending ? "Saving…" : isNew ? "Create product" : "Save changes"}</button>{isNew && <button type="button" onClick={() => save(true)} disabled={pending} className={btn2}>Save draft</button>}
        {!isNew && <button type="button" onClick={del} disabled={pending} className={btnDanger}>Delete</button>}
        {msg && <p role="status" className={`text-sm font-medium ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.ok ? "✓ " : "⚠ "}{msg.t}</p>}
      </div>
    </div>
  );
}
