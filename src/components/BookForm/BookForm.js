import React, { useState } from "react";
import { Minus, Plus } from "lucide-react";
import {
  AREAS, CABINETS, canon, isThesis, label, LANGUAGES, MEDIA_TYPES, PUBLICATION_TYPES,
  SHELVES, tagsOf, yearOf,
} from "../../lib/catalog";
import { toCyr } from "../../lib/text";
import { Field, Message } from "../Layout/ui";
import IsbnLookup from "./IsbnLookup";

const TEXT_FIELDS = [
  "title", "subtitle", "domaciStrani", "numberOfPages", "description", "cabinet", "shelf", "row",
  "inventoryNumber", "signature", "faculty", "defenseDate", "conferenceName", "conferenceStartDate",
  "conferenceEndDate", "organizer", "conferenceCountry", "publisher", "placeOfPublication",
  "placeOfPrint", "numberOfPrint", "ISBN", "CIP", "URL",
];

const people = (v) => (Array.isArray(v) && v.length ? v.map((x) => x || "") : [""]);

export function toForm(book = {}) {
  const tags = tagsOf(book);
  return {
    ...Object.fromEntries(TEXT_FIELDS.map((k) => [k, book[k] ?? ""])),
    publicationType: canon(PUBLICATION_TYPES, book.publicationType) || "Knjiga",
    language: canon(LANGUAGES, book.language) || "Srpski",
    mediaType: canon(MEDIA_TYPES, book.mediaType) || MEDIA_TYPES[0],
    copies: String(book.copies || 1),
    year: yearOf(book),
    areas: tags.filter((t) => AREAS.includes(t)),
    otherTags: tags.filter((t) => !AREAS.includes(t)).join(", "),
    authors: people(book.authors),
    editors: people(book.editors),
    reviewers: people(book.reviewers),
    coverImage: book.coverImage || null,
  };
}

// Облик записа у бази остаје исти као до сада.
export function fromForm(form, original = {}) {
  const clean = (list) => list.map((x) => x.trim()).filter(Boolean);
  const others = form.otherTags.split(/[,;]/).map((t) => t.trim()).filter(Boolean);
  const date = yearOf(original) === form.year ? original.yearOfPublication || "" : form.year && `${form.year}-01-01`;
  return {
    ...Object.fromEntries(TEXT_FIELDS.map((k) => [k, typeof form[k] === "string" ? form[k].trim() : form[k]])),
    publicationType: form.publicationType,
    language: form.language,
    mediaType: form.mediaType,
    copies: Math.max(1, parseInt(form.copies, 10) || 1),
    yearOfPublication: date,
    tag: [...form.areas, ...others].join(", "),
    authors: clean(form.authors),
    editors: clean(form.editors),
    reviewers: clean(form.reviewers),
    coverImage: form.coverImage,
  };
}

// Firestore запис може имати највише 1 MB, па се слика смањује пре чувања.
function readCover(file) {
  return new Promise((resolve, reject) => {
    const url = window.URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 900 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * k);
      canvas.height = Math.round(img.height * k);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      window.URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => {
      window.URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    img.src = url;
  });
}

function Section({ title, note, children }) {
  return (
    <section className="block block--form">
      <div>
        <h2>{title}</h2>
        {note && <p>{note}</p>}
      </div>
      <div className="fields">{children}</div>
    </section>
  );
}

function People({ title, item, list, onChange }) {
  const set = (i, v) => onChange(list.map((x, j) => (j === i ? v : x)));
  return (
    <fieldset className="people">
      <legend>{title}</legend>
      {list.map((value, i) => (
        <div className="people__row" key={i}>
          <input type="text" value={value} aria-label={`${item} ${i + 1}`} onChange={(e) => set(i, e.target.value)} />
          {list.length > 1 && (
            <button
              type="button"
              className="iconbtn"
              aria-label={`Уклони: ${item} ${i + 1}`}
              onClick={() => onChange(list.filter((_, j) => j !== i))}
            >
              <Minus size={18} strokeWidth={1.5} />
            </button>
          )}
          {i === list.length - 1 && (
            <button type="button" className="iconbtn" aria-label={`Додај: ${item}`} onClick={() => onChange([...list, ""])}>
              <Plus size={18} strokeWidth={1.5} />
            </button>
          )}
        </div>
      ))}
    </fieldset>
  );
}

function BookForm({ initial, submitLabel, onSubmit, onCancel, isNew = false, bookId }) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const bind = (key) => ({ value: form[key], onChange: (e) => set(key, e.target.value) });
  const select = (key, name, options, text = label, { empty, ...props } = {}) => (
    <Field label={name} required={props.required}>
      <select {...bind(key)} {...props}>
        {empty && <option value="">{empty}</option>}
        {(form[key] && !options.includes(form[key]) ? [form[key], ...options] : options).map((o) => (
          <option key={o} value={o}>
            {text(o)}
          </option>
        ))}
      </select>
    </Field>
  );

  const thesis = isThesis(form.publicationType);
  const conference = form.publicationType === "Konferencije";

  // Допуњава само празна поља; оно што је већ унето остаје.
  const fillFrom = (found) =>
    setForm((f) => {
      const next = { ...f };
      ["title", "subtitle", "publisher", "placeOfPublication", "year", "numberOfPages"].forEach((k) => {
        if (!String(f[k]).trim() && found[k]) next[k] = found[k];
      });
      if (!f.authors.some((a) => a.trim()) && found.authors.length) next.authors = found.authors;
      if (isNew && found.language) next.language = found.language;
      return next;
    });

  const pickCover = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const cover = await readCover(file);
      set("coverImage", cover);
      setError("");
    } catch (err) {
      setError("Слика није учитана. Изаберите JPG или PNG датотеку.");
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const problem = await onSubmit(form);
    if (problem) {
      setError(problem);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      {!thesis && (
        <Section title="Брзи унос" note="Скенирајте баркод или укуцајте ISBN. Старије и домаће књиге често нису у бази, па их унесите ручно.">
          <IsbnLookup value={form.ISBN} onChange={(v) => set("ISBN", v)} onBook={fillFrom} bookId={bookId} />
        </Section>
      )}

      <Section title="Основни подаци">
        <Field label="Наслов" wide required {...bind("title")} />
        <Field label="Поднаслов" wide {...bind("subtitle")} />
        {select("publicationType", "Тип публикације", PUBLICATION_TYPES, label, { required: true })}
        {select("language", "Језик", LANGUAGES, label, { required: true })}
        {form.publicationType === "Časopis" &&
          select("domaciStrani", "Домаћи или страни", ["Domaći", "Strani"], label, { empty: "Изаберите" })}
        <fieldset className="chips">
          <legend>Област</legend>
          {AREAS.map((a) => (
            <label key={a}>
              <input
                type="checkbox"
                checked={form.areas.includes(a)}
                onChange={(e) => set("areas", e.target.checked ? [...form.areas, a] : form.areas.filter((x) => x !== a))}
              />
              <span>{label(a)}</span>
            </label>
          ))}
        </fieldset>
        <Field label="Остали тагови" wide hint="Више тагова одвојите зарезом." {...bind("otherTags")} />
      </Section>

      {conference && (
        <Section title="Конференција">
          <Field label="Назив конференције" wide {...bind("conferenceName")} />
          <Field label="Одржана од" type="date" {...bind("conferenceStartDate")} />
          <Field label="Одржана до" type="date" {...bind("conferenceEndDate")} />
          <Field label="Организатор" {...bind("organizer")} />
          <Field label="Земља одржавања" {...bind("conferenceCountry")} />
        </Section>
      )}
      {thesis && (
        <Section title="Одбрана">
          <Field label="Факултет" {...bind("faculty")} />
          <Field label="Датум одбране" type="date" {...bind("defenseDate")} />
        </Section>
      )}

      <Section title="Аутори и сарадници" note="Сваку особу унесите у посебно поље.">
        <People title="Аутори" item="Аутор" list={form.authors} onChange={(v) => set("authors", v)} />
        {!thesis && <People title="Уредници" item="Уредник" list={form.editors} onChange={(v) => set("editors", v)} />}
        <People
          title={thesis ? "Ментори" : "Рецензенти"}
          item={thesis ? "Ментор" : "Рецензент"}
          list={form.reviewers}
          onChange={(v) => set("reviewers", v)}
        />
      </Section>

      {!thesis && (
        <Section title="Издање">
          <Field label="Издавач" {...bind("publisher")} />
          <Field label="Година издања" inputMode="numeric" pattern="[0-9]{4}" title="Четири цифре, на пример 1977" maxLength={4} {...bind("year")} />
          <Field label="Место издања" {...bind("placeOfPublication")} />
          <Field label="Штампарија" {...bind("placeOfPrint")} />
          <Field label="Тираж" {...bind("numberOfPrint")} />
          <Field label="CIP" {...bind("CIP")} />
        </Section>
      )}

      <Section title="Смештај" note="По овим подацима се књига проналази на полици.">
        <Field label="Сигнатура" required={isNew} {...bind("signature")} />
        <Field label="Инвентарски број" required={isNew} readOnly={isNew} {...bind("inventoryNumber")} />
        {select("cabinet", "Канцеларија", CABINETS, toCyr, { empty: "Изаберите", required: isNew })}
        {select("shelf", "Полица", SHELVES, (x) => x, { empty: "Изаберите", required: isNew })}
        <Field label="Број примерака" type="number" min="1" required {...bind("copies")} />
        <Field label="Ред" type="number" min="1" required={isNew} {...bind("row")} />
      </Section>

      <Section title="Додатно">
        <Field label="Број страна" {...bind("numberOfPages")} />
        {select("mediaType", "Медиј", MEDIA_TYPES)}
        <Field label="Адреса (URL)" wide {...bind("URL")} />
        <Field label="Опис" wide>
          <textarea rows={4} {...bind("description")} />
        </Field>
        <div className="cover-field">
          {form.coverImage && <img src={form.coverImage} alt="Корице публикације" />}
          <div className="actions">
            <label className="btn btn--line">
              {form.coverImage ? "Замени слику корица" : "Додај слику корица"}
              <input type="file" accept="image/*" className="sr-only" onChange={pickCover} />
            </label>
            {form.coverImage && (
              <button type="button" className="textbtn" onClick={() => set("coverImage", null)}>
                Уклони слику
              </button>
            )}
          </div>
        </div>
      </Section>

      <Message>{error}</Message>
      <div className="actions actions--end">
        <button type="submit" className="btn" disabled={busy}>
          {submitLabel}
        </button>
        <button type="button" className="btn btn--line" onClick={onCancel}>
          Одустани
        </button>
      </div>
    </form>
  );
}

export default BookForm;
