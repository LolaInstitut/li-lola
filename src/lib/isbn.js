// Подаци о књизи преко ISBN-а, из отворене базе Open Library (без налога и кључа).

const LANGUAGES = {
  eng: "Engleski", ger: "Nemački", rus: "Ruski", srp: "Srpski", scr: "Srpsko-hrvatski", scc: "Srpsko-hrvatski",
  hrv: "Hrvatski", bos: "Bosanski", rum: "Rumunski", fre: "Francuski", ita: "Italijanski", spa: "Španski",
  cze: "Češki", slo: "Slovački", hun: "Mađarski", pol: "Poljski", por: "Portugalski", dut: "Holandski",
  dan: "Danski", fin: "Finski", gre: "Grčki", tur: "Turski", ukr: "Ukrajinski", chi: "Kineski", kor: "Korejski",
};

export const cleanIsbn = (value) => String(value || "").toUpperCase().replace(/[^0-9X]/g, "");

export function isValidIsbn(value) {
  const s = cleanIsbn(value);
  if (/^\d{9}[\dX]$/.test(s))
    return [...s].reduce((sum, c, i) => sum + (c === "X" ? 10 : Number(c)) * (10 - i), 0) % 11 === 0;
  if (/^97[89]\d{10}$/.test(s)) return [...s].reduce((sum, c, i) => sum + Number(c) * (i % 2 ? 3 : 1), 0) % 10 === 0;
  return false;
}

// ISBN-10 и ISBN-13 исте књиге дају исти кључ.
export function isbnKey(value) {
  const s = cleanIsbn(value);
  if (s.length === 13 && s.startsWith("978")) return s.slice(3, 12);
  return s.length === 10 ? s.slice(0, 9) : s;
}

export function parseBook(d) {
  const text = (v) => String((Array.isArray(v) ? v[0] : v) || "").trim();
  return {
    title: text(d.title),
    subtitle: text(d.subtitle),
    authors: (d.authors || []).map((a) => text(a.name)).filter(Boolean),
    publisher: text(d.publishers),
    placeOfPublication: text(d.publish_places),
    year: (text(d.publish_date).match(/\b(1[5-9]|20)\d{2}\b/) || [""])[0],
    numberOfPages: text(d.number_of_pages),
    language: LANGUAGES[text(d.languages?.[0]?.key).split("/").pop()] || "",
  };
}

// Враћа null ако књиге нема у бази.
export async function lookupIsbn(value) {
  const key = `ISBN:${cleanIsbn(value)}`;
  const res = await fetch(`https://openlibrary.org/api/books?bibkeys=${key}&jscmd=details&format=json`);
  if (!res.ok) throw new Error(`Open Library ${res.status}`);
  const details = (await res.json())[key]?.details;
  return details?.title ? parseBook(details) : null;
}
