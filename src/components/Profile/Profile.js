import React, { useState } from "react";
import { Link } from "react-router-dom";
import { updateProfile } from "firebase/auth";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { errorText, useAuth } from "../../lib/auth";
import { Field, Message } from "../Layout/ui";

const FIELDS = ["name", "lastname", "phone", "company", "position"];

function Profile() {
  const { user, profile, refreshProfile } = useAuth();
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map((k) => [k, profile[k] || ""])));
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const bind = (key) => ({
    value: values[key],
    onChange: (e) => setValues((v) => ({ ...v, [key]: e.target.value })),
  });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await updateProfile(user, { displayName: `${values.name} ${values.lastname}` });
      await updateDoc(doc(db, "users", user.uid), values);
      await refreshProfile();
      setMessage({ type: "ok", text: "Подаци су сачувани." });
    } catch (err) {
      console.error(err);
      setMessage({ type: "error", text: errorText(err, "Подаци нису сачувани. Покушајте поново.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="content content--form">
      <h1 className="title">Профил</h1>
      <form onSubmit={submit}>
        <section className="block block--form">
          <h2>Лични подаци</h2>
          <div className="fields">
            <Field label="Име" required {...bind("name")} />
            <Field label="Презиме" required {...bind("lastname")} />
            <Field label="Имејл" value={user.email || ""} readOnly />
            <Field label="Телефон" type="tel" {...bind("phone")} />
            <Field label="Компанија" {...bind("company")} />
            <Field label="Позиција" {...bind("position")} />
          </div>
        </section>
        {message && <Message type={message.type}>{message.text}</Message>}
        <div className="actions actions--end">
          <button type="submit" className="btn" disabled={busy}>
            Сачувај измене
          </button>
          <Link to="/logout" className="btn btn--line">
            Одјава
          </Link>
        </div>
      </form>
    </div>
  );
}

export default Profile;
