import React, { useEffect, useRef } from "react";

export function Loader() {
  return (
    <p className="loader" role="status">
      Учитавање
    </p>
  );
}

export function Message({ type = "error", children }) {
  if (!children) return null;
  return (
    <p className={`message message--${type}`} role={type === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}

export function Field({ label, wide, hint, children, ...props }) {
  return (
    <label className={wide ? "field field--wide" : "field"}>
      <span>
        {label}
        {props.required && <span className="field__req"> (обавезно)</span>}
      </span>
      {children || <input type="text" {...props} />}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Confirm({ open, title, text, action, busy, onConfirm, onCancel, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <h2 id="dialog-title">{title}</h2>
      <p>{text}</p>
      {children}
      <div className="actions">
        <button type="button" className="btn" onClick={onConfirm} disabled={busy}>
          {action}
        </button>
        <button type="button" className="btn btn--line" onClick={onCancel}>
          Одустани
        </button>
      </div>
    </dialog>
  );
}
