const TOKEN_KEY = "deliveryBoyToken";

const loginPanel = document.querySelector("#login-panel");
const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");
const boyPanel = document.querySelector("#boy-panel");
const boyMessage = document.querySelector("#boy-message");
const logoutButton = document.querySelector("#logout-button");
const boyName = document.querySelector("#boy-name");
const boyLocation = document.querySelector("#boy-location");
const dutyToggle = document.querySelector("#duty-toggle");
const dutyLabel = document.querySelector("#duty-label");
const statusFilter = document.querySelector("#status-filter");
const parcelList = document.querySelector("#parcel-list");
const refreshButton = document.querySelector("#refresh-button");

// Send a delivery-person API request using the saved token.
function boyApi(path, options = {}) {
    return api(path, options, TOKEN_KEY, "/boy.html");
}

// Update the duty toggle and its label.
function setDutyState(isOnDuty) {
    dutyToggle.checked = isOnDuty;
    dutyLabel.textContent = isOnDuty ? "On duty" : "Off duty";
    dutyToggle.setAttribute("aria-label", isOnDuty ? "Turn duty off" : "Turn duty on");
}

// Load the signed-in delivery person's name, city, phone, and duty status.
async function loadProfile() {
    const profile = await boyApi("/me");
    boyName.textContent = profile.name;
    boyLocation.textContent = `${profile.city} · ${profile.phone}`;
    setDutyState(profile.isOnDuty);
}

// Build one parcel card with its details, history, and available actions.
function createParcelCard(parcel) {
    const card = document.createElement("article");
    card.className = "card boy-parcel-card";

    const heading = document.createElement("div");
    heading.className = "card-heading";
    heading.append(
        createTextElement("h3", "", `Order ${parcel.orderId}`),
        createTextElement("span", `status-pill status-pill--${parcel.status}`, formatStatus(parcel.status))
    );
    card.append(heading);

    const details = document.createElement("div");
    details.className = "details-grid";
    addDetailLine(details, "Customer", parcel.customerName);
    addDetailLine(details, "Phone", parcel.customerPhone);
    addDetailLine(details, "Address", parcel.address);
    addDetailLine(details, "City", parcel.city);
    addDetailLine(details, "Postal code", parcel.postalCode);
    addDetailLine(details, "COD amount", `₹${Number(parcel.codAmount || 0).toLocaleString("en-IN")}`);
    if (parcel.codAmount > 0) {
        addDetailLine(details, "Cash collected", parcel.codCollected ? "Yes" : "No");
    }
    if (parcel.failReason) addDetailLine(details, "Failure reason", parcel.failReason);
    card.append(details);

    card.append(createTextElement("h3", "timeline-title", "Parcel timeline"));
    card.append(createTimeline(parcel.statusHistory));
    const actions = document.createElement("div");
    actions.className = "action-row";

    if (parcel.status === "assigned") {
        const button = createTextElement("button", "button", "Out for delivery");
        button.type = "button";
        button.addEventListener("click", () => updateParcel(parcel, { status: "out_for_delivery" }));
        actions.append(button);
    } else if (parcel.status === "out_for_delivery") {
        const form = document.createElement("form");
        form.className = "delivery-action";
        const deliveredButton = createTextElement("button", "button", "Mark delivered");
        deliveredButton.type = "submit";
        // COD deliveries need a cash confirmation before completion.
        if (parcel.codAmount > 0) {
            const cashLabel = document.createElement("label");
            cashLabel.className = "cash-check";
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            const text = document.createElement("span");
            text.textContent = "Cash collected";
            cashLabel.append(checkbox, text);
            deliveredButton.disabled = true;
            checkbox.addEventListener("change", () => {
                deliveredButton.disabled = !checkbox.checked;
            });
            form.append(cashLabel);
        }
        form.append(deliveredButton);
        form.addEventListener("submit", (event) => {
            event.preventDefault();
            const cashCollected = parcel.codAmount > 0
                ? form.querySelector('input[type="checkbox"]').checked
                : false;
            updateParcel(parcel, { status: "delivered", cashCollected });
        });
        actions.append(form);

        const failureForm = document.createElement("form");
        failureForm.className = "delivery-action failure-form";
        const reasonLabel = document.createElement("label");
        reasonLabel.textContent = "Failure reason";
        const reasonInput = document.createElement("input");
        reasonInput.name = "failReason";
        // The server requires a reason for failed deliveries.
        reasonInput.required = true;
        reasonInput.placeholder = "Explain why delivery failed";
        reasonLabel.append(reasonInput);
        const failedButton = createTextElement("button", "button button--danger", "Mark failed");
        failedButton.type = "submit";
        failureForm.append(reasonLabel, failedButton);
        failureForm.addEventListener("submit", (event) => {
            event.preventDefault();
            updateParcel(parcel, { status: "failed", failReason: reasonInput.value.trim() });
        });
        actions.append(failureForm);
    }

    if (actions.childElementCount) card.append(actions);
    return card;
}

// Replace the parcel list with the latest results.
function renderParcels(parcels) {
    parcelList.replaceChildren();
    if (!parcels.length) {
        parcelList.append(createTextElement("p", "empty-state", "No parcels match this filter."));
        return;
    }
    for (const parcel of parcels) parcelList.append(createParcelCard(parcel));
}

// Load this delivery person's parcels using the selected status filter.
async function loadParcels() {
    const query = new URLSearchParams();
    if (statusFilter.value) query.set("status", statusFilter.value);
    try {
        const suffix = query.toString() ? `?${query}` : "";
        const parcels = await boyApi(`/parcels/mine${suffix}`);
        renderParcels(parcels);
    } catch (error) {
        showMessage(boyMessage, error.message, "error");
    }
}

// Save a parcel status change and reload the parcel list.
async function updateParcel(parcel, update) {
    try {
        await boyApi(`/parcels/${encodeURIComponent(parcel._id)}/status`, {
            method: "PATCH",
            body: update,
        });
        showMessage(boyMessage, `Order ${parcel.orderId} updated.`, "success");
        await loadParcels();
    } catch (error) {
        showMessage(boyMessage, error.message, "error");
    }
}

// Show the signed-in view and load the profile and parcels.
async function openBoyPanel() {
    loginPanel.hidden = true;
    boyPanel.hidden = false;
    logoutButton.hidden = false;
    try {
        await loadProfile();
        await loadParcels();
    } catch (error) {
        showMessage(boyMessage, error.message, "error");
    }
}

// Sign the delivery person in and open their parcel page.
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginMessage.hidden = true;
    const phone = document.querySelector("#phone").value.trim();
    const password = document.querySelector("#password").value;
    try {
        const result = await api("/auth/login", {
            method: "POST",
            body: { phone, password },
        });
        sessionStorage.setItem(TOKEN_KEY, result.token);
        loginForm.reset();
        await openBoyPanel();
    } catch (error) {
        showMessage(loginMessage, error.message, "error");
    }
});

// Save the new duty setting and restore the old one if it fails.
dutyToggle.addEventListener("change", async () => {
    dutyToggle.disabled = true;
    try {
        const profile = await boyApi("/me/duty", {
            method: "PATCH",
            body: { isOnDuty: dutyToggle.checked },
        });
        setDutyState(profile.isOnDuty);
        showMessage(boyMessage, profile.isOnDuty ? "You are now on duty." : "You are now off duty.", "success");
    } catch (error) {
        setDutyState(!dutyToggle.checked);
        showMessage(boyMessage, error.message, "error");
    } finally {
        dutyToggle.disabled = false;
    }
});

// Clear the saved token and return to the sign-in form.
logoutButton.addEventListener("click", () => {
    sessionStorage.removeItem(TOKEN_KEY);
    boyPanel.hidden = true;
    logoutButton.hidden = true;
    loginPanel.hidden = false;
    parcelList.replaceChildren();
});

// Refresh the profile and parcels, or load parcels when the filter changes.
refreshButton.addEventListener("click", async () => {
    try {
        await loadProfile();
        await loadParcels();
    } catch (error) {
        showMessage(boyMessage, error.message, "error");
    }
});
statusFilter.addEventListener("change", loadParcels);

// Restore the delivery-person view when a token is already saved.
if (sessionStorage.getItem(TOKEN_KEY)) openBoyPanel();
