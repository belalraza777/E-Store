import { AREAS } from "../config/areas";
import { useAuthStore } from "../store/authStore";

// Top bar: which area you are in, and the logout button.
// Logging out only clears this area's token. RequireAuth then shows the login page.
export default function Navbar({ area }) {
    const clearToken = useAuthStore((state) => state.clearToken);
    const { label, role } = AREAS[area];

    return (
        <header className="navbar">
            <div>
                <strong>{label}</strong> <span className="navbar__role">{role}</span>
            </div>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => clearToken(area)}>
                Log out
            </button>
        </header>
    );
}
