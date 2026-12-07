import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { useAuth } from "../../lib/auth";
import { authorsOf, label, sortBooks, typeOf } from "../../lib/catalog";
import { Loader, Message } from "../Layout/ui";
import EntryTabs from "./EntryTabs";

function UserBooks() {
  const { user } = useAuth();
  const [books, setBooks] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getDocs(query(collection(db, "books"), where("userId", "==", user.uid))).then(
      (snap) => active && setBooks(sortBooks(snap.docs.map((d) => ({ ...d.data(), id: d.id })))),
      (e) => {
        console.error(e);
        if (active) setFailed(true);
      }
    );
    return () => {
      active = false;
    };
  }, [user.uid]);

  return (
    <div className="content">
      <h1 className="title">Моји уноси</h1>
      <EntryTabs />
      {failed && <Message>Уноси нису учитани. Освежите страницу.</Message>}
      {!books && !failed && <Loader />}
      {books && books.length === 0 && (
        <div className="empty">
          <h2>Још нисте унели ниједну публикацију</h2>
          <Link to="/addbook" className="btn">
            Унеси публикацију
          </Link>
        </div>
      )}
      {books && books.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Наслов</th>
                <th>Аутор</th>
                <th>Тип</th>
                <th>Инв. број</th>
                <th>
                  <span className="sr-only">Радња</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {books.map((b) => (
                <tr key={b.id}>
                  <td>
                    <Link to={`/book/${b.id}`}>{b.title}</Link>
                  </td>
                  <td data-label="Аутор">{authorsOf(b).join(", ")}</td>
                  <td data-label="Тип">{label(typeOf(b))}</td>
                  <td data-label="Инв. број">{b.inventoryNumber}</td>
                  <td>
                    <Link to={`/edit-book/${b.id}`} className="textbtn" aria-label={`Измени: ${b.title}`}>
                      Измени
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default UserBooks;
