const tokenKey = "logisticsStaffToken";
document.addEventListener("alpine:init", () => {
    Alpine.data("courierUi", () => ({
        online: navigator.onLine,
        init() {
            window.addEventListener("online", () => { this.online = true; });
            window.addEventListener("offline", () => { this.online = false; });
        },
    }));
});
const loginPanel = document.getElementById("login-panel");
const operations = document.getElementById("operations");
// const message = document.getElementById("message");
const shipmentsContainer = document.getElementById("shipments");
const outboxContainer = document.getElementById("outbox");
let shipments = [];

const showMessage = (text, isError = false) => {
    // const message = document.getElementById("message");
    // message.textContent = text;
    // message.className = `message ${isError ? "message--error" : "message--success"}`;
    alert(text);
};

const api = async (path, options = {}, authenticated = true) => {
    const headers = { Accept: "application/json" };
    const token = authenticated ? sessionStorage.getItem(tokenKey) : null;
    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.body !== undefined) headers["Content-Type"] = "application/json";
    const response = await fetch(path, {
        ...options,
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && authenticated) {
        logout();
        throw new Error("Your session expired. Please sign in again.");
    }
    if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
    return data;
};

const addText = (parent, tag, text, className) => {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    parent.append(element);
    return element;
};

const createAction = (parent, text, callback, disabled = false) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button";
    button.textContent = text;
    button.disabled = disabled;
    button.addEventListener("click", () => callback().catch((error) => showMessage(error.message, true)));
    parent.append(button);
    return button;
};

const printDeliveryLabel = (code) => {
    const label = document.createElement("section");
    label.className = "print-label";
    label.append(window.createQrSvg(code, "Delivery QR code"));
    addText(label, "strong", code);
    document.body.append(label);
    window.print();
    label.remove();
};

const updateShipment = async (path, method, body, messageText) => {
    await api(path, { method, body });
    await loadShipments();
    showMessage(messageText);
};

const addBoyAssignment = async (card, shipment, kind) => {
    const city = kind === "pickup" ? shipment.sender.city : shipment.receiver.city;
    const result = await api(`/admin/available-boys?kind=${kind}&city=${encodeURIComponent(city)}`);
    const label = document.createElement("label");
    label.textContent = `Available ${kind} people`;
    const select = document.createElement("select");
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Choose a person";
    select.append(placeholder);
    for (const boy of result) {
        const option = document.createElement("option");
        option.value = boy.id;
        option.textContent = `${boy.name} · ${boy.phone} · ${boy.openPickups ?? boy.openParcels ?? 0} open`;
        select.append(option);
    }
    label.append(select);
    card.append(label);
    createAction(card, kind === "pickup" ? "Assign pickup" : "Assign delivery", async () => {
        if (!select.value) throw new Error("Choose an available person first");
        const path = kind === "pickup"
            ? `/admin/shipments/${encodeURIComponent(shipment._id)}/pickup-assignment`
            : `/admin/shipments/${encodeURIComponent(shipment._id)}/delivery-assignment`;
        await updateShipment(
            path,
            "PUT",
            { [`${kind}BoyId`]: select.value },
            `${kind === "pickup" ? "Pickup" : "Delivery"} person assigned.`,
        );
    });
};

const addShipmentActions = async (card, shipment) => {
    if (["created", "pickup_assigned"].includes(shipment.status)) {
        try {
            await addBoyAssignment(card, shipment, "pickup");
        } catch (error) {
            addText(card, "p", error.message, "message--error");
        }
    }
    if (shipment.status === "at_warehouse") {
        createAction(card, "Pack shipment", async () => {
            const result = await api(`/admin/shipments/${encodeURIComponent(shipment._id)}/pack`, {
                method: "POST",
                body: {},
            });
            await loadShipments();
            printDeliveryLabel(result.deliveryCode);
            showMessage("Shipment packed. Print the Delivery label.");
        });
    }
    if (shipment.status === "packed") {
        try {
            await addBoyAssignment(card, shipment, "delivery");
        } catch (error) {
            addText(card, "p", error.message, "message--error");
        }
        createAction(card, "Print delivery label", async () => {
            const result = await api(`/admin/shipments/${encodeURIComponent(shipment._id)}/pack`, {
                method: "POST",
                body: {},
            });
            printDeliveryLabel(result.deliveryCode);
        });
    }
    if (shipment.status === "failed") {
        try {
            await addBoyAssignment(card, shipment, "delivery");
        } catch (error) {
            addText(card, "p", error.message, "message--error");
        }
    }
}

const renderShipments = async () => {
    shipmentsContainer.replaceChildren();
    for (const shipment of shipments) {
        const card = document.createElement("article");
        card.className = "parcel-card";
        const heading = document.createElement("div");
        heading.className = "parcel-heading";
        addText(heading, "h2", `Reference ${shipment.clientReference}`);
        addText(heading, "span", shipment.status.replace(/_/g, " "), "status-pill");
        card.append(heading);
        addText(card, "p", `Pickup: ${shipment.sender.name} · ${shipment.sender.phone} · ${shipment.sender.address}, ${shipment.sender.city}`);
        addText(card, "p", `Delivery: ${shipment.receiver.name} · ${shipment.receiver.phone} · ${shipment.receiver.address}, ${shipment.receiver.city}`);
        addText(card, "p", `COD to collect: ₹${Number(shipment.codAmount || 0).toLocaleString("en-IN")}`);
        if (shipment.pickupCode) addText(card, "p", `Pickup code: ${shipment.pickupCode}`);
        if (shipment.deliveryBoyName) addText(card, "p", `Delivery person: ${shipment.deliveryBoyName} · ${shipment.deliveryBoyPhone || ""}`);
        if (shipment.failReason) addText(card, "p", `Failure: ${shipment.failReason}`);
        const timeline = document.createElement("ol");
        timeline.className = "timeline";
        for (const event of shipment.statusHistory || []) {
            const item = document.createElement("li");
            item.textContent = `${event.status.replace(/_/g, " ")} · ${new Date(event.at).toLocaleString()}`;
            timeline.append(item);
        }
        card.append(timeline);
        await addShipmentActions(card, shipment);
        shipmentsContainer.append(card);
    }
    if (!shipments.length) addText(shipmentsContainer, "p", "No shipments match these filters.", "empty-state");
};

const loadShipments = async () => {
    const query = new URLSearchParams();
    const status = document.getElementById("status-filter").value;
    const search = document.getElementById("search").value.trim();
    if (status) query.set("status", status);
    if (search) query.set("search", search);
    shipments = await api(`/admin/shipments?${query}`);
    await renderShipments();
    await loadOutbox();
};

const loadOutbox = async () => {
    const messages = await api("/admin/outbox");
    outboxContainer.replaceChildren();
    for (const item of messages) {
        const row = document.createElement("div");
        addText(row, "span", `${item.shipment?.clientReference || "Shipment"} · ${item.payload.status} · ${item.attempts} attempts`);
        createAction(row, "Retry", async () => {
            await api(`/admin/outbox/${encodeURIComponent(item._id)}/retry`, {
                method: "POST",
                body: {},
            });
            await loadOutbox();
            showMessage("Message queued for retry.");
        });
        outboxContainer.append(row);
    }
    if (!messages.length) addText(outboxContainer, "p", "No failed messages.");
};

const loadLegacyParcels = async () => {
    const status = document.getElementById("status-filter").value;
    const query = status && ["received", "packed", "handed_over", "cancelled"].includes(status)
        ? `?status=${encodeURIComponent(status)}`
        : "";
    const parcels = await api(`/parcels${query}`);
    legacyContainer.replaceChildren();
    for (const parcel of parcels) {
        const card = document.createElement("article");
        card.className = "parcel-card";
        addText(card, "h3", `Order ${parcel.orderId} · ${parcel.status.replace(/_/g, " ")}`);
        addText(card, "p", `${parcel.customerName} · ${parcel.customerPhone} · ${parcel.address}, ${parcel.city}`);
        if (parcel.status === "received") {
            createAction(card, "Mark packed", async () => {
                await api(`/parcels/${encodeURIComponent(parcel._id)}/status`, {
                    method: "PATCH",
                    body: { status: "packed" },
                });
                await loadShipments();
                showMessage("Legacy parcel packed.");
            });
        }
        if (parcel.status === "packed") {
            await addLegacyDeliveryAssignment(card, parcel, false);
        }
        if (parcel.status === "handed_over" && parcel.deliveryStatus === "failed") {
            await addLegacyDeliveryAssignment(card, parcel, true);
        }
        legacyContainer.append(card);
    }
    if (!parcels.length) addText(legacyContainer, "p", "No older parcels need action.");
};

const addLegacyDeliveryAssignment = async (card, parcel, retry) => {
    try {
        const boys = await api(`/delivery-boys/available?city=${encodeURIComponent(parcel.city)}`);
        const label = document.createElement("label");
        label.textContent = "Available delivery people";
        const select = document.createElement("select");
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Choose a person";
        select.append(placeholder);
        for (const boy of boys) {
            const option = document.createElement("option");
            option.value = boy.id;
            option.textContent = `${boy.name} · ${boy.phone} · ${boy.openParcels} open`;
            select.append(option);
        }
        label.append(select);
        card.append(label);
        createAction(card, retry ? "Reassign and retry" : "Hand over", async () => {
            if (!select.value) throw new Error("Choose an available person first");
            if (retry) {
                await api(`/parcels/${encodeURIComponent(parcel._id)}/retry-delivery`, {
                    method: "POST",
                    body: { deliveryBoyId: select.value },
                });
            } else {
                await api(`/parcels/${encodeURIComponent(parcel._id)}/status`, {
                    method: "PATCH",
                    body: { status: "handed_over", deliveryBoyId: select.value },
                });
            }
            await loadShipments();
            showMessage("Legacy delivery assignment updated.");
        });
    } catch (error) {
        addText(card, "p", error.message, "message--error");
    }
};


const clientsContainer = document.getElementById("clients-list");
const credentialsPanel = document.getElementById("client-credentials");
const credentialsValue = document.getElementById("client-credentials-value");
let latestClientCredentials = "";

const loadClients = async () => {
    const result = await api("/admin/clients");
    clientsContainer.replaceChildren();

    for (const client of result.data) {
        const row = document.createElement("div");
        row.className = "client-row";
        const details = document.createElement("div");
        addText(details, "strong", client.name);
        addText(details, "p", client.webhookUrl, "client-url");
        addText(details, "span", client.isActive ? "Active" : "Disabled",
            client.isActive ? "client-status client-status--active" : "client-status");
        row.append(details);

        createAction(row, client.isActive ? "Disable" : "Enable", async () => {
            await api(`/admin/clients/${encodeURIComponent(client._id)}/status`, {
                method: "PATCH",
                body: { isActive: !client.isActive },
            });
            await loadClients();
            showMessage(`Client ${client.isActive ? "disabled" : "enabled"}.`);
        }, false);

        clientsContainer.append(row);
    }

    if (!result.data.length) addText(clientsContainer, "p", "No platforms registered yet.", "empty-state");
};

document.getElementById("client-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);

    try {
        const result = await api("/admin/clients", {
            method: "POST",
            body: {
                name: fields.get("name"),
                webhookUrl: fields.get("webhookUrl"),
            },
        });

        latestClientCredentials = JSON.stringify({
            name: result.data.name,
            apiKey: result.data.apiKey,
            webhookSecret: result.data.webhookSecret,
            webhookUrl: result.data.webhookUrl,
        }, null, 2);

        credentialsValue.textContent = latestClientCredentials;
        credentialsPanel.hidden = false;
        form.reset();
        await loadClients();
        showMessage("Client created. Copy and securely share its credentials.");
    } catch (error) {
        showMessage(error.message, true);
    }
});

document.getElementById("copy-client-credentials").addEventListener("click", async () => {
    if (!latestClientCredentials) return;
    try {
        await navigator.clipboard.writeText(latestClientCredentials);
        showMessage("Client credentials copied.");
    } catch {
        showMessage("Copy failed. Select and copy the credentials manually.", true);
    }
});

const logout = () => {
    sessionStorage.removeItem(tokenKey);
    loginPanel.hidden = false;
    operations.hidden = true;
    document.getElementById("logout").hidden = true;
};

document.getElementById("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    try {
        const result = await api("/auth/login", {
            method: "POST",
            body: { loginId: fields.get("loginId"), password: fields.get("password") },
        }, false);
        sessionStorage.setItem(tokenKey, result.token);
        loginPanel.hidden = true;
        operations.hidden = false;
        document.getElementById("logout").hidden = false;
        await loadShipments();
        await loadClients();
        showMessage("Signed in.");
    } catch (error) {
        showMessage(error.message, true);
    }
});

document.getElementById("receive-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
        await api("/admin/warehouse/receive", {
            method: "POST",
            body: { pickupCode: document.getElementById("receive-code").value.trim().toUpperCase() },
        });
        form.reset();
        await loadShipments();
        showMessage("Shipment received at the warehouse.");
    } catch (error) {
        showMessage(error.message, true);
    }
});

document.getElementById("scan-receive-code").addEventListener("click", async () => {
    try {
        document.getElementById("receive-code").value =
            await window.scanLogisticsQr(/^PK-[A-F0-9]{8}$/i);
    } catch (error) {
        if (error.message !== "QR scan cancelled.") showMessage(error.message, true);
    }
});

document.getElementById("logout").addEventListener("click", logout);
document.getElementById("refresh").addEventListener("click", () => loadShipments().catch((error) => showMessage(error.message, true)));
document.getElementById("status-filter").addEventListener("change", () => loadShipments().catch((error) => showMessage(error.message, true)));
document.getElementById("search").addEventListener("change", () => loadShipments().catch((error) => showMessage(error.message, true)));

if (sessionStorage.getItem(tokenKey)) {
    loginPanel.hidden = true;
    operations.hidden = false;
    document.getElementById("logout").hidden = false;
    Promise.all([loadShipments(), loadClients()]).catch((error) => {
        logout();
        showMessage(error.message, true);
    });
}
