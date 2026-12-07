import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { doc, writeBatch } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { errorText, useAuth } from "../../lib/auth";
import { useBooks } from "../../lib/books";
import { AREAS, authorsOf, label, sortBooks, tagsOf } from "../../lib/catalog";
import { fold, plural } from "../../lib/text";
import { Loader, Message } from "../Layout/ui";
import EntryTabs from "../UserBooks/EntryTabs";

const noArea = (b) => !tagsOf(b).some((t) => AREAS.includes(t));
const noAuthor = (b) => authorsOf(b).length === 0;
const count = (n) => `${n} ${plural(n, "публикацију", "публикације", "публикација")}`;

// changes: [{ id, data }]. Firestore прима највише 500 измена у једном упису.
async function saveAll(changes) {
  for (let i = 0; i < changes.length; i += 400) {
    const batch = writeBatch(db);
    changes.slice(i, i + 400).forEach(({ id, data }) => batch.update(doc(db, "books", id), data));
    await batch.commit();
  }
}

function Incomplete() {
  const { user, isAdmin } = useAuth();
  const { books, error, reload } = useBooks();
  const [params, setParams] = useSearchParams();
  const view = params.get("nedostaje") === "autor" ? "autor" : "oblast";
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(() => new Set());
  const [areas, setAreas] = useState([]);
  const [names, setNames] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const mine = useMemo(
    () => sortBooks((books || []).filter((b) => isAdmin || b.userId === user.uid)),
    [books, isAdmin, user.uid]
  );
  const lists = { oblast: mine.filter(noArea), autor: mine.filter(noAuthor) };
  const words = fold(q).split(/\s+/).filter(Boolean);
  const shown = lists[view].filter((b) => {
    const text = fold([b.title, ...authorsOf(b)].join(" "));
    return words.every((w) => text.includes(w));
  });

  // Мењају се само изабране књиге које се тренутно виде.
  const picked = shown.filter((b) => selected.has(b.id));
  const typed = lists.autor.filter((b) => (names[b.id] || "").split(";").some((n) => n.trim()));
  const allPicked = shown.length > 0 && picked.length === shown.length;

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const save = async (changes, undo, text) => {
    setBusy(true);
    setMessage(null);
    try {
      await saveAll(changes);
      setSelected(new Set());
      setMessage({ type: "ok", text, undo });
    } catch (e) {
      console.error(e);
      setMessage({ type: "error", text: errorText(e, "Измене нису сачуване. Покушајте поново.") });
    }
    await reload();
    setBusy(false);
  };

  const saveAreas = () =>
    save(
      picked.map((b) => ({ id: b.id, data: { tag: [...areas, ...tagsOf(b)].join(", ") } })),
      picked.map((b) => ({ id: b.id, data: { tag: b.tag ?? "" } })),
      `Област је додељена за ${count(picked.length)}: ${areas.map(label).join(", ")}.`
    );

  const saveAuthors = async () => {
    await save(
      typed.map((b) => ({ id: b.id, data: { authors: names[b.id].split(";").map((n) => n.trim()).filter(Boolean) } })),
      typed.map((b) => ({ id: b.id, data: { authors: b.authors ?? [] } })),
      `Аутор је уписан за ${count(typed.length)}.`
    );
  };

  const switchTo = (next) => {
    setQ("");
    setMessage(null);
    setParams(next === "autor" ? { nedostaje: "autor" } : {}, { replace: true });
  };

  return (
    <div className="content">
      <h1 className="title">За допуну</h1>
      <EntryTabs />
      {error && <Message>Каталог није учитан. Освежите страницу.</Message>}
      {!books && !error && <Loader />}
      {books && (
        <>
          <div className="bulk__views">
            {[
              ["oblast", "Без области"],
              ["autor", "Без аутора"],
            ].map(([id, text]) => (
              <button
                key={id}
                type="button"
                className={id === view ? "facet__item is-active" : "facet__item"}
                aria-pressed={id === view}
                onClick={() => switchTo(id)}
              >
                {text} <span>{lists[id].length}</span>
              </button>
            ))}
          </div>

          {message && (
            <Message type={message.type}>
              {message.text}{" "}
              {message.undo && (
                <button type="button" className="textlink linkbtn" disabled={busy} onClick={() => save(message.undo, null, "Измене су поништене.")}>
                  Поништи
                </button>
              )}
            </Message>
          )}

          {lists[view].length === 0 ? (
            <div className="empty">
              <h2>{view === "oblast" ? "Све публикације имају област" : "Све публикације имају аутора"}</h2>
            </div>
          ) : (
            <>
              <div className="bulk">
                <label className="field bulk__search">
                  <span>Претрага</span>
                  <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="На пример: micro" />
                </label>
                {view === "oblast" ? (
                  <>
                    <fieldset className="chips">
                      <legend>Област за изабране</legend>
                      {AREAS.map((a) => (
                        <label key={a}>
                          <input
                            type="checkbox"
                            checked={areas.includes(a)}
                            onChange={(e) => setAreas(AREAS.filter((x) => (x === a ? e.target.checked : areas.includes(x))))}
                          />
                          <span>{label(a)}</span>
                        </label>
                      ))}
                    </fieldset>
                    <button type="button" className="btn" disabled={busy || !picked.length || !areas.length} onClick={saveAreas}>
                      {picked.length ? `Додели за ${count(picked.length)}` : "Изаберите публикације"}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="bulk__note">
                      Више аутора одвојите тачком и зарезом. За приручнике без аутора упишите компанију, на пример Motorola.
                    </p>
                    <button type="button" className="btn" disabled={busy || !typed.length} onClick={saveAuthors}>
                      {typed.length ? `Сачувај за ${count(typed.length)}` : "Упишите ауторе"}
                    </button>
                  </>
                )}
              </div>

              {view === "oblast" && shown.length > 0 && (
                <label className="check bulk__all">
                  <input
                    type="checkbox"
                    checked={allPicked}
                    onChange={() => setSelected(allPicked ? new Set() : new Set(shown.map((b) => b.id)))}
                  />
                  Изабери све приказане ({shown.length})
                </label>
              )}
              {shown.length === 0 && <p className="empty">Нема резултата за ову претрагу.</p>}
              <ul>
                {shown.map((b) => (
                  <li key={b.id} className="bulk__row">
                    {view === "oblast" ? (
                      <label className="check">
                        <input type="checkbox" checked={selected.has(b.id)} onChange={() => toggle(b.id)} />
                        <span>
                          <strong>{b.title}</strong>
                          <small>{authorsOf(b).join(", ") || "Аутор није унет"}</small>
                        </span>
                      </label>
                    ) : (
                      <>
                        <strong>{b.title}</strong>
                        <input
                          type="text"
                          value={names[b.id] || ""}
                          placeholder="Аутор"
                          aria-label={`Аутор: ${b.title}`}
                          onChange={(e) => setNames((n) => ({ ...n, [b.id]: e.target.value }))}
                        />
                      </>
                    )}
                    <Link to={`/edit-book/${b.id}`} className="textbtn" aria-label={`Измени: ${b.title}`}>
                      Измени
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default Incomplete;
