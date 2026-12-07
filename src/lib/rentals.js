import { useEffect, useState } from "react";
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { db } from "../firebaseConfig";

const active = where("status", "==", "active");

async function list(...filters) {
  const snap = await getDocs(query(collection(db, "rentals"), active, ...filters));
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
}

export const allRentals = () => list();
export const bookRentals = (bookId) => list(where("bookId", "==", bookId));
export const userRentals = (userId) => list(where("userId", "==", userId));

export function dueDate(rental) {
  const from = rental.rentalDate?.toDate?.();
  if (!from || !rental.durationDays) return null;
  const due = new Date(from);
  due.setDate(due.getDate() + rental.durationDays);
  return due;
}

// Рок важи до краја тог дана.
export function isLate(rental, now = new Date()) {
  const due = dueDate(rental);
  if (!due) return false;
  due.setHours(23, 59, 59, 999);
  return due < now;
}

export const copiesOf = (book) => Math.max(1, parseInt(book.copies, 10) || 1);
export const freeCopies = (book, rented) => Math.max(0, copiesOf(book) - rented);
export const formatDate = (d) => (d ? d.toLocaleDateString("sr-Cyrl-RS") : "");

// Име се уписује уз позајмицу. За старе позајмице се чита налог,
// што правила дозвољавају само администратору.
export async function withPeople(rentals) {
  const ids = [...new Set(rentals.filter((r) => !r.userName && r.userId).map((r) => r.userId))];
  const names = new Map(
    await Promise.all(
      ids.map(async (id) => {
        const snap = await getDoc(doc(db, "users", id)).catch(() => null);
        const data = snap?.exists() ? snap.data() : {};
        return [id, [data.name, data.lastname].filter(Boolean).join(" ")];
      })
    )
  );
  return rentals.map((r) => ({ ...r, person: r.userName || names.get(r.userId) || "Непознат корисник" }));
}

// Број издатих примерака по књизи. Позајмице виде само пријављени корисници,
// па је за остале null и доступност се не приказује.
export function useRentedCounts(user) {
  const [counts, setCounts] = useState(null);
  useEffect(() => {
    let mounted = true;
    setCounts(null);
    if (!user) return undefined;
    allRentals().then((rentals) => {
      if (!mounted) return;
      const map = new Map();
      rentals.forEach((r) => map.set(r.bookId, (map.get(r.bookId) || 0) + 1));
      setCounts(map);
    }, console.error);
    return () => {
      mounted = false;
    };
  }, [user]);
  return counts;
}

// Непосредно пре уписа се поново проверава да ли је књига слободна.
export async function createRental({ user, userName, bookId, days, ...place }) {
  const snap = await getDoc(doc(db, "books", bookId));
  if (!snap.exists()) throw Object.assign(new Error("missing"), { code: "rental/missing" });
  const book = snap.data();
  const current = await bookRentals(bookId).catch((e) => {
    if (e.code === "permission-denied") return []; // правила не дају проверу, позајмица ипак може
    throw e;
  });
  if (current.some((r) => r.userId === user.uid)) throw Object.assign(new Error("own"), { code: "rental/own" });
  if (!freeCopies(book, current.length)) throw Object.assign(new Error("taken"), { code: "rental/taken" });
  await setDoc(doc(db, "rentals", `${user.uid}_${bookId}_${Date.now()}`), {
    userId: user.uid,
    userName,
    bookId,
    bookTitle: book.title,
    rentalDate: serverTimestamp(),
    durationDays: parseInt(days, 10),
    status: "active",
    ...place,
  });
}

export const returnRental = (id) =>
  updateDoc(doc(db, "rentals", id), { status: "returned", returnDate: new Date() });
