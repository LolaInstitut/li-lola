import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { deleteField, doc, getDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "../firebaseConfig";
import { Loader } from "../components/Layout/ui";

const AuthContext = createContext({ user: null, ready: false });
export const useAuth = () => useContext(AuthContext);

async function loadProfile(user) {
  try {
    const ref = doc(db, "users", user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return {};
    const { password, ...profile } = snap.data();
    // Стара верзија је лозинку чувала овде. Брише се при првој пријави.
    if (password !== undefined) updateDoc(ref, { password: deleteField() }).catch(console.error);
    return profile;
  } catch (e) {
    console.error(e);
    return {};
  }
}

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, profile: {}, ready: false });

  useEffect(() => {
    let current = 0;
    return onAuthStateChanged(auth, async (user) => {
      const id = ++current;
      const profile = user ? await loadProfile(user) : {};
      if (id === current) setState({ user, profile, ready: true });
    });
  }, []);

  const refreshProfile = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    const profile = await loadProfile(user);
    setState({ user, profile, ready: true });
  }, []);

  const value = useMemo(() => {
    const { user, profile, ready } = state;
    return {
      user,
      profile,
      ready,
      refreshProfile,
      isAdmin: !!user && profile.isAdmin === true,
      fullName: [profile.name, profile.lastname].filter(Boolean).join(" ") || user?.email || "",
      name: user ? profile.name || (user.email || "").split("@")[0] || "Корисник" : "",
    };
  }, [state, refreshProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Loader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

const ERRORS = {
  "auth/invalid-credential": "Имејл или лозинка нису исправни.",
  "auth/wrong-password": "Имејл или лозинка нису исправни.",
  "auth/user-not-found": "Имејл или лозинка нису исправни.",
  "auth/invalid-email": "Имејл адреса није исправна.",
  "auth/user-disabled": "Овај налог је искључен.",
  "auth/too-many-requests": "Превише покушаја. Сачекајте неколико минута па покушајте поново.",
  "auth/network-request-failed": "Нема везе са интернетом.",
  "auth/email-already-in-use": "Већ постоји налог са овом имејл адресом.",
  "auth/weak-password": "Лозинка мора имати најмање 6 знакова.",
  "rental/taken": "Књига је у међувремену издата. Сви примерци су код других корисника.",
  "rental/own": "Ова књига је већ код вас.",
  "rental/missing": "Књига више није у каталогу.",
  "permission-denied": "Немате дозволу за ову радњу.",
  unavailable: "База тренутно није доступна. Проверите везу са интернетом.",
};
export const errorText = (e, fallback) => ERRORS[e?.code] || fallback;
