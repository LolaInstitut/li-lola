import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { errorText, useAuth } from "../../lib/auth";
import { cachedBooks } from "../../lib/books";
import {
  authorsOf, editorsOf, isThesis, label, languageOf, mediaOf, rentalPlace,
  reviewersOf, tagLabel, tagsOf, typeOf, yearOf,
} from "../../lib/catalog";
import { bookRentals, copiesOf, createRental, dueDate, formatDate, freeCopies, isLate, withPeople } from "../../lib/rentals";
import { deleteBook, sendRequest, useRequests, withdrawRequest } from "../../lib/requests";
import { toCyr } from "../../lib/text";
import { Confirm, Field, Loader, Message } from "../Layout/ui";

const formatDay = (d) => (d ? d.split("-").reverse().join(".") + "." : "");

function Details({ title, rows }) {
  const filled = rows.filter(([, value]) => value);
  if (!filled.length) return null;
  return (
    <section className="block">
      <h2>{title}</h2>
      <dl className="details">
        {filled.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function RentForm({ bookId, user, onDone, onCancel }) {
  const { fullName } = useAuth();
  const [days, setDays] = useState(7);
  const [outside, setOutside] = useState(false);
  const [office, setOffice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await createRental({
        user,
        userName: fullName,
        bookId,
        days,
        isOutside: outside,
        officeNumber: outside ? null : parseInt(office, 10),
      });
      onDone();
    } catch (err) {
      console.error(err);
      setError(errorText(err, "Позајмица није сачувана. Покушајте поново."));
      setBusy(false);
    }
  };

  return (
    <form className="rent" onSubmit={submit}>
      <h2 className="side-title">Позајмљивање</h2>
      <Field label="Трајање у данима" type="number" min="1" required value={days} onChange={(e) => setDays(e.target.value)} />
      <label className="check">
        <input type="checkbox" checked={outside} onChange={(e) => setOutside(e.target.checked)} />
        Износим књигу ван зграде
      </label>
      {!outside && (
        <Field label="Број канцеларије, 1–40" type="number" min="1" max="40" required value={office} onChange={(e) => setOffice(e.target.value)} />
      )}
      <Message>{error}</Message>
      <div className="actions">
        <button type="submit" className="btn" disabled={busy}>
          Позајми
        </button>
        <button type="button" className="btn btn--line" onClick={onCancel}>
          Одустани
        </button>
      </div>
    </form>
  );
}

function Book() {
  const { bookId } = useParams();
  const { user, isAdmin, fullName } = useAuth();
  const { requests } = useRequests();
  const [reason, setReason] = useState("");
  const navigate = useNavigate();
  const { state } = useLocation();
  const [book, setBook] = useState(null);
  const [status, setStatus] = useState("loading");
  const [rentals, setRentals] = useState(null);
  const [renting, setRenting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setStatus("loading");
    setRenting(false);
    setMessage(null);
    setCopied(false);
    getDoc(doc(db, "books", bookId)).then(
      (snap) => {
        if (!active) return;
        setBook(snap.exists() ? snap.data() : null);
        setStatus(snap.exists() ? "ready" : "missing");
      },
      (e) => {
        console.error(e);
        if (active) setStatus("error");
      }
    );
    return () => {
      active = false;
    };
  }, [bookId]);

  // Позајмице виде само пријављени корисници.
  const loadRentals = useCallback(
    async () => (user ? withPeople(await bookRentals(bookId)) : null),
    [user, bookId]
  );

  useEffect(() => {
    let active = true;
    setRentals(null);
    loadRentals().then((list) => active && setRentals(list), console.error);
    return () => {
      active = false;
    };
  }, [loadRentals]);

  if (status === "loading") return <Loader />;
  if (!book)
    return (
      <div className="content">
        <div className="empty">
          <h2>{status === "missing" ? "Публикација није пронађена" : "Публикација није учитана"}</h2>
          <p>{status === "missing" ? "Можда је обрисана из каталога." : "Проверите везу са интернетом и освежите страницу."}</p>
          <Link to="/" className="btn">
            Отвори каталог
          </Link>
        </div>
      </div>
    );

  const type = typeOf(book);
  const authors = authorsOf(book);
  const tags = tagsOf(book);
  const year = yearOf(book) || String(book.defenseDate || "").slice(0, 4);
  const citation = [authors.join(", "), book.title, [book.publisher || book.faculty, year].filter(Boolean).join(", ")]
    .filter(Boolean)
    .map((s) => s.trim().replace(/\.$/, ""))
    .join(". ") + ".";
  const related = cachedBooks()
    .filter((b) => b.id !== bookId)
    .filter((b) => tagsOf(b).some((t) => tags.includes(t)) || authorsOf(b).some((a) => authors.includes(a)))
    .slice(0, 4);

  // rentals је null док се учитава или ако читање није дозвољено
  const copies = copiesOf(book);
  const free = rentals ? freeCopies(book, rentals.length) : null;
  const mine = !!user && !!rentals?.some((r) => r.userId === user.uid);
  const nextDue = (rentals || []).filter((r) => !isLate(r)).map(dueDate).filter(Boolean).sort((a, b) => a - b)[0];

  const isOwner = !!user && book.userId === user.uid;
  const request = (requests || []).find((r) => r.id === bookId);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(citation);
      setCopied(true);
    } catch (e) {
      setMessage({ type: "error", text: "Копирање није успело. Означите цитат и копирајте га ручно." });
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      if (isAdmin) {
        await deleteBook(bookId, user);
        navigate("/", { replace: true });
        return;
      }
      await sendRequest({ user, userName: fullName, bookId, bookTitle: book.title, reason });
      setMessage({ type: "ok", text: "Захтев је послат администраторима. Одлуку ћете видети у обавештењима." });
    } catch (e) {
      console.error(e);
      setMessage({ type: "error", text: errorText(e, isAdmin ? "Публикација није обрисана. Покушајте поново." : "Захтев није послат. Покушајте поново.") });
    }
    setBusy(false);
    setConfirming(false);
  };

  const withdraw = async () => {
    try {
      await withdrawRequest(bookId);
      setMessage({ type: "ok", text: "Захтев за брисање је повучен." });
    } catch (e) {
      console.error(e);
      setMessage({ type: "error", text: errorText(e, "Захтев није повучен. Покушајте поново.") });
    }
  };

  const link = /^https?:\/\//i.test(book.URL || "") ? (
    <a href={book.URL} target="_blank" rel="noopener noreferrer">
      {book.URL}
    </a>
  ) : (
    book.URL
  );

  return (
    <div className="content">
      <button type="button" className="textbtn" onClick={() => (state?.fromCatalog ? navigate(-1) : navigate("/"))}>
        Назад на каталог
      </button>

      <div className="split">
        <div className="split__main">
          <h1 className="title">{book.title}</h1>
          {book.subtitle && <p className="subtitle">{book.subtitle}</p>}
          <p className="byline">{[authors.join(", "), year].filter(Boolean).join(", ")}</p>
          {message && <Message type={message.type}>{message.text}</Message>}
          {book.description && <p className="lead">{book.description}</p>}

          <Details
            title="Издање"
            rows={[
              ["Издавач", book.publisher],
              ["Место издања", book.placeOfPublication],
              ["Штампарија", book.placeOfPrint],
              ["Тираж", book.numberOfPrint],
              ["ISBN", book.ISBN],
              ["CIP", book.CIP],
            ]}
          />
          <Details
            title="Конференција"
            rows={[
              ["Назив", book.conferenceName],
              ["Одржана", [formatDay(book.conferenceStartDate), formatDay(book.conferenceEndDate)].filter(Boolean).join(" – ")],
              ["Организатор", book.organizer],
              ["Земља", book.conferenceCountry],
            ]}
          />
          <Details title="Одбрана" rows={[["Факултет", book.faculty], ["Датум одбране", formatDay(book.defenseDate)]]} />
          <Details
            title="Публикација"
            rows={[
              ["Тип", label(type)],
              ["Врста књиге", book.bookType && label(book.bookType)],
              ["Порекло", book.domaciStrani && label(book.domaciStrani)],
              ["Језик", label(languageOf(book))],
              ["Област и тагови", tags.map(tagLabel).join(", ")],
              ["Број страна", book.numberOfPages],
              ["Медиј", label(mediaOf(book))],
              ["Адреса", link],
            ]}
          />
          <Details
            title="Сарадници"
            rows={[
              ["Уредници", editorsOf(book).join(", ")],
              [isThesis(type) ? "Ментори" : "Рецензенти", reviewersOf(book).join(", ")],
            ]}
          />
          <section className="block">
            <h2>Цитат</h2>
            <div>
              <p className="citation">{citation}</p>
              <button type="button" className="btn btn--line" onClick={copy}>
                {copied ? "Цитат је копиран" : "Копирај цитат"}
              </button>
            </div>
          </section>
        </div>

        <aside className="split__side">
          <div className="place">
            <h2>Где се налази</h2>
            {free !== null && (
              <p className={free ? "place__status" : "place__status place__status--out"}>
                {copies > 1 ? `На полици: ${free} од ${copies}` : free ? "На полици" : "Издата"}
                {!free && nextDue && <span>Рок за враћање: {formatDate(nextDue)}</span>}
              </p>
            )}
            <div>Сигнатура</div>
            <div className="place__sign">{book.signature || "Није унета"}</div>
            <dl>
              {[
                ["Канцеларија", book.cabinet && toCyr(book.cabinet)],
                ["Полица", book.shelf],
                ["Ред", book.row],
                ["Инвентарски број", book.inventoryNumber],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
            </dl>
          </div>

          {user && rentals?.length > 0 && (
            <section>
              <h2 className="side-title">Тренутно код</h2>
              <ul className="side-list">
                {rentals.map((r) => (
                  <li key={r.id}>
                    <strong>{r.person}</strong>
                    <span>{[rentalPlace(r), dueDate(r) && `рок ${formatDate(dueDate(r))}`].filter(Boolean).join(", ")}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {user && !renting && (
            <div className="actions actions--stack">
              {mine ? (
                <Link to="/rented-books" className="btn">
                  Књига је код вас
                </Link>
              ) : (
                <button type="button" className="btn" disabled={free === 0} onClick={() => setRenting(true)}>
                  {free === 0 ? "Тренутно није доступна" : "Позајми књигу"}
                </button>
              )}
              {(isAdmin || isOwner) && (
                <Link to={`/edit-book/${bookId}`} className="btn btn--line">
                  Измени податке
                </Link>
              )}
              {isAdmin && (
                <button type="button" className="btn btn--line" onClick={() => setConfirming(true)}>
                  Обриши публикацију
                </button>
              )}
              {isAdmin && request && (
                <p className="side-note">
                  {request.userName} тражи брисање ове књиге. <Link to="/requests" className="textlink">Отвори захтев</Link>
                </p>
              )}
              {!isAdmin && isOwner && request?.status !== "pending" && (
                <button
                  type="button"
                  className="btn btn--line"
                  onClick={() => {
                    setReason("");
                    setConfirming(true);
                  }}
                >
                  Затражи брисање
                </button>
              )}
              {!isAdmin && request?.status === "pending" && (
                <p className="side-note">
                  Захтев за брисање чека одлуку администратора.{" "}
                  <button type="button" className="textbtn" onClick={withdraw}>
                    Повуци захтев
                  </button>
                </p>
              )}
              {!isAdmin && request?.status === "rejected" && (
                <p className="side-note">
                  Претходни захтев за брисање је одбијен{request.note ? `: ${request.note}` : "."}
                </p>
              )}
            </div>
          )}
          {user && renting && (
            <RentForm
              bookId={bookId}
              user={user}
              onCancel={() => setRenting(false)}
              onDone={() => {
                setRenting(false);
                setMessage({ type: "ok", text: "Књига је позајмљена. Враћате је на страници Позајмице." });
                loadRentals().then(setRentals, console.error);
              }}
            />
          )}

          {book.coverImage && <img className="cover" src={book.coverImage} alt={`Корице: ${book.title}`} />}

          {related.length > 0 && (
            <section>
              <h2 className="side-title">Слично</h2>
              <ul className="side-list">
                {related.map((b) => (
                  <li key={b.id}>
                    <Link to={`/book/${b.id}`}>{b.title}</Link>
                    <span>{authorsOf(b).join(", ")}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      <Confirm
        open={confirming}
        title={isAdmin ? "Брисање публикације" : "Захтев за брисање"}
        text={
          isAdmin
            ? `„${book.title}“ биће трајно обрисана из каталога.${rentals?.length ? " Пажња: књига је тренутно издата." : ""}`
            : `Администратори ће одлучити да ли се „${book.title}“ брише. До тада остаје у каталогу.`
        }
        action={isAdmin ? "Обриши публикацију" : "Пошаљи захтев"}
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setConfirming(false)}
      >
        {!isAdmin && (
          <Field label="Разлог, није обавезно">
            <textarea rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        )}
      </Confirm>
    </div>
  );
}

export default Book;
