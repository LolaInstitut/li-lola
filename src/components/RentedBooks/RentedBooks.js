import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { errorText, useAuth } from "../../lib/auth";
import { rentalPlace } from "../../lib/catalog";
import { allRentals, dueDate, formatDate, isLate, returnRental, userRentals, withPeople } from "../../lib/rentals";
import { Confirm, Loader, Message } from "../Layout/ui";

const VIEWS = [
  { id: "", label: "Моје" },
  { id: "sve", label: "Све" },
  { id: "kasne", label: "Касне" },
];

function RentedBooks() {
  const { user, isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const view = isAdmin ? params.get("prikaz") || "" : "";
  const everyone = view !== "";
  const [rentals, setRentals] = useState(null);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let mounted = true;
    setRentals(null);
    setMessage(null);
    (everyone ? allRentals().then(withPeople) : userRentals(user.uid)).then(
      (list) => mounted && setRentals(list.sort((a, b) => (dueDate(a) || 0) - (dueDate(b) || 0))),
      (e) => {
        console.error(e);
        if (mounted) setMessage({ type: "error", text: errorText(e, "Позајмице нису учитане. Освежите страницу.") });
      }
    );
    return () => {
      mounted = false;
    };
  }, [user.uid, everyone]);

  const handleReturn = async () => {
    setBusy(true);
    try {
      await returnRental(selected.id);
      setRentals((list) => list.filter((r) => r.id !== selected.id));
      setMessage({ type: "ok", text: `Књига „${selected.bookTitle}“ је враћена.` });
    } catch (e) {
      console.error(e);
      setMessage({ type: "error", text: errorText(e, "Враћање није сачувано. Покушајте поново.") });
    } finally {
      setBusy(false);
      setSelected(null);
    }
  };

  const shown = rentals && (view === "kasne" ? rentals.filter((r) => isLate(r)) : rentals);
  const empty = { "": "Немате позајмљених књига", sve: "Нема активних позајмица", kasne: "Нико не касни са враћањем" }[view];

  return (
    <div className="content">
      <h1 className="title">{isAdmin ? "Позајмице" : "Моје позајмице"}</h1>
      {isAdmin && (
        <div className="tabs tabs--page">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              className={v.id === view ? "tab is-active" : "tab"}
              aria-pressed={v.id === view}
              onClick={() => setParams(v.id ? { prikaz: v.id } : {}, { replace: true })}
            >
              {v.label}
            </button>
          ))}
        </div>
      )}
      {message && <Message type={message.type}>{message.text}</Message>}
      {!shown && !message && <Loader />}
      {shown && shown.length === 0 && (
        <div className="empty">
          <h2>{empty}</h2>
          {!everyone && (
            <>
              <p>Књигу можете позајмити са њене странице у каталогу.</p>
              <Link to="/" className="btn">
                Отвори каталог
              </Link>
            </>
          )}
        </div>
      )}
      {shown && shown.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Књига</th>
                {everyone && <th>Корисник</th>}
                <th>Узета</th>
                <th>Рок</th>
                <th>Локација</th>
                <th>
                  <span className="sr-only">Радња</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link to={`/book/${r.bookId}`}>{r.bookTitle}</Link>
                  </td>
                  {everyone && <td data-label="Корисник">{r.person}</td>}
                  <td data-label="Узета">{formatDate(r.rentalDate?.toDate?.())}</td>
                  <td data-label="Рок">
                    {formatDate(dueDate(r))}
                    {isLate(r) && <strong className="late">Рок је истекао</strong>}
                  </td>
                  <td data-label="Локација">{rentalPlace(r)}</td>
                  <td>
                    <button type="button" className="btn btn--line" aria-label={`Врати: ${r.bookTitle}`} onClick={() => setSelected(r)}>
                      Врати
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Confirm
        open={!!selected}
        title="Враћање књиге"
        text={
          selected
            ? everyone
              ? `Потврдите да је „${selected.bookTitle}“ враћена (${selected.person}).`
              : `Потврдите да сте вратили „${selected.bookTitle}“ на место.`
            : ""
        }
        action="Књига је враћена"
        busy={busy}
        onConfirm={handleReturn}
        onCancel={() => setSelected(null)}
      />
    </div>
  );
}

export default RentedBooks;
