import { Navigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

// Wraps the pages of one area. Without a token for that area, go to its login page.
export default function RequireAuth({ area, children }) {
    const token = useAuthStore((state) => state.tokens[area]);
    if (!token) return <Navigate to={`/login/${area}`} replace />;
    return children;
}
