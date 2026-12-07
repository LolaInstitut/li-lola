import React, { useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { errorText, useAuth } from "../../lib/auth";
import { useBooks } from "../../lib/books";
import { freeCopies, useRentedCounts } from "../../lib/rentals";
import { exportCatalog } from "../../lib/excel";
import { deleteBook } from "../../lib/requests";
import { fold, plural } from "../../lib/text";
import {
  authorsOf, groupOf, GROUPS, label, languageOf, letterOf, mediaOf,
  sortBooks, tagLabel, tagsOf, typeOf,
} from "../../lib/catalog";
import { Confirm, Loader, Message } from "../Layout/ui";

const STEP = 20;
const LETTERS = [..."#ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const one = (v) => (v ? [v] : []);

// Филтери у левој колони. Вредности се читају из самих записа.
const FACETS = [
  {
    key: "dostupnost",
    title: "Статус",
    values: (b, rented) => (rented ? [freeCopies(b, rented.get(b.id) || 0) ? "slobodna" : "izdata"] : []),
    text: (v) => (v === "slobodna" ? "На полици" : "Издата"),
  },
  { key: "podtip", title: "Врста", values: (b) => one(typeOf(b)), needsGroup: true },
  { key: "jezik", title: "Језик", values: (b) => one(languageOf(b)) },
  { key: "oblast", title: "Област", values: tagsOf, text: tagLabel },
  { key: "poreklo", title: "Порекло", values: (b) => one(b.domaciStrani) },
  { key: "medij", title: "Медиј", values: (b) => one(mediaOf(b)) },
];

function Home() {
  const { user, isAdmin } = useAuth();
  const { books, error, reload } = useBooks();
  const rented = useRentedCounts(user);
  const { search } = useLocation();
  const [params, setParams] = useSearchParams();
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState(null);

  // Избор се чува у адреси, па остаје исти после повратка са књиге.
  const get = (key) => params.get(key) || "";
  const set = (changes) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("n");
        Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
        return next;
      },
      { replace: true }
    );

  const q = get("q");
  const group = get("tip");
  const letter = get("slovo");
  const limit = Number(get("n")) || STEP;

  const sorted = useMemo(() => sortBooks(books || []), [books]);

  const matches = (book, skip) => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    const text = fold([book.title, book.subtitle, ...authorsOf(book)].join(" "));
    return (
      words.every((w) => text.includes(w)) &&
      (skip === "tip" || !group || groupOf(book) === group) &&
      (skip === "slovo" || !letter || letterOf(book) === letter) &&
      FACETS.every((f) => f.key === skip || !get(f.key) || f.values(book, rented).includes(get(f.key)))
    );
  };

  const results = sorted.filter((b) => matches(b));
  const shown = results.slice(0, limit);
  const left = results.length - shown.length;

  const byGroup = sorted.filter((b) => matches(b, "tip"));
  const tabs = [
    { id: "", label: "Све", count: byGroup.length },
    ...GROUPS.map((g) => ({ ...g, count: byGroup.filter((b) => groupOf(b) === g.id).length })),
  ];
  const usedLetters = new Set(sorted.filter((b) => matches(b, "slovo")).map(letterOf));

  const facets = FACETS.map((f) => {
    const pool = sorted.filter((b) => matches(b, f.key));
    const counts = new Map();
    pool.forEach((b) => f.values(b, rented).forEach((v) => counts.set(v, (counts.get(v) || 0) + 1)));
    const selected = get(f.key);
    if (selected && !counts.has(selected)) counts.set(selected, 0);
    const options = [...counts].sort((a, b) => b[1] - a[1]);
    return { ...f, pool, selected, options };
  }).filter((f) => f.selected || (f.options.length > 1 && (!f.needsGroup || group)));

  const sections = [];
  shown.forEach((b) => {
    const l = letterOf(b);
    const last = sections[sections.length - 1];
    if (last && last.letter === l) last.books.push(b);
    else sections.push({ letter: l, books: [b] });
  });

  const hasFilters = [...params.keys()].some((k) => k !== "n");

  // Извози све приказане резултате; без филтера је то цео каталог.
  const handleExport = async () => {
    setExporting(true);
    setMessage(null);
    try {
      await exportCatalog(results);
    } catch (e) {
      console.error(e);
      setMessage({ type: "error", text: errorText(e, "Excel датотека није направљена. Покушајте поново.") });
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteBook(toDelete.id, user);
      setMessage({ type: "ok", text: `Публикација „${toDelete.title}“ је обрисана.` });
      await reload();
    } catch (e) {
      console.error(e);
      setMessage({ type: "error", text: errorText(e, "Публикација није обрисана. Покушајте поново.") });
    } finally {
      setBusy(false);
      setToDelete(null);
    }
  };

  return (
    <div className="content content--catalog">
      <label className="search">
        <Search size={22} strokeWidth={1.5} aria-hidden="true" />
        <input
          type="search"
          value={q}
          onChange={(e) => set({ q: e.target.value })}
          placeholder="Наслов или аутор"
          aria-label="Претрага по наслову или аутору"
        />
      </label>

      <div className="tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={t.id === group ? "tab is-active" : "tab"}
            aria-pressed={t.id === group}
            onClick={() => set({ tip: t.id, podtip: "", poreklo: "" })}
          >
            {t.label} {books && <span>{t.count}</span>}
          </button>
        ))}
      </div>

      {message && <Message type={message.type}>{message.text}</Message>}

      {!books && !error && <Loader />}
      {error && (
        <div className="empty">
          <h2>Каталог није учитан</h2>
          <p>Проверите везу са интернетом па покушајте поново.</p>
          <button type="button" className="btn" onClick={reload}>
            Учитај поново
          </button>
        </div>
      )}

      {books && !error && (
        <div className="catalog">
          <aside className="catalog__side" aria-label="Филтери">
            {facets.map((f) => (
              <section key={f.key} className="facet-group">
                <h2 className="side-title">{f.title}</h2>
                <div className="facet">
                  <button
                    type="button"
                    className={f.selected ? "facet__item" : "facet__item is-active"}
                    aria-pressed={!f.selected}
                    onClick={() => set({ [f.key]: "" })}
                  >
                    Све <span>{f.pool.length}</span>
                  </button>
                  {f.options.map(([value, count]) => (
                    <button
                      key={value}
                      type="button"
                      className={value === f.selected ? "facet__item is-active" : "facet__item"}
                      aria-pressed={value === f.selected}
                      onClick={() => set({ [f.key]: value === f.selected ? "" : value })}
                    >
                      {(f.text || label)(value)} <span>{count}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </aside>

          <section className="catalog__main" aria-label="Резултати">
            <div className="letters">
              {LETTERS.map((l) => (
                <button
                  key={l}
                  type="button"
                  className={l === letter ? "is-active" : ""}
                  aria-pressed={l === letter}
                  aria-label={l === "#" ? "Наслови који почињу бројем" : `Слово ${l}`}
                  disabled={l !== letter && !usedLetters.has(l)}
                  onClick={() => set({ slovo: l === letter ? "" : l })}
                >
                  {l}
                </button>
              ))}
            </div>

            <div className="catalog__bar">
              <span aria-live="polite">
                {results.length} {plural(results.length, "публикација", "публикације", "публикација")}
              </span>
              <span className="catalog__tools">
                {hasFilters && (
                  <button type="button" className="textbtn" onClick={() => setParams({}, { replace: true })}>
                    Поништи филтере
                  </button>
                )}
                {isAdmin && results.length > 0 && (
                  <button type="button" className="textbtn" disabled={exporting} onClick={handleExport}>
                    {exporting ? "Припремам Excel" : "Извези у Excel"}
                  </button>
                )}
              </span>
            </div>

            {sections.map((s) => (
              <div className="letter-group" key={s.letter}>
                <div className="letter-group__letter" aria-hidden="true">
                  {s.letter}
                </div>
                <ul>
                  {s.books.map((b) => (
                    <li className="book-row" key={b.id}>
                      <Link to={`/book/${b.id}`} state={{ fromCatalog: true, search }}>
                        <span className="book-row__text">
                          <span className="book-row__title">{b.title}</span>
                          <span className="book-row__author">
                            {authorsOf(b).join(", ") || "Аутор није унет"}
                          </span>
                        </span>
                        <span className="book-row__meta">{label(typeOf(b))}</span>
                        <span className="book-row__meta">{label(languageOf(b))}</span>
                        {rented && (
                          <span className={freeCopies(b, rented.get(b.id) || 0) ? "status" : "status status--out"}>
                            {freeCopies(b, rented.get(b.id) || 0) ? "На полици" : "Издата"}
                          </span>
                        )}
                        <span className="book-row__arrow">
                          <ArrowRight size={18} strokeWidth={1.5} aria-hidden="true" />
                        </span>
                      </Link>
                      {isAdmin && (
                        <div className="book-row__admin">
                          <Link to={`/edit-book/${b.id}`} className="textbtn" aria-label={`Измени: ${b.title}`}>
                            Измени
                          </Link>
                          <button
                            type="button"
                            className="textbtn"
                            aria-label={`Обриши: ${b.title}`}
                            onClick={() => setToDelete(b)}
                          >
                            Обриши
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            {results.length === 0 && (
              <div className="empty">
                <h2>Нема публикација за овај избор</h2>
                <p>Проверите како је наслов написан или поништите филтере.</p>
              </div>
            )}
            {left > 0 && (
              <button type="button" className="btn catalog__more" onClick={() => set({ n: String(limit + STEP) })}>
                Прикажи још {Math.min(left, STEP)}
              </button>
            )}
          </section>
        </div>
      )}

      <Confirm
        open={!!toDelete}
        title="Брисање публикације"
        text={toDelete ? `„${toDelete.title}“ биће трајно обрисана из каталога.${rented?.get(toDelete.id) ? " Пажња: књига је тренутно издата." : ""}` : ""}
        action="Обриши публикацију"
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

export default Home;
