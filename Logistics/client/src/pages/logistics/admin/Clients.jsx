import { useState } from "react";
import DataTable from "../../../components/DataTable";
import Notice from "../../../components/Notice";
import useFetch from "../../../hooks/useFetch";
import { formatTime } from "../../../lib/format";
import { createClient, listClients, setClientActive } from "../../../services/clientService";

// Clients are the shops that send shipments (E-Store and others later).
// Creating a client gives it an API key and a webhook secret. They are shown only once.
export default function Clients() {
    const { data: clients, loading, error, reload } = useFetch(listClients);
    const [form, setForm] = useState({ name: "", webhookUrl: "" });
    const [message, setMessage] = useState({ type: "", text: "" });
    const [saving, setSaving] = useState(false);
    const [credentials, setCredentials] = useState(null); // shown once after creating

    const handleCreate = async (event) => {
        event.preventDefault();
        setSaving(true);
        setMessage({ type: "", text: "" });
        try {
            const created = await createClient({ name: form.name.trim(), webhookUrl: form.webhookUrl.trim() });
            setCredentials(created);
            setForm({ name: "", webhookUrl: "" });
            reload();
        } catch (err) {
            setMessage({ type: "error", text: err.message });
        } finally {
            setSaving(false);
        }
    };

    const toggle = async (client) => {
        try {
            await setClientActive(client._id, !client.isActive);
            reload();
        } catch (err) {
            setMessage({ type: "error", text: err.message });
        }
    };

    return (
        <div className="page">
            <h1>Clients</h1>
            <Notice type={message.type || "error"} text={message.text || error} />

            {credentials && (
                <section className="card card--warning">
                    <h2>Save these now: {credentials.name}</h2>
                    <p>They are shown only once. Put them in the client's settings.</p>
                    <Secret label="API key" value={credentials.apiKey} />
                    <Secret label="Webhook secret" value={credentials.webhookSecret} />
                    <p className="muted">
                        For E-Store: COURIER_API_KEY = the API key, LOGISTICS_WEBHOOK_SECRET = the webhook secret.
                    </p>
                    <button type="button" className="btn btn--small" onClick={() => setCredentials(null)}>
                        I saved them
                    </button>
                </section>
            )}

            <section className="card">
                <h2>Add a client</h2>
                <form className="form-grid" onSubmit={handleCreate}>
                    <label className="field">
                        <span>Name</span>
                        <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
                    </label>
                    <label className="field">
                        <span>Webhook URL (where status updates go)</span>
                        <input
                            type="url"
                            value={form.webhookUrl}
                            onChange={(event) => setForm({ ...form, webhookUrl: event.target.value })}
                            placeholder="https://shop.example.com/webhooks/courier"
                            required
                        />
                    </label>
                    <button type="submit" className="btn btn--primary" disabled={saving}>
                        {saving ? "Creating..." : "Create client"}
                    </button>
                </form>
            </section>

            <section className="card">
                <h2>All clients</h2>
                {loading && !clients ? (
                    <p className="empty">Loading...</p>
                ) : (
                    <DataTable
                        rows={clients || []}
                        empty="No clients yet."
                        columns={[
                            { key: "name", label: "Name" },
                            { key: "webhookUrl", label: "Webhook URL" },
                            {
                                key: "isActive",
                                label: "Status",
                                render: (client) => (
                                    <span className={client.isActive ? "badge badge--green" : "badge badge--gray"}>
                                        {client.isActive ? "Active" : "Disabled"}
                                    </span>
                                ),
                            },
                            { key: "createdAt", label: "Created", render: (client) => formatTime(client.createdAt) },
                            {
                                key: "actions",
                                label: "",
                                render: (client) => (
                                    <button type="button" className="btn btn--small" onClick={() => toggle(client)}>
                                        {client.isActive ? "Disable" : "Enable"}
                                    </button>
                                ),
                            },
                        ]}
                    />
                )}
            </section>
        </div>
    );
}

// A value with a Copy button
function Secret({ label, value }) {
    const [copied, setCopied] = useState(false);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
        } catch {
            setCopied(false); // clipboard blocked: the user can still select the text
        }
    };

    return (
        <div className="secret">
            <span className="muted">{label}</span>
            <code>{value}</code>
            <button type="button" className="btn btn--small" onClick={copy}>
                {copied ? "Copied" : "Copy"}
            </button>
        </div>
    );
}
