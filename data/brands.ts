import type { Brand } from "@/lib/types";

// Editorial info per manufacturer. Which brands are shown is decided by the
// catalog itself (lib/catalog.ts): a brand appears only when it has products.
export const brandInfo: Brand[] = [
  { id: "b1", slug: "komet", name: "Komet", origin: "Germania", short: "Instrumente rotative pentru cabinet și laborator, de la preparare la finisare." },
  { id: "b2", slug: "nti", name: "NTI", origin: "Germania", short: "Freze diamantate și carbid pentru laborator și cabinet." },
  { id: "b3", slug: "acurata", name: "ACURATA", origin: "Germania", short: "Diamante, freze carbid, discuri și perii pentru cabinet și laborator." },
  { id: "b4", slug: "edenta", name: "Edenta", origin: "Elveția", short: "Polipanți, discuri diamantate și freze CAD/CAM." },
  { id: "b5", slug: "meisinger", name: "Meisinger", origin: "Germania", short: "Freze pentru chirurgie și laborator." },
  { id: "b6", slug: "busch", name: "Busch", origin: "Germania", short: "Freze carbid și diamantate pentru laborator." },
  { id: "b7", slug: "horico", name: "Horico", origin: "Germania", short: "Diamante și discuri pentru cabinet și laborator." },
  { id: "b8", slug: "kavo", name: "KaVo", origin: "Germania", short: "Instrumente pentru cabinet." },
  { id: "b9", slug: "prima", name: "Prima Dental", origin: "Marea Britanie", short: "Freze pentru cabinet." },
];
