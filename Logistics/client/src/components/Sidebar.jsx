import { NavLink } from "react-router-dom";
import { AREAS } from "../config/areas";

// Page links for one area. On a phone it becomes a row under the top bar.
export default function Sidebar({ area }) {
    return (
        <nav className="sidebar">
            {AREAS[area].nav.map((item) => (
                <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => (isActive ? "sidebar__link is-active" : "sidebar__link")}
                >
                    {item.label}
                </NavLink>
            ))}
        </nav>
    );
}
