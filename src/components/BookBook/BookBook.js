import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { errorText, useAuth } from "../../lib/auth";
import { useBooks } from "../../lib/books";
import { authorsOf, sortBooks } from "../../lib/catalog";
import { createRental } from "../../lib/rentals";
import { Field, Message } from "../Layout/ui";

function BookBook() {
  const params = useParams();
  const { user, fullName } = useAuth();
  const { books, error: loadError } = useBooks();
  const navigate = useNavigate();
  const [bookId, setBookId] = useState(params.bookId || "");
  const [days, setDays] = useState(7);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const book = books.find((b) => b.id === bookId);
    if (!book) return setError("Изаберите књигу.");
    setBusy(true);
    setError("");
    try {
      await createRental({ user, userName: fullName, bookId, days });
      navigate("/rented-books");
    } catch (err) {
      console.error(err);
      setError(errorText(err, "Позајмица није сачувана. Покушајте поново."));
      setBusy(false);
    }
  };

  return (
    <div className="content content--form">
      <h1 className="title">Позајмљивање књиге</h1>
      <form className="narrow" onSubmit={submit}>
        <Field label="Књига" required>
          <select value={bookId} onChange={(e) => setBookId(e.target.value)} required>
            <option value="">Изаберите књигу</option>
            {sortBooks(books || []).map((b) => (
              <option key={b.id} value={b.id}>
                {[b.title, authorsOf(b).join(", ")].filter(Boolean).join(" – ")}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Трајање у данима" type="number" min="1" required value={days} onChange={(e) => setDays(e.target.value)} />
        <Message>{error || (loadError ? "Списак књига није учитан. Освежите страницу." : "")}</Message>
        <button type="submit" className="btn" disabled={busy || !books}>
          Позајми
        </button>
      </form>
    </div>
  );
}

export default BookBook;
