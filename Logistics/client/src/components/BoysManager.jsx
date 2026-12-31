import { useState } from "react";
import useFetch from "../hooks/useFetch";
import { cityName } from "../lib/format";
import DataTable from "./DataTable";
import Notice from "./Notice";

// The "boys" page for Pickup and Delivery admins. Both pages are the same,
// so they share this component and only pass in their own API functions.
//
//   listBoys, createBoy, updateBoy   functions from pickupService or deliveryService
//   openKey                          the open-work field in the reply ("openPickups" or "openParcels")
//   openLabel                        the column title for it
export default function BoysManager({ title, listBoys, createBoy, updateBoy, openKey, openLabel }) {
    const { data: boys, loading, error, reload } = useFetch(listBoys);
    const [form, setForm] = useState({ name: "", phone: "", city: "", password: "" });
    const [message, setMessage] = useState({ type: "", text: "" });
    const [saving, setSaving] = useState(false);

    const setField = (field) => (event) => setForm({ ...form, [field]: event.target.value });

    const handleCreate = async (event) => {
        event.preventDefault();
        setSaving(true);
        setMessage({ type: "", text: "" });
        try {
            await createBoy({
                name: form.name.trim(),
                phone: form.phone.trim(),
                city: form.city.trim(),
                password: form.password,
            });
            setForm({ name: "", phone: "", city: "", password: "" });
            setMessage({ type: "success", text: "Boy created." });
            reload();
        } catch (err) {
            setMessage({ type: "error", text: err.message });
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="page">
            <h1>{title}</h1>
            <Notice type={message.type || "error"} text={message.text || error} />

            <section className="card">
                <h2>Add a person</h2>
                <form className="form-grid" onSubmit={handleCreate}>
                    <label className="field">
                        <span>Name</span>
                        <input value={form.name} onChange={setField("name")} required />
                    </label>
                    <label className="field">
                        <span>Phone (login)</span>
                        <input value={form.phone} onChange={setField("phone")} required />
                    </label>
                    <label className="field">
                        <span>City</span>
                        <input value={form.city} onChange={setField("city")} required />
                    </label>
                    <label className="field">
                        <span>Password (8+ characters)</span>
                        <input type="password" value={form.password} onChange={setField("password")} minLength={8} required />
                    </label>
                    <button type="submit" className="btn btn--primary" disabled={saving}>
                        {saving ? "Saving..." : "Add"}
                    </button>
                </form>
            </section>

            <section className="card">
                <h2>All people</h2>
                {loading && !boys ? (
                    <p className="empty">Loading...</p>
                ) : (
                    <DataTable
                        rowKey="id"
                        rows={boys || []}
                        empty="No one added yet."
                        columns={[
                            { key: "name", label: "Name" },
                            { key: "phone", label: "Phone" },
                            { key: "city", label: "City", render: (boy) => cityName(boy.city) },
                            {
                                key: "isActive",
                                label: "Account",
                                render: (boy) => (
                                    <span className={boy.isActive ? "badge badge--green" : "badge badge--gray"}>
                                        {boy.isActive ? "Active" : "Inactive"}
                                    </span>
                                ),
                            },
                            {
                                key: "isOnDuty",
                                label: "Duty",
                                render: (boy) => (
                                    <span className={boy.isOnDuty ? "badge badge--green" : "badge badge--gray"}>
                                        {boy.isOnDuty ? "On duty" : "Off duty"}
                                    </span>
                                ),
                            },
                            { key: openKey, label: openLabel, render: (boy) => boy[openKey] ?? 0 },
                            {
                                key: "actions",
                                label: "Actions",
                                render: (boy) => (
                                    <BoyActions boy={boy} updateBoy={updateBoy} onChanged={reload} onError={setMessage} />
                                ),
                            },
                        ]}
                    />
                )}
            </section>
        </div>
    );
}

// The buttons in one row: activate / deactivate, and reset password.
function BoyActions({ boy, updateBoy, onChanged, onError }) {
    const [showPassword, setShowPassword] = useState(false);
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);

    // Runs one change and reports the result in the page's message bar
    const change = async (changes, successText) => {
        setBusy(true);
        try {
            await updateBoy(boy.id, changes);
            onError({ type: "success", text: successText });
            onChanged();
            return true;
        } catch (err) {
            onError({ type: "error", text: err.message });
            return false;
        } finally {
            setBusy(false);
        }
    };

    const savePassword = async () => {
        const saved = await change({ password }, "Password changed.");
        if (saved) {
            setPassword("");
            setShowPassword(false);
        }
    };

    return (
        <div className="row-actions">
            <button
                type="button"
                className="btn btn--small"
                disabled={busy}
                onClick={() => change({ isActive: !boy.isActive }, boy.isActive ? "Deactivated." : "Activated.")}
            >
                {boy.isActive ? "Deactivate" : "Activate"}
            </button>
            {showPassword ? (
                <>
                    <input
                        type="password"
                        placeholder="New password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        minLength={8}
                    />
                    <button type="button" className="btn btn--small btn--primary" disabled={busy || password.length < 8} onClick={savePassword}>
                        Save
                    </button>
                </>
            ) : (
                <button type="button" className="btn btn--small" onClick={() => setShowPassword(true)}>
                    Reset password
                </button>
            )}
        </div>
    );
}
