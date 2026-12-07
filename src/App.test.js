import { fold, plural, toCyr } from "./lib/text";
import { isbnKey, isValidIsbn, parseBook } from "./lib/isbn";
import { canon, groupOf, LANGUAGES, nextInventoryNumber, sortBooks, tagsOf, typeOf } from "./lib/catalog";

test("претрага не зависи од писма и квачица", () => {
  expect(fold("Лазаревић")).toBe(fold("lazarevic"));
  expect(fold("Đorđe")).toBe(fold("Ђорђе"));
  expect(fold("Njegoš")).toBe(fold("Његош"));
});

test("пресловљавање за приказ", () => {
  expect(toCyr("Knjiga")).toBe("Књига");
  expect(toCyr("Udžbenik")).toBe("Уџбеник");
  expect(toCyr("Kancelarija 5")).toBe("Канцеларија 5");
});

test("стари записи се своде на исте вредности", () => {
  expect(canon(LANGUAGES, "Nemacki")).toBe("Nemački");
  expect(canon(LANGUAGES, "Sprsko-hrvatski")).toBe("Srpsko-hrvatski");
  expect(typeOf({ publicationType: "Prirucnik" })).toBe("Priručnik");
  expect(groupOf({ publicationType: "Dokument" })).toBe("ostalo");
  expect(tagsOf({ tag: "elektrotehnika, PLC" })).toEqual(["Elektrotehnika", "PLC"]);
});

test("инвентарски број се пореди као број", () => {
  expect(nextInventoryNumber([{ inventoryNumber: "99" }, { inventoryNumber: "212" }])).toBe("213");
  expect(nextInventoryNumber([])).toBe("171");
});

test("сортирање и множина", () => {
  expect(sortBooks([{ title: "Б" }, { title: "a" }, { title: "68000" }]).map((b) => b.title)).toEqual(["68000", "a", "Б"]);
  expect([1, 3, 12, 64].map((n) => plural(n, "a", "b", "c"))).toEqual(["a", "b", "c", "b"]);
});

test("ISBN", () => {
  expect(["0-07-035367-0", "978-0-13-110362-7", "080442957X"].every(isValidIsbn)).toBe(true);
  expect(["0-07-035367-1", "9780131103628", "", "123"].some(isValidIsbn)).toBe(false);
  expect(isbnKey("0131103628")).toBe(isbnKey("978-0-13-110362-7"));
  expect(parseBook({ title: "T", publish_date: "March 5, 1988", publishers: ["P"], languages: [{ key: "/languages/ger" }] })).toMatchObject({
    year: "1988", publisher: "P", language: "Nemački", authors: [],
  });
});
