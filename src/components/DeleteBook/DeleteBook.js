import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { deleteDoc, doc, getDoc } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { errorText, useAuth } from "../../lib/auth";
import { Loader, Message } from "../Layout/ui";

function DeleteBook() {
  const { bookId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [book, setBook] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getDoc(doc(db, "books", bookId)).then(
      (snap) => {
        if (!snap.exists()) setError("Публикација није пронађена.");
        else if (snap.data().userId !== user.uid) setError("Немате дозволу да обришете ову публикацију.");
        else setBook(snap.data());
      },
      () => setError("Подаци нису учитани. Освежите страницу.")
    );
  }, [bookId, user.uid]);

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteDoc(doc(db, "books", bookId));
      navigate("/", { replace: true });
    } catch (e) {
      setError(errorText(e, "Публикација није обрисана. Покушајте поново."));
      setBusy(false);
    }
  };

  return (
    <div className="content content--form">
      <h1 className="title">Брисање публикације</h1>
      <Message>{error}</Message>
      {!book && !error && <Loader />}
      {book && <p className="lead">„{book.title}“ биће трајно обрисана из каталога.</p>}
      <div className="actions">
        {book && (
          <button type="button" className="btn" onClick={handleDelete} disabled={busy}>
            Обриши публикацију
          </button>
        )}
        <Link to="/" className="btn btn--line">
          Назад на каталог
        </Link>
      </div>
    </div>
  );
}

export default DeleteBook;
