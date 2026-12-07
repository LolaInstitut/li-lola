import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  collection, deleteDoc, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from "firebase/firestore";
import { db } from "../firebaseConfig";
import { useAuth } from "./auth";

// Захтеви за брисање. Ознака документа је ознака књиге, па књига има највише један захтев.
// status: pending | approved | rejected
const ref = (bookId) => doc(db, "deletionRequests", bookId);

const RequestsContext = createContext({ requests: null, unread: [] });
export const useRequests = () => useContext(RequestsContext);

const time = (r) => r.createdAt?.toMillis?.() ?? Date.now();

// Администратор уживо прати захтеве на чекању, а корисник своје захтеве.
export function RequestsProvider({ children }) {
  const { user, isAdmin } = useAuth();
  const [requests, setRequests] = useState(null);
  const [failed, setFailed] = useState(false);
  const uid = user?.uid;

  useEffect(() => {
    setRequests(null);
    setFailed(false);
    if (!uid) return undefined;
    const filter = isAdmin ? where("status", "==", "pending") : where("userId", "==", uid);
    return onSnapshot(
      query(collection(db, "deletionRequests"), filter),
      (snap) => setRequests(snap.docs.map((d) => ({ ...d.data(), id: d.id })).sort((a, b) => time(b) - time(a))),
      (e) => {
        console.error(e);
        setFailed(true);
      }
    );
  }, [uid, isAdmin]);

  const value = useMemo(
    () => ({
      requests,
      failed,
      unread: (requests || []).filter((r) => (isAdmin ? r.status === "pending" : r.status !== "pending" && !r.seen)),
    }),
    [requests, failed, isAdmin]
  );
  return <RequestsContext.Provider value={value}>{children}</RequestsContext.Provider>;
}

export const sendRequest = ({ user, userName, bookId, bookTitle, reason }) =>
  setDoc(ref(bookId), {
    bookId,
    bookTitle,
    userId: user.uid,
    userName,
    reason: reason.trim(),
    status: "pending",
    seen: false,
    createdAt: serverTimestamp(),
  });

export const withdrawRequest = (bookId) => deleteDoc(ref(bookId));
export const markSeen = (bookId) => updateDoc(ref(bookId), { seen: true });

const decision = (status, admin, note = "") => ({
  status,
  note: note.trim(),
  decidedBy: admin.uid,
  decidedAt: serverTimestamp(),
  seen: false,
});

export const rejectRequest = (bookId, admin, note) => updateDoc(ref(bookId), decision("rejected", admin, note));

// Брише књигу и, ако за њу постоји захтев, јавља кориснику да је прихваћен.
// Обе измене се уписују заједно.
export async function deleteBook(bookId, admin) {
  const request = await getDoc(ref(bookId));
  const batch = writeBatch(db);
  batch.delete(doc(db, "books", bookId));
  if (request.exists() && request.data().status === "pending") batch.update(ref(bookId), decision("approved", admin));
  await batch.commit();
}
