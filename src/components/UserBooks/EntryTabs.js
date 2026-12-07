import React from "react";
import { NavLink } from "react-router-dom";

const tabClass = ({ isActive }) => (isActive ? "tab is-active" : "tab");

function EntryTabs() {
  return (
    <nav className="tabs tabs--page" aria-label="Уноси">
      <NavLink to="/userbook" className={tabClass}>
        Моји уноси
      </NavLink>
      <NavLink to="/incomplete" className={tabClass}>
        За допуну
      </NavLink>
    </nav>
  );
}

export default EntryTabs;
