const TOKEN_KEY = "courierStaffToken";

const loginPanel = document.querySelector("#login-panel");
const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");
const staffPanel = document.querySelector("#staff-panel");
const staffMessage = document.querySelector("#staff-message");
const logoutButton = document.querySelector("#logout-button");
const statusFilter = document.querySelector("#status-filter");
const parcelList = document.querySelector("#parcel-list");
const refreshButton = document.querySelector("#refresh-button");
const boysByCity = new Map();

// Send an API request and handle errors or an expired staff session.
async function api(path, options = {}, useToken = true) {
    const headers = { Accept: "application/json" };
    const token = useToken ? sessionStorage.getItem(TOKEN_KEY) : null;
    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.body !== undefined) headers["Content-Type"] = "application/json";

    const response = await fetch(path, {
        ...options,
        headers: { ...headers, ...options.headers },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });

    const responseText = await response.text();
    let data = {};
    if (responseText) {
        try {
            data = JSON.parse(responseText);
        } catch {
            data = { message: responseText };
        }
    }

    if (response.status === 401 && useToken) {
        sessionStorage.removeItem(TOKEN_KEY);
        window.location.assign("/staff.html");
        throw new Error("Your session expired. Please sign in again.");
    }
    if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
    return data;
}

// Show a message above the panel.
function showMessage(element, message, type = "info") {
    element.textContent = message;
    element.className = `message${type === "info" ? "" : ` message--${type}`}`;
    element.hidden = false;
}

// Turn a date into text that is easy to read.
function formatTime(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Time unavailable" : date.toLocaleString();
}

// Make a status easier to read by replacing underscores with spaces.
function formatStatus(value) {
    return String(value || "unknown").replace(/_/g, " ");
}

// Add one label and value to a parcel's details.
function addDetail(parent, label, value) {
    const line = document.createElement("p");
    line.className = "detail-line";
    const title = document.createElement("strong");
    title.textContent = `${label}: `;
    line.append(title, document.createTextNode(value || "—"));
    parent.append(line);
}

// Build the parcel's status history as a list.
function createTimeline(history = []) {
    const list = document.createElement("ol");
    list.className = "timeline";
    for (const event of history) {
        const item = document.createElement("li");
        item.className = "timeline-item";
        const status = document.createElement("strong");
        status.textContent = formatStatus(event.status);
        const time = document.createElement("time");
        time.dateTime = event.at || "";
        time.textContent = formatTime(event.at);
        item.append(status, time);
        list.append(item);
    }
    return list;
}

// Get the available delivery people for a city and reuse the result.
async function getAvailableBoys(city) {
    const normalizedCity = city.trim().toLowerCase();
    if (!boysByCity.has(normalizedCity)) {
        const query = new URLSearchParams({ city: normalizedCity });
        const boys = await api(`/delivery-boys/available?${query}`);
        boysByCity.set(normalizedCity, boys);
    }
    return boysByCity.get(normalizedCity);
}

// Add the available delivery people to the hand-over dropdown.
async function fillBoyOptions(select, city) {
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Choose a delivery person";
    select.append(placeholder);

    try {
        const boys = await getAvailableBoys(city);
        if (!boys.length) {
            placeholder.textContent = "No available delivery people";
            return;
        }
        for (const boy of boys) {
            const option = document.createElement("option");
            option.value = boy.id;
            option.textContent = `${boy.name} — ${boy.phone} (${boy.openParcels} open)`;
            select.append(option);
        }
    } catch (error) {
        placeholder.textContent = "Could not load delivery people";
        showMessage(staffMessage, error.message, "error");
    }
}

// Build one parcel card with details, history, and the right staff action.
function createParcelCard(parcel) {
    const card = document.createElement("article");
    card.className = "parcel-card";

    const heading = document.createElement("div");
    heading.className = "parcel-heading";
    const title = document.createElement("h2");
    title.textContent = `Order ${parcel.orderId}`;
    const badge = document.createElement("span");
    badge.className = `status-pill${parcel.status === "cancelled" ? " status-pill--cancelled" : ""}`;
    badge.textContent = formatStatus(parcel.status);
    heading.append(title, badge);
    card.append(heading);

    const details = document.createElement("div");
    details.className = "parcel-details";
    addDetail(details, "Customer", parcel.customerName);
    addDetail(details, "Phone", parcel.customerPhone);
    addDetail(details, "Address", parcel.address);
    addDetail(details, "City", parcel.city);
    addDetail(details, "Postal code", parcel.postalCode);
    addDetail(details, "COD amount", `₹${Number(parcel.codAmount || 0).toLocaleString("en-IN")}`);
    addDetail(
        details,
        "Delivery status",
        !parcel.deliveryStatus || parcel.deliveryStatus === "none"
            ? "Not sent"
            : formatStatus(parcel.deliveryStatus)
    );
    addDetail(details, "COD collected", parcel.codCollected ? "Yes" : "No");
    addDetail(details, "Failure reason", parcel.failReason);
    if (parcel.deliveryBoyName) addDetail(details, "Delivery person", parcel.deliveryBoyName);
    card.append(details);

    const timelineHeading = document.createElement("h3");
    timelineHeading.className = "timeline-title";
    timelineHeading.textContent = "Parcel timeline";
    card.append(timelineHeading, createTimeline(parcel.statusHistory));

    if (parcel.status === "received") {
        const actions = document.createElement("div");
        actions.className = "parcel-actions";
        const packButton = document.createElement("button");
        packButton.className = "button";
        packButton.type = "button";
        packButton.textContent = "Mark packed";
        packButton.addEventListener("click", () => updateParcel(parcel._id, { status: "packed" }));
        actions.append(packButton);
        card.append(actions);
    }

    if (parcel.status === "packed") {
        const actions = document.createElement("div");
        actions.className = "parcel-actions";
        const label = document.createElement("label");
        label.textContent = "Available delivery people";
        const select = document.createElement("select");
        select.disabled = true;
        label.append(select);
        const handoverButton = document.createElement("button");
        handoverButton.className = "button";
        handoverButton.type = "button";
        handoverButton.textContent = "Hand over";
        handoverButton.disabled = true;
        select.addEventListener("change", () => {
            handoverButton.disabled = !select.value;
        });
        handoverButton.addEventListener("click", () => {
            if (select.value) {
                updateParcel(parcel._id, { status: "handed_over", deliveryBoyId: select.value });
            }
        });
        actions.append(label, handoverButton);
        card.append(actions);
        fillBoyOptions(select, parcel.city).then(() => {
            select.disabled = false;
        });
    }

    if (parcel.status === "handed_over" && parcel.deliveryStatus === "failed") {
        const actions = document.createElement("div");
        actions.className = "parcel-actions";
        const label = document.createElement("label");
        label.textContent = "Choose a delivery person for the retry";
        const select = document.createElement("select");
        select.disabled = true;
        label.append(select);
        const retryButton = document.createElement("button");
        retryButton.className = "button";
        retryButton.type = "button";
        retryButton.textContent = "Reassign and retry";
        retryButton.disabled = true;
        select.addEventListener("change", () => {
            retryButton.disabled = !select.value;
        });
        retryButton.addEventListener("click", () => {
            if (select.value) retryFailedDelivery(parcel._id, select.value);
        });
        actions.append(label, retryButton);
        card.append(actions);
        fillBoyOptions(select, parcel.city).then(() => {
            select.disabled = false;
        });
    }

    return card;
}

// Replace the parcel list with the latest results.
function renderParcels(parcels) {
    parcelList.replaceChildren();
    if (!parcels.length) {
        const empty = document.createElement("p");
        empty.className = "empty-state";
        empty.textContent = "No parcels match this filter.";
        parcelList.append(empty);
        return;
    }
    for (const parcel of parcels) parcelList.append(createParcelCard(parcel));
}

// Load parcels using the selected status filter.
async function loadParcels() {
    staffMessage.hidden = true;
    boysByCity.clear();
    const query = new URLSearchParams();
    if (statusFilter.value) query.set("status", statusFilter.value);
    try {
        const suffix = query.toString() ? `?${query}` : "";
        const parcels = await api(`/parcels${suffix}`);
        renderParcels(parcels);
        return true;
    } catch (error) {
        showMessage(staffMessage, error.message, "error");
        return false;
    }
}

// Save a parcel status change, then refresh the list.
async function updateParcel(parcelId, update) {
    try {
        await api(`/parcels/${encodeURIComponent(parcelId)}/status`, {
            method: "PATCH",
            body: update,
        });
        const refreshed = await loadParcels();
        if (refreshed) showMessage(staffMessage, "Parcel updated.", "success");
    } catch (error) {
        showMessage(staffMessage, error.message, "error");
    }

    async function retryFailedDelivery(parcelId, deliveryBoyId) {
        try {
            await api(`/parcels/${encodeURIComponent(parcelId)}/retry-delivery`, {
                method: "POST",
                body: { deliveryBoyId },
            });
            const refreshed = await loadParcels();
            if (refreshed) showMessage(staffMessage, "Delivery reassigned for another attempt.", "success");
        } catch (error) {
            showMessage(staffMessage, error.message, "error");
        }
    }
}

// Sign staff in and show the parcel list.
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginMessage.hidden = true;
    const loginId = document.querySelector("#login-id").value.trim();
    const password = document.querySelector("#password").value;
    try {
        const result = await api("/auth/login", {
            method: "POST",
            body: { loginId, password },
        }, false);
        sessionStorage.setItem(TOKEN_KEY, result.token);
        loginForm.reset();
        loginPanel.hidden = true;
        staffPanel.hidden = false;
        logoutButton.hidden = false;
        await loadParcels();
    } catch (error) {
        showMessage(loginMessage, error.message, "error");
    }
});

// Clear the saved token and return to the sign-in form.
logoutButton.addEventListener("click", () => {
    sessionStorage.removeItem(TOKEN_KEY);
    staffPanel.hidden = true;
    logoutButton.hidden = true;
    loginPanel.hidden = false;
    parcelList.replaceChildren();
});

// Reload parcels when staff refreshes or changes the status filter.
refreshButton.addEventListener("click", loadParcels);
statusFilter.addEventListener("change", loadParcels);

// Restore the signed-in view when a staff token is already saved.
if (sessionStorage.getItem(TOKEN_KEY)) {
    loginPanel.hidden = true;
    staffPanel.hidden = false;
    logoutButton.hidden = false;
    loadParcels();
}
