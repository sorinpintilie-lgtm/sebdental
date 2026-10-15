// Validates data/store-products.generated.json against the product contract.
// Usage: node scripts/validate_products.mjs
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const P = JSON.parse(fs.readFileSync(path.join(root, "data/store-products.generated.json"), "utf8"));
const CATS = ["Freze diamantate", "Freze carbid", "Freze chirurgie", "Freze CAD/CAM", "Discuri",
  "Lustruire și polipanți", "Perii și profilaxie", "Mandrine și accesorii", "Altele"];
const APPS = ["Cabinet", "Laborator", "Chirurgie", "CAD/CAM", "Finisare", "Lustruire", "Protetică", "Tăiere", "Ajustare", "Profilaxie"];
const SHANKS = ["FG", "RA", "HP", "UM", "CAD/CAM", "Accesoriu"];
const norm = (s) => String(s).replace(/[\s.\-]/g, "").toUpperCase();
const dup = (arr) => arr.filter((x, i) => arr.indexOf(x) !== i);
const errors = [];
const e = (m) => errors.push(m);

const ids = P.map((p) => p.id), slugs = P.map((p) => p.slug), keys = P.map((p) => p.brand + "|" + norm(p.sku));
if (dup(ids).length) e("duplicate ids: " + dup(ids).slice(0, 5));
if (dup(slugs).length) e("duplicate slugs: " + dup(slugs).slice(0, 5));
if (dup(keys).length) e("duplicate brand+SKU: " + dup(keys).slice(0, 5));
const german = /[äöüßÄÖÜ]|\b(und|mit|für|fuer|Fräser|Fraeser|Schleifer|Bürste|Buerste|Hartmetall|Kugel|Flamme|Kegel|Zylinder|Scheibe|Polierer|Präparation|Diamanten|Instrumente|Hülse|Mandrell|Ziegenhaar|Schaft)\b/i;
let noImg = 0;
for (const p of P) {
  for (const k of ["name", "sku", "shape", "material", "category", "brand", "grit", "shank", "slug"]) {
    if (p[k] === null || p[k] === undefined || p[k] === "") e(`${p.id}: empty ${k}`);
  }
  if (!CATS.includes(p.category)) e(`${p.id}: bad category ${p.category}`);
  if (!SHANKS.includes(p.shank)) e(`${p.id}: bad shank ${p.shank}`);
  if (!Array.isArray(p.application) || !p.application.length || p.application.some((a) => !APPS.includes(a))) e(`${p.id}: bad application`);
  if (p.rating !== null || p.reviewCount !== 0) e(`${p.id}: rating/review not reset`);
  if (!(p.priceLei === null || typeof p.priceLei === "number")) e(`${p.id}: bad price`);
  if (!Array.isArray(p.bulletsShort) || p.bulletsShort.length < 2 || p.bulletsShort.length > 4) e(`${p.id}: bullets count`);
  if (german.test(p.name)) e(`${p.id}: German in name: ${p.name}`);
  if (/\d{3} \d{3} \d{3}/.test(p.name)) e(`${p.id}: code in name: ${p.name}`);
  if (/[A-ZĂÂÎȘȚ]{5,}/.test(p.name.replace(/CAD\/CAM|ACURATA|NEM|RRX|FOX|LGQ|LSQ|XNE|FNE|RQF|SGF|KGF|KNF|NEQ|MAX/g, ""))) e(`${p.id}: SHOUTING name: ${p.name}`);
  const bad = [...p.bulletsShort, ...Object.keys(p.specs)].find((x) => /Imagine oficial|Potrivire imagine|Tip cod|Catalog sursă|Cataloage disponibile|^Sursă$|Număr variante|Familie variantă|Produktdetails|Placeholder/.test(x));
  if (bad) e(`${p.id}: pipeline noise: ${bad}`);
  if (p.image) {
    const f = path.join(root, "public", decodeURI(p.image));
    if (!fs.existsSync(f)) e(`${p.id}: image missing on disk ${p.image}`);
  } else noImg++;
}
// diamond grit table (ISO group 4, corrected mapping) and allowed grit values
const DIA = { "48": ["Ultrafină", "Alb"], "49": ["Ultrafină", "Alb"], "50": ["Extrafină", "Galben"], "51": ["Fină", "Roșu"],
  "52": ["Medie", "Albastru / fără inel"], "53": ["Grosieră", "Verde"], "54": ["Super grosieră", "Negru"] };
const GRITS = ["Ultrafină", "Extrafină", "Fină", "Medie", "Grosieră", "Super grosieră", "Nu se aplică"];
const unknownGrit = [];
for (const p of P) {
  const g = p.sku.split(" ");
  const isBurDiamond = p.material === "Diamant" && ["Freze diamantate", "Discuri", "Freze chirurgie"].includes(p.category);
  if (isBurDiamond && g.length === 5 && /^\d{3}$/.test(g[3]) && DIA[g[3].slice(0, 2)]) {
    const [grit, ring] = DIA[g[3].slice(0, 2)];
    if (p.grit !== grit) e(`${p.id} ${p.sku}: diamond grit ${p.grit} != ${grit}`);
    if (g[3].endsWith("4") && p.colorCode !== ring) e(`${p.id} ${p.sku}: diamond ring ${p.colorCode} != ${ring}`);
  }
  const cutLike = /^(Dantură|Burghiu|Freză|\d+ tăiș)/.test(p.grit);
  if (!GRITS.includes(p.grit) && !cutLike) unknownGrit.push(`${p.sku}=${p.grit}`);
  if (p.image && !p.imageSource) e(`${p.id}: image without imageSource`);
  if (p.name.length > 62) e(`${p.id}: name too long (${p.name.length})`);
  if (!p.familyId || !p.familyName) e(`${p.id}: missing familyId/familyName`);
}
// family variant uniqueness: (shank, grit, diameterMm, lengthLabel) unique inside a family; one brand per family
const fam = new Map();
for (const p of P) {
  if (!fam.has(p.familyId)) fam.set(p.familyId, []);
  fam.get(p.familyId).push(p);
}
for (const [id, mem] of fam) {
  const t = mem.map((p) => JSON.stringify([p.shank, p.grit, p.diameterMm, p.lengthLabel ?? null]));
  if (dup(t).length) e(`family ${id}: identical variants ${dup(t)[0]} (${mem.map((p) => p.sku).join(", ")})`);
  if (new Set(mem.map((p) => p.brand)).size > 1) e(`family ${id}: mixes brands`);
  if (new Set(mem.map((p) => p.material)).size > 1) e(`family ${id}: mixes materials`);
  if (new Set(mem.map((p) => p.shape)).size > 1) e(`family ${id}: mixes shapes`);
}
const priced = P.filter((p) => p.priceLei !== null).length;
console.log(`products=${P.length} uniqueIds=${new Set(ids).size} uniqueSlugs=${new Set(slugs).size} uniqueBrandSku=${new Set(keys).size} uniqueNormSku=${new Set(P.map((p) => norm(p.sku))).size}`);
console.log(`priced=${priced} onRequest=${P.length - priced} withImage=${P.length - noImg} noImage=${noImg}`);
console.log(`families=${fam.size} gritNotInAllowedList=${unknownGrit.length}${unknownGrit.length ? " (" + unknownGrit.slice(0, 12).join("; ") + ")" : ""}`);
console.log(errors.length ? `ERRORS (${errors.length}):\n` + errors.slice(0, 40).join("\n") : "OK: all checks passed");
process.exit(errors.length ? 1 : 0);
