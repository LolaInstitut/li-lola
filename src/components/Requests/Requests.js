import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { errorText, useAuth } from "../../lib/auth";
import { deleteBook, markSeen, rejectRequest, useRequests, withdrawRequest } from "../../lib/requests";
import { formatDate, useRentedCounts } from "../../lib/rentals";
import { Confirm, Field, Loader, Message } from "../Layout/ui";

const STATUS = { pending: "Чека одлуку", approved: "Прихваћен, књига је обрисана", rejected: "Одбијен, књига остаје у каталогу" };

function AdminActions({ request, onAction }) {
  return (
    <div className="actions">
      <button type="button" className="btn" onClick={() => onAction({ type: "approve", request })}>
        Обриши књигу
      </button>
      <button type="button" className="btn btn--line" onClick={() => onAction({ type: "reject", request })}>
        Одбиј захтев
      </button>
    </div>
  );
}

function Requests() {
  const { user, isAdmin } = useAuth();
  const { requests, failed } = useRequests();
  const rented = useRentedCounts(isAdmin ? user : null);
  const [action, setAction] = useState(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  // Отварањем странице обавештења постају прочитана.
  useEffect(() => {
    if (isAdmin || !requests) return;
    requests.filter((r) => r.status !== "pending" && !r.seen).forEach((r) => markSeen(r.id).catch(console.error));
  }, [requests, isAdmin]);

  const open = (next) => {
    setNote("");
    setMessage(null);
    setAction(next);
  };

  const run = async () => {
    const { type, request } = action;
    setBusy(true);
    try {
      if (type === "approve") await deleteBook(request.id, user);
      if (type === "reject") await rejectRequest(request.id, user, note);
      if (type === "withdraw") await withdrawRequest(request.id);
      setMessage({
        type: "ok",
        text: {
          approve: `Књига „${request.bookTitle}“ је обрисана. Корисник ће добити обавештење.`,
          reject: "Захтев је одбијен. Корисник ће добити обавештење.",
          withdraw: "Захтев је повучен.",
        }[type],
      });
    } catch (e) {
      console.error(e);
      setMessage({ type: "error", text: errorText(e, "Одлука није сачувана. Покушајте поново.") });
    } finally {
      setBusy(false);
      setAction(null);
    }
  };

  const out = action?.type === "approve" && rented?.get(action.request.id);
  const dialog = action && {
    approve: {
      title: "Брисање књиге",
      text: `„${action.request.bookTitle}“ биће трајно обрисана из каталога.${out ? " Пажња: књига је тренутно издата." : ""}`,
      action: "Обриши књигу",
    },
    reject: { title: "Одбијање захтева", text: `„${action.request.bookTitle}“ остаје у каталогу.`, action: "Одбиј захтев" },
    withdraw: { title: "Повлачење захтева", text: `„${action.request.bookTitle}“ остаје у каталогу.`, action: "Повуци захтев" },
  }[action.type];

  return (
    <div className="content content--form">
      <h1 className="title">{isAdmin ? "Захтеви за брисање" : "Моји захтеви за брисање"}</h1>
      {message && <Message type={message.type}>{message.text}</Message>}
      {failed && <Message>Захтеви нису учитани. Освежите страницу.</Message>}
      {!requests && !failed && <Loader />}
      {requests && requests.length === 0 && (
        <div className="empty">
          <h2>{isAdmin ? "Нема захтева на чекању" : "Немате захтева"}</h2>
          {!isAdmin && <p>Брисање књиге коју сте унели можете затражити на њеној страници.</p>}
        </div>
      )}
      <ul>
        {(requests || []).map((r) => (
          <li className="request" key={r.id}>
            <div className="request__text">
              {r.status === "approved" ? <strong>{r.bookTitle}</strong> : <Link to={`/book/${r.id}`}>{r.bookTitle}</Link>}
              <span>
                {[isAdmin && r.userName, formatDate(r.createdAt?.toDate?.())].filter(Boolean).join(", ")}
                {isAdmin && rented?.get(r.id) ? ", тренутно издата" : ""}
              </span>
              {r.reason && <p>Разлог: {r.reason}</p>}
              {!isAdmin && <p className={`request__status request__status--${r.status}`}>{STATUS[r.status]}</p>}
              {!isAdmin && r.note && <p>Одговор администратора: {r.note}</p>}
            </div>
            {isAdmin && <AdminActions request={r} onAction={open} />}
            {!isAdmin && r.status === "pending" && (
              <button type="button" className="btn btn--line" onClick={() => open({ type: "withdraw", request: r })}>
                Повуци захтев
              </button>
            )}
          </li>
        ))}
      </ul>
      <Confirm open={!!action} title={dialog?.title} text={dialog?.text} action={dialog?.action} busy={busy} onConfirm={run} onCancel={() => setAction(null)}>
        {action?.type === "reject" && (
          <Field label="Одговор кориснику, није обавезно">
            <textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        )}
      </Confirm>
    </div>
  );
}

export default Requests;
