import { authorsOf, editorsOf, isThesis, label, languageOf, mediaOf, rentalPlace, reviewersOf, tagLabel, tagsOf, typeOf, yearOf } from "./catalog";
import { allRentals, copiesOf, dueDate, withPeople } from "./rentals";
import { toCyr } from "./text";

const joined = (list) => list.join("; ");
const number = (v) => (/^\d{1,9}$/.test(String(v ?? "").trim()) ? Number(v) : v);

const BOOK_COLUMNS = [
  ["Инв. број", 10, (b) => number(b.inventoryNumber)],
  ["Сигнатура", 12, (b) => b.signature],
  ["Наслов", 50, (b) => b.title],
  ["Поднаслов", 30, (b) => b.subtitle],
  ["Аутори", 34, (b) => joined(authorsOf(b))],
  ["Тип", 16, (b) => label(typeOf(b))],
  ["Врста књиге", 14, (b) => b.bookType && label(b.bookType)],
  ["Област и тагови", 22, (b) => joined(tagsOf(b).map(tagLabel))],
  ["Језик", 14, (b) => label(languageOf(b))],
  ["Порекло", 10, (b) => b.domaciStrani && label(b.domaciStrani)],
  ["Издавач", 28, (b) => b.publisher],
  ["Година", 8, (b) => number(yearOf(b))],
  ["Место издања", 20, (b) => b.placeOfPublication],
  ["Штампарија", 20, (b) => b.placeOfPrint],
  ["Тираж", 8, (b) => number(b.numberOfPrint)],
  ["ISBN", 18, (b) => b.ISBN],
  ["CIP", 16, (b) => b.CIP],
  ["Број страна", 11, (b) => number(b.numberOfPages)],
  ["Медиј", 20, (b) => label(mediaOf(b))],
  ["Канцеларија", 16, (b) => b.cabinet && toCyr(b.cabinet)],
  ["Полица", 8, (b) => b.shelf],
  ["Ред", 6, (b) => number(b.row)],
  ["Примерака", 10, (b) => copiesOf(b)],
  ["Издато", 8, (b, rented) => rented.get(b.id) || 0],
  ["Уредници", 28, (b) => joined(editorsOf(b))],
  ["Рецензенти", 28, (b) => (isThesis(typeOf(b)) ? "" : joined(reviewersOf(b)))],
  ["Ментори", 24, (b) => (isThesis(typeOf(b)) ? joined(reviewersOf(b)) : "")],
  ["Факултет", 24, (b) => b.faculty],
  ["Датум одбране", 14, (b) => b.defenseDate],
  ["Конференција", 28, (b) => b.conferenceName],
  ["Конференција од", 15, (b) => b.conferenceStartDate],
  ["Конференција до", 15, (b) => b.conferenceEndDate],
  ["Организатор", 20, (b) => b.organizer],
  ["Земља", 14, (b) => b.conferenceCountry],
  ["Адреса", 30, (b) => b.URL],
  ["Опис", 40, (b) => b.description],
  ["Ознака у бази", 24, (b) => b.id],
];

const RENTAL_COLUMNS = [
  ["Књига", 50, (r) => r.bookTitle],
  ["Корисник", 26, (r) => r.person],
  ["Узета", 12, (r) => r.rentalDate?.toDate?.()],
  ["Рок", 12, (r) => dueDate(r)],
  ["Локација", 24, (r) => rentalPlace(r)],
];

// Excel не прима више од 32.767 знакова у једној ћелији.
function cell(value) {
  if (value === undefined || value === null || value === "") return null;
  if (value instanceof Date) return { value, type: Date, format: "dd.mm.yyyy" };
  if (typeof value === "number") return { value, type: Number };
  return { value: String(value).slice(0, 32000), type: String };
}

export const toRows = (columns, items, extra) => [
  columns.map(([title]) => ({ value: title, type: String, fontWeight: "bold" })),
  ...items.map((item) => columns.map(([, , get]) => cell(get(item, extra)))),
];

const sheet = (name, columns, items, extra) => ({
  sheet: name,
  data: toRows(columns, items, extra),
  columns: columns.map(([, width]) => ({ width })),
  stickyRowsCount: 1,
});

export async function exportCatalog(books) {
  const [{ default: writeExcelFile }, all] = await Promise.all([
    import("write-excel-file/universal-single-thread"),
    allRentals().then(withPeople),
  ]);
  const ids = new Set(books.map((b) => b.id));
  const rentals = all.filter((r) => ids.has(r.bookId));
  const rented = new Map();
  rentals.forEach((r) => rented.set(r.bookId, (rented.get(r.bookId) || 0) + 1));

  const blob = await writeExcelFile([
    sheet("Каталог", BOOK_COLUMNS, books, rented),
    sheet("Активне позајмице", RENTAL_COLUMNS, rentals),
  ]).toBlob();

  const now = new Date();
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  const link = document.createElement("a");
  link.href = window.URL.createObjectURL(blob);
  link.download = `biblioteka-${day}.xlsx`;
  link.click();
  setTimeout(() => window.URL.revokeObjectURL(link.href), 10000);
}
