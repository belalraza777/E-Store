// A message bar. Shows nothing when there is no text.
// type: "error" (red) or "success" (green)
export default function Notice({ type = "error", text }) {
    if (!text) return null;
    return (
        <p className={`notice notice--${type}`} role={type === "error" ? "alert" : "status"}>
            {text}
        </p>
    );
}
