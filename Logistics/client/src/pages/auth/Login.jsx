import { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import Notice from "../../components/Notice";
import { AREAS, AREA_KEYS } from "../../config/areas";
import { login } from "../../services/authService";
import { useAuthStore } from "../../store/authStore";

// /login          -> choose where to log in
// /login/:area    -> the login form for that area
export default function Login() {
    const { area } = useParams();
    if (!area || !AREAS[area]) return <AreaChooser />;
    return <LoginForm area={area} />;
}

// Five buttons, one for each place you can log in
function AreaChooser() {
    return (
        <div className="auth">
            <h1>Logistics Operations</h1>
            <p className="muted">Choose where you want to log in.</p>
            <div className="chooser">
                {AREA_KEYS.map((key) => (
                    <Link key={key} to={`/login/${key}`} className="chooser__item">
                        <strong>{AREAS[key].label}</strong>
                        <span>{AREAS[key].role}</span>
                    </Link>
                ))}
            </div>
        </div>
    );
}

const FIELD_LABELS = { loginId: "Login ID", phone: "Phone number", password: "Password" };

function LoginForm({ area }) {
    const navigate = useNavigate();
    const token = useAuthStore((state) => state.tokens[area]);
    const setToken = useAuthStore((state) => state.setToken);
    const { label, role, fields, home } = AREAS[area];

    const [values, setValues] = useState({ loginId: "", phone: "", password: "" });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    // Already logged in: go straight to the area
    if (token) return <Navigate to={home} replace />;

    const handleSubmit = async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            // send only the fields this area needs (the password is never trimmed)
            const body = {};
            for (const field of fields) {
                body[field] = field === "password" ? values[field] : values[field].trim();
            }
            const newToken = await login(area, body);
            setToken(area, newToken);
            navigate(home, { replace: true });
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="auth">
            <h1>
                {label} {role}
            </h1>
            <form className="card auth__form" onSubmit={handleSubmit}>
                <Notice text={error} />
                {fields.map((field) => (
                    <label className="field" key={field}>
                        <span>{FIELD_LABELS[field]}</span>
                        <input
                            type={field === "password" ? "password" : "text"}
                            value={values[field]}
                            onChange={(event) => setValues({ ...values, [field]: event.target.value })}
                            autoComplete={field === "password" ? "current-password" : "username"}
                            required
                        />
                    </label>
                ))}
                <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
                    {busy ? "Logging in..." : "Log in"}
                </button>
            </form>
            <p>
                <Link to="/login">Choose another area</Link>
            </p>
        </div>
    );
}
