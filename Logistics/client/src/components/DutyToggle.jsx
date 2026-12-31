// The on duty / off duty switch for pickup and delivery boys.
// Only boys who are on duty can be given new work.
export default function DutyToggle({ isOnDuty, busy, onChange }) {
    return (
        <button
            type="button"
            className={isOnDuty ? "duty duty--on" : "duty duty--off"}
            disabled={busy}
            onClick={() => onChange(!isOnDuty)}
        >
            {isOnDuty ? "On duty (tap to go off duty)" : "Off duty (tap to go on duty)"}
        </button>
    );
}
