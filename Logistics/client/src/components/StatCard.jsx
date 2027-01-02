// One number on a dashboard. tone: gray, blue, green, amber, red, purple
export default function StatCard({ label, value, hint, tone = "gray" }) {
    return (
        <div className={`stat stat--${tone}`}>
            <p className="stat__value">{value}</p>
            <p className="stat__label">{label}</p>
            {hint && <p className="stat__hint">{hint}</p>}
        </div>
    );
}
