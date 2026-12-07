import { useCallback, useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebaseConfig";

// Последње учитан каталог, да повратак са књиге буде тренутан.
let cache = null;
export const cachedBooks = () => cache || [];

export async function fetchBooks() {
  const snap = await getDocs(collection(db, "books"));
  cache = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  return cache;
}

export function useBooks() {
  const [books, setBooks] = useState(cache);
  const [error, setError] = useState(false);

  const reload = useCallback(() => {
    setError(false);
    return fetchBooks().then(setBooks, (e) => {
      console.error(e);
      setError(true);
    });
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { books, error, reload };
}
