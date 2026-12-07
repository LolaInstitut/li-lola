import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ScanBarcode } from "lucide-react";
import { cachedBooks } from "../../lib/books";
import { cleanIsbn, isbnKey, isValidIsbn, lookupIsbn } from "../../lib/isbn";
import { Field, Message } from "../Layout/ui";
import Scanner from "./Scanner";

function IsbnLookup({ value, onChange, onBook, bookId }) {
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const key = isbnKey(value);
  const existing = isValidIsbn(value) && cachedBooks().find((b) => b.id !== bookId && b.ISBN && isbnKey(b.ISBN) === key);

  const search = async (isbn) => {
    if (!isValidIsbn(isbn)) {
      setMessage({ type: "error", text: "ISBN није исправан. Треба да има 10 или 13 цифара; проверите да ли је нека погрешна." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const book = await lookupIsbn(isbn);
      if (book) onBook(book);
      setMessage(
        book
          ? { type: "ok", text: `Пронађено: „${book.title}“. Празна поља су попуњена, проверите их пре чувања.` }
          : { type: "error", text: "Ова књига није у бази Open Library. Унесите податке ручно." }
      );
    } catch (e) {
      console.error(e);
      setMessage({ type: "error", text: "Open Library тренутно не одговара. Покушајте касније или унесите податке ручно." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="isbn">
      <div className="isbn__row">
        <Field
          label="ISBN"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setMessage(null);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if (!busy) search(value);
          }}
        />
        <button type="button" className="btn" disabled={busy || !cleanIsbn(value)} onClick={() => search(value)}>
          {busy ? "Тражим" : "Попуни податке"}
        </button>
        <button type="button" className="btn btn--line" disabled={busy} onClick={() => setScanning(true)}>
          <ScanBarcode size={20} strokeWidth={1.5} aria-hidden="true" />
          Скенирај
        </button>
      </div>
      {existing && (
        <Message type="ok">
          Књига са овим ISBN-ом је већ у каталогу:{" "}
          <Link to={`/book/${existing.id}`} target="_blank" className="textlink">
            {existing.title}
          </Link>
          . Ако је ово још један примерак, повећајте број примерака на постојећем запису.
        </Message>
      )}
      {message && <Message type={message.type}>{message.text}</Message>}
      {scanning && (
        <Scanner
          onClose={() => setScanning(false)}
          onFound={(isbn) => {
            setScanning(false);
            onChange(isbn);
            search(isbn);
          }}
        />
      )}
    </div>
  );
}

export default IsbnLookup;
