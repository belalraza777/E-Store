import { useState } from "react";
import { Link } from "react-router-dom";
import useFetch from "../hooks/useFetch";
import { cityName } from "../lib/format";
import DutyToggle from "./DutyToggle";
import Notice from "./Notice";
import StatCard from "./StatCard";

// The home page of a pickup boy or a delivery boy. Both are the same,
// so they share this component and pass in their own API functions.
//
//   getMe, setDuty, listWork   functions from pickupService or deliveryService
//   workName                   "pickups" or "deliveries"
//   workPath                   where the work list page is
//   openStatuses               which statuses count as "still to do"
export default function BoyHome({ getMe, setDuty, listWork, workName, workPath, openStatuses }) {
    const me = useFetch(getMe);
    const work = useFetch(listWork);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const changeDuty = async (isOnDuty) => {
        setBusy(true);
        setError("");
        try {
            await setDuty(isOnDuty);
            me.reload();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const list = work.data || [];
    const todo = list.filter((item) => openStatuses.includes(item.status)).length;

    return (
        <div className="page">
            <Notice text={error || me.error || work.error} />

            {me.data && (
                <section className="card">
                    <h1>Hello, {me.data.name}</h1>
                    <p className="muted">
                        {cityName(me.data.city)} · {me.data.phone}
                    </p>
                    <DutyToggle isOnDuty={me.data.isOnDuty} busy={busy} onChange={changeDuty} />
                    <p className="muted">You only get new work while you are on duty.</p>
                </section>
            )}

            <div className="stat-grid">
                <StatCard label={`Open ${workName}`} value={todo} tone="amber" />
                <StatCard label="Finished" value={list.length - todo} tone="green" />
            </div>

            <Link className="btn btn--primary btn--block" to={workPath}>
                Open my {workName}
            </Link>
        </div>
    );
}
