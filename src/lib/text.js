// Подаци су у бази на латиници, а интерфејс је на ћирилици.
// Овде су пресловљавање за приказ и поређење без обзира на писмо и квачице.

const DIGRAPHS = { nj: "њ", lj: "љ", dž: "џ" };
const LATIN = "abvgdđežzijklmnoprstćufhcčš";
const CYRILLIC = "абвгдђежзијклмнопрстћуфхцчш";
const TO_CYR = Object.fromEntries([...LATIN].map((c, i) => [c, [...CYRILLIC][i]]));

const TO_LATIN = {
  ...Object.fromEntries([...CYRILLIC].map((c, i) => [c, [...LATIN][i]])),
  њ: "nj", љ: "lj", џ: "dz",
  // руска слова која не постоје у српској азбуци
  й: "j", ы: "y", э: "e", я: "ja", ю: "ju", щ: "sc", ь: "", ъ: "", ё: "e",
};

export function toCyr(value) {
  return String(value ?? "")
    .replace(/nj|lj|dž/gi, (m) => {
      const c = DIGRAPHS[m.toLowerCase()];
      return m[0] === m[0].toLowerCase() ? c : c.toUpperCase();
    })
    .replace(/[a-zđžćčš]/gi, (c) => {
      const r = TO_CYR[c.toLowerCase()];
      if (!r) return c;
      return c === c.toLowerCase() ? r : r.toUpperCase();
    });
}

// „Лазаревић“, „Lazarević“ и „lazarevic“ дају исти резултат.
export function fold(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[а-џ]/g, (c) => TO_LATIN[c] ?? c)
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

export function plural(n, one, few, many) {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return one;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
  return many;
}
