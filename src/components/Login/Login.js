import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../../firebaseConfig";
import { errorText } from "../../lib/auth";
import { Field, Message } from "../Layout/ui";

function Login() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      navigate(state?.from || "/", { replace: true });
    } catch (err) {
      setMessage({ type: "error", text: errorText(err, "Пријава није успела. Покушајте поново.") });
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!email.trim()) {
      setMessage({ type: "error", text: "Прво унесите имејл адресу, па изаберите „Заборављена лозинка“." });
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setMessage({ type: "ok", text: "Ако налог постоји, послали смо имејл за промену лозинке." });
    } catch (err) {
      setMessage({ type: "error", text: errorText(err, "Имејл није послат. Покушајте поново.") });
    }
  };

  return (
    <div className="login">
      <form className="login__form" onSubmit={submit}>
        <h1 className="title">Пријава</h1>
        <Field label="Имејл" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <div>
          <Field
            label="Лозинка"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="login__row">
            <button type="button" className="textbtn" onClick={() => setVisible(!visible)}>
              {visible ? "Сакриј лозинку" : "Прикажи лозинку"}
            </button>
            <button type="button" className="textbtn" onClick={reset}>
              Заборављена лозинка
            </button>
          </div>
        </div>
        {message && <Message type={message.type}>{message.text}</Message>}
        <button type="submit" className="btn" disabled={busy}>
          Пријави се
        </button>
        <p>
          Немате налог?{" "}
          <Link to="/signup" className="textlink">
            Региструјте се
          </Link>
        </p>
      </form>
      <div className="login__panel">
        <p>Специјализована библиотека института, доступна и целокупној научној заједници у земљи.</p>
      </div>
    </div>
  );
}

export default Login;
