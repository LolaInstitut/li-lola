import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { errorText, useAuth } from "../../lib/auth";
import BookForm, { fromForm, toForm } from "../BookForm/BookForm";
import { Loader, Message } from "../Layout/ui";

function EditBook() {
  const { bookId } = useParams();
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [book, setBook] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getDoc(doc(db, "books", bookId)).then(
      (snap) => {
        if (!active) return;
        if (snap.exists()) setBook(snap.data());
        else setError("Публикација није пронађена.");
      },
      (e) => {
        console.error(e);
        if (active) setError("Подаци нису учитани. Освежите страницу.");
      }
    );
    return () => {
      active = false;
    };
  }, [bookId]);

  const save = async (form) => {
    try {
      await updateDoc(doc(db, "books", bookId), fromForm(form, book));
      navigate(`/book/${bookId}`, { replace: true });
    } catch (e) {
      console.error(e);
      return errorText(e, "Измене нису сачуване. Покушајте поново.");
    }
  };

  const allowed = book && (isAdmin || book.userId === user.uid);

  return (
    <div className="content content--form">
      <h1 className="title">Измена публикације</h1>
      <Message>{error || (book && !allowed ? "Немате дозволу да мењате ову публикацију." : "")}</Message>
      {!book && !error && <Loader />}
      {allowed && (
        <BookForm bookId={bookId} initial={toForm(book)} submitLabel="Сачувај измене" onSubmit={save} onCancel={() => navigate(-1)} />
      )}
    </div>
  );
}

export default EditBook;
