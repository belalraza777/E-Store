import { Outlet } from "react-router-dom";
import { isBoyArea } from "../config/areas";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

// The frame around every page of one area: top bar, links, and the page itself.
// Used as a route element, so the current page appears where <Outlet /> is.
export default function DashboardLayout({ area }) {
    return (
        <div className={isBoyArea(area) ? "layout layout--boy" : "layout"}>
            <Navbar area={area} />
            <div className="layout__body">
                <Sidebar area={area} />
                <main className="layout__main">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
