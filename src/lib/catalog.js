import { fold, toCyr } from "./text";

// Вредности се у базу уписују на латиници, као и до сада.
export const THESES = ["Doktorske disertacije", "Magistarski radovi", "Diplomski radovi"];
export const PUBLICATION_TYPES = [
  "Knjiga", "Monografija", "Udžbenik", "Priručnik", "Rečnik", "LOLA INSTITUT",
  "Časopis", "Konferencije", "Dokument", ...THESES, "Ostalo",
];
export const LANGUAGES = [
  "Srpski", "Engleski", "Nemački", "Ruski", "Srpsko-hrvatski", "Rumunski",
  "Bosanski", "Crnogorski", "Češki", "Danski", "Finski", "Francuski", "Grčki",
  "Holandski", "Hrvatski", "Italijanski", "Kineski", "Korejski", "Mađarski",
  "Poljski", "Portugalski", "Slovački", "Španski", "Turski", "Ukrajinski",
];
export const AREAS = ["IT", "Mašinstvo", "Elektrotehnika", "Robotika", "Cad/Cam", "IAMA"];
export const MEDIA_TYPES = ["Štampana publikacija", "E publikacija", "Audio publikacija", "URL"];
export const CABINETS = ["Biblioteka", ...Array.from({ length: 40 }, (_, i) => `Kancelarija ${i + 1}`)];
export const SHELVES = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

// Стари записи садрже и „Nemacki“, „Prirucnik“, „Sprsko-hrvatski“...
const ALIASES = {
  "sprsko-hrvatski": "Srpsko-hrvatski",
  "konferencije - proceedings": "Konferencije",
  "e-publikacija": "E publikacija",
};
export function canon(list, value) {
  if (!value) return "";
  const key = fold(value).trim();
  return ALIASES[key] || list.find((x) => fold(x) === key) || value;
}

const LABELS = { IT: "ИТ", URL: "URL", "Cad/Cam": "CAD/CAM", "E publikacija": "Е-публикација" };
export const label = (value) => LABELS[value] || toCyr(value);

const toList = (v) =>
  (Array.isArray(v) ? v : v ? [v] : []).map((x) => String(x ?? "").trim()).filter(Boolean);

export const authorsOf = (b) => toList(b.authors);
export const editorsOf = (b) => toList(b.editors);
export const reviewersOf = (b) => toList(b.reviewers);
export const typeOf = (b) => canon(PUBLICATION_TYPES, b.publicationType);
export const languageOf = (b) => canon(LANGUAGES, b.language);
export const mediaOf = (b) => canon(MEDIA_TYPES, b.mediaType);
export const tagsOf = (b) =>
  toList(b.tag)
    .flatMap((t) => t.split(/[,;]/))
    .map((t) => canon(AREAS, t.trim()))
    .filter(Boolean);
// Област је позната вредност; остали тагови се приказују како су унети.
export const tagLabel = (t) => (AREAS.includes(t) ? label(t) : t);
export const yearOf = (b) => String(b.yearOfPublication || "").slice(0, 4);

export const isThesis = (type) => THESES.includes(type);

export const GROUPS = [
  { id: "knjige", label: "Књиге", types: ["Knjiga", "Monografija", "Udžbenik", "Rečnik"] },
  { id: "prirucnici", label: "Приручници", types: ["Priručnik"] },
  { id: "lola", label: "ЛОЛА институт", types: ["LOLA INSTITUT"] },
  { id: "zbornici", label: "Зборници", types: ["Konferencije"] },
  { id: "casopisi", label: "Часописи", types: ["Časopis"] },
  { id: "radovi", label: "Академски радови", types: THESES },
  { id: "ostalo", label: "Остало", types: [] },
];
export const groupOf = (b) =>
  (GROUPS.find((g) => g.types.includes(typeOf(b))) || GROUPS[GROUPS.length - 1]).id;

export function letterOf(b) {
  const c = (fold(b.title).trim()[0] || "").toUpperCase();
  return /[A-Z]/.test(c) ? c : "#";
}

export function sortBooks(books) {
  return [...books].sort((a, b) => {
    const la = letterOf(a);
    const lb = letterOf(b);
    if (la !== lb) return la < lb ? -1 : 1;
    return fold(a.title).localeCompare(fold(b.title), "en", { numeric: true });
  });
}

// Инвентарски бројеви су у бази текст, па „99“ долази после „170“.
// Зато се највећи тражи као број, а не сортирањем у упиту.
export function nextInventoryNumber(books) {
  const max = books.reduce((m, b) => {
    const n = parseInt(b.inventoryNumber, 10);
    return n > m ? n : m;
  }, 170);
  return String(max + 1);
}

export function rentalPlace(r) {
  if (r.isOutside) return "Изнета ван зграде";
  return r.officeNumber ? `Канцеларија ${r.officeNumber}` : "Локација није унета";
}
