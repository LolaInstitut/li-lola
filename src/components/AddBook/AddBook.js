import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { addDoc, collection } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { errorText, useAuth } from "../../lib/auth";
import { fetchBooks } from "../../lib/books";
import { nextInventoryNumber } from "../../lib/catalog";
import BookForm, { fromForm, toForm } from "../BookForm/BookForm";
import { Loader, Message } from "../Layout/ui";

function AddBook() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [initial, setInitial] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchBooks().then(
      (books) =>
        active && setInitial(toForm({ inventoryNumber: nextInventoryNumber(books), cabinet: "Biblioteka" })),
      (e) => {
        console.error(e);
        if (active) setFailed(true);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const save = async (form) => {
    try {
      const ref = await addDoc(collection(db, "books"), { ...fromForm(form), userId: user.uid });
      navigate(`/book/${ref.id}`);
    } catch (e) {
      console.error(e);
      return errorText(e, "Публикација није сачувана. Покушајте поново.");
    }
  };

  return (
    <div className="content content--form">
      <h1 className="title">Нова публикација</h1>
      {failed && <Message>Инвентарски број није одређен. Проверите везу са интернетом и освежите страницу.</Message>}
      {!initial && !failed && <Loader />}
      {initial && (
        <BookForm initial={initial} isNew submitLabel="Сачувај публикацију" onSubmit={save} onCancel={() => navigate("/")} />
      )}
    </div>
  );
}

export default AddBook;
