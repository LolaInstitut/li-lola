import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigationType } from "react-router-dom";
import {
  ArrowLeftRight, Bell, BookMarked, House, LibraryBig, LogIn, Moon, Plus, Sun, UserRound,
} from "lucide-react";
import { useAuth } from "../../lib/auth";
import { useRequests } from "../../lib/requests";

const SITE_URL = "https://novilolinsajt.li.rs/biblioteka/";

const PUBLIC_NAV = [
  { to: "/", label: "Каталог", Icon: LibraryBig },
  { to: "/login", label: "Пријава", Icon: LogIn },
];
const USER_NAV = [
  { to: "/", label: "Каталог", Icon: LibraryBig },
  { to: "/addbook", label: "Нови унос", Icon: Plus },
  { to: "/userbook", label: "Моји уноси", Icon: BookMarked },
  { to: "/rented-books", label: "Позајмице", Icon: ArrowLeftRight },
  { to: "/profile", label: "Профил", Icon: UserRound },
];

function Layout() {
  const { user, name, isAdmin } = useAuth();
  const { unread } = useRequests();
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const [dark, setDark] = useState(() => localStorage.getItem("darkMode") === "true");

  useEffect(() => {
    document.body.classList.toggle("dark-mode", dark);
    localStorage.setItem("darkMode", String(dark));
  }, [dark]);

  useEffect(() => {
    if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  const isHome = pathname === "/" || pathname === "/home";
  const inCatalog = isHome || pathname.startsWith("/book/");
  const Brand = isHome ? "h1" : "p";

  return (
    <div className="app">
      <nav className="rail" aria-label="Главна навигација">
        {(user ? USER_NAV : PUBLIC_NAV).map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              (to === "/" ? inCatalog : isActive || (to === "/userbook" && pathname === "/incomplete")) ? "rail__link is-active" : "rail__link"
            }
          >
            <Icon size={22} strokeWidth={1.5} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
        <a className="rail__link" href={SITE_URL}>
          <House size={22} strokeWidth={1.5} aria-hidden="true" />
          Сајт
        </a>
        <img className="rail__art" src="/rail.png" alt="" />
      </nav>

      <div className="page">
        <header className="topbar">
          <Link to="/" className="logo" aria-label="ЛОЛА институт, почетна страна библиотеке" />
          <Brand className="topbar__title">Библиотека</Brand>
          <div className="topbar__tools">
            {user && (
              <div className="topbar__user">
                <span>{name}</span>
                <Link to="/logout">Одјава</Link>
              </div>
            )}
            {user && (
              <Link
                to="/requests"
                className="iconbtn bell"
                aria-label={unread.length ? `Захтеви за брисање, нових: ${unread.length}` : "Захтеви за брисање"}
              >
                <Bell size={20} strokeWidth={1.5} aria-hidden="true" />
                {unread.length > 0 && <span className="bell__count">{unread.length}</span>}
              </Link>
            )}
            <button
              type="button"
              className="iconbtn"
              onClick={() => setDark(!dark)}
              aria-label={dark ? "Укључи светлу тему" : "Укључи тамну тему"}
            >
              {dark ? <Sun size={20} strokeWidth={1.5} /> : <Moon size={20} strokeWidth={1.5} />}
            </button>
          </div>
        </header>
        {!isAdmin && unread.length > 0 && pathname !== "/requests" && (
          <p className="notice" role="status">
            <span>
              Захтев за брисање књиге „{unread[0].bookTitle}“ је {unread[0].status === "rejected" ? "одбијен" : "прихваћен"}.
              {unread.length > 1 && ` Нових обавештења: ${unread.length}.`}
            </span>
            <Link to="/requests">Погледај</Link>
          </p>
        )}
        <main>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default Layout;
