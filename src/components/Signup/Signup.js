import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../../firebaseConfig";
import { errorText, useAuth } from "../../lib/auth";
import { Field, Message } from "../Layout/ui";

function Signup() {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [values, setValues] = useState({
    name: "", lastname: "", email: "", password: "", phone: "", company: "", position: "",
  });
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const bind = (key) => ({
    required: true,
    value: values[key],
    onChange: (e) => setValues((v) => ({ ...v, [key]: e.target.value })),
  });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      // Лозинку чува само Firebase Auth. Никада је не уписивати у Firestore.
      const { password, ...profile } = values;
      profile.email = profile.email.trim();
      const { user } = await createUserWithEmailAndPassword(auth, profile.email, password);
      await updateProfile(user, { displayName: `${profile.name} ${profile.lastname}` });
      await setDoc(doc(db, "users", user.uid), profile);
      await refreshProfile();
      navigate("/", { replace: true });
    } catch (err) {
      console.error(err);
      setError(errorText(err, "Регистрација није успела. Покушајте поново."));
      setBusy(false);
    }
  };

  return (
    <div className="content content--form">
      <h1 className="title">Регистрација</h1>
      <form onSubmit={submit}>
        <section className="block block--form">
          <h2>Налог</h2>
          <div className="fields">
            <Field label="Имејл" type="email" autoComplete="username" {...bind("email")} />
            <div>
              <Field
                label="Лозинка"
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                minLength={6}
                hint="Најмање 6 знакова."
                {...bind("password")}
              />
              <button type="button" className="textbtn" onClick={() => setVisible(!visible)}>
                {visible ? "Сакриј лозинку" : "Прикажи лозинку"}
              </button>
            </div>
          </div>
        </section>
        <section className="block block--form">
          <h2>Лични подаци</h2>
          <div className="fields">
            <Field label="Име" autoComplete="given-name" {...bind("name")} />
            <Field label="Презиме" autoComplete="family-name" {...bind("lastname")} />
            <Field label="Телефон" type="tel" autoComplete="tel" {...bind("phone")} />
            <Field label="Компанија" autoComplete="organization" {...bind("company")} />
            <Field label="Позиција" autoComplete="organization-title" {...bind("position")} />
          </div>
        </section>
        <Message>{error}</Message>
        <div className="actions actions--end">
          <button type="submit" className="btn" disabled={busy}>
            Региструј се
          </button>
          <Link to="/login" className="btn btn--line">
            Већ имам налог
          </Link>
        </div>
      </form>
    </div>
  );
}

export default Signup;
