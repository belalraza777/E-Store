const TOKEN_KEY = "deliveryAdminToken";

const loginPanel = document.querySelector("#login-panel");
const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");
const adminPanel = document.querySelector("#admin-panel");
const adminMessage = document.querySelector("#admin-message");
const logoutButton = document.querySelector("#logout-button");
const createBoyForm = document.querySelector("#create-boy-form");
const boyList = document.querySelector("#boy-list");
const boyCityFilter = document.querySelector("#boy-city-filter");
const parcelList = document.querySelector("#parcel-list");
const parcelStatusFilter = document.querySelector("#parcel-status-filter");
const parcelCityFilter = document.querySelector("#parcel-city-filter");

// Send an admin API request using the saved admin token.
function adminApi(path, options = {}) {
    return api(path, options, TOKEN_KEY, "/admin.html");
}

// Create a labeled input for the edit-delivery-person form.
function createInput(name, labelText, value = "", type = "text", required = true) {
    const label = document.createElement("label");
    label.textContent = labelText;
    const input = document.createElement("input");
    input.name = name;
    input.type = type;
    input.value = value || "";
    input.required = required;
    label.append(input);
    return { label, input };
}

// Build the form used to edit a delivery person's details.
function createBoyEditForm(boy) {
    const form = document.createElement("form");
    form.className = "edit-form";
    const name = createInput("name", "Name", boy.name);
    const phone = createInput("phone", "Phone", boy.phone, "tel");
    const city = createInput("city", "City", boy.city);
    const password = createInput("password", "New password (optional)", "", "password", false);
    form.append(name.label, phone.label, city.label, password.label);

    const actions = document.createElement("div");
    actions.className = "action-row";
    const save = createTextElement("button", "button", "Save changes");
    save.type = "submit";
    const cancel = createTextElement("button", "button button--quiet", "Close");
    cancel.type = "button";
    cancel.addEventListener("click", () => form.remove());
    actions.append(save, cancel);
    form.append(actions);

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const update = {
            name: name.input.value.trim(),
            phone: phone.input.value.trim(),
            city: city.input.value.trim(),
        };
        if (password.input.value) update.password = password.input.value;

        try {
            await adminApi(`/delivery-boys/${encodeURIComponent(boy.id)}`, {
                method: "PATCH",
                body: update,
            });
            showMessage(adminMessage, "Delivery person updated.", "success");
            await loadDeliveryBoys();
        } catch (error) {
            showMessage(adminMessage, error.message, "error");
        }
    });
    return form;
}

// Build one delivery-person card with edit and activate controls.
function createBoyCard(boy) {
    const card = document.createElement("article");
    card.className = "card boy-card";
    const heading = document.createElement("div");
    heading.className = "card-heading";
    const title = createTextElement("h3", "", boy.name);
    const state = createTextElement(
        "span",
        `status-pill status-pill--${boy.isActive ? "active" : "inactive"}`,
        boy.isActive ? "Active" : "Inactive"
    );
    heading.append(title, state);
    card.append(heading);

    const details = document.createElement("div");
    details.className = "details-grid";
    addDetailLine(details, "Phone", boy.phone);
    addDetailLine(details, "City", boy.city);
    addDetailLine(details, "Duty", boy.isOnDuty ? "On duty" : "Off duty");
    addDetailLine(details, "Open parcels", String(boy.openParcels || 0));
    card.append(details);

    const actions = document.createElement("div");
    actions.className = "action-row";
    const edit = createTextElement("button", "button button--quiet", "Edit details");
    edit.type = "button";
    const toggle = createTextElement(
        "button",
        boy.isActive ? "button button--danger" : "button",
        boy.isActive ? "Deactivate" : "Activate"
    );
    toggle.type = "button";
    toggle.addEventListener("click", async () => {
        try {
            await adminApi(`/delivery-boys/${encodeURIComponent(boy.id)}`, {
                method: "PATCH",
                body: { isActive: !boy.isActive },
            });
            showMessage(adminMessage, `Delivery person ${boy.isActive ? "deactivated" : "activated"}.`, "success");
            await loadDeliveryBoys();
        } catch (error) {
            showMessage(adminMessage, error.message, "error");
        }
    });
    const editForm = createBoyEditForm(boy);
    editForm.hidden = true;
    edit.addEventListener("click", () => {
        editForm.hidden = !editForm.hidden;
        if (!editForm.hidden) editForm.querySelector("input").focus();
    });
    actions.append(edit, toggle);
    card.append(actions, editForm);
    return card;
}

// Replace the delivery-person list with the latest results.
function renderDeliveryBoys(boys) {
    boyList.replaceChildren();
    if (!boys.length) {
        boyList.append(createTextElement("p", "empty-state", "No delivery people found."));
        return;
    }
    for (const boy of boys) boyList.append(createBoyCard(boy));
}

// Load delivery people using the selected city filter.
async function loadDeliveryBoys() {
    const query = new URLSearchParams();
    if (boyCityFilter.value.trim()) query.set("city", boyCityFilter.value.trim());
    try {
        const suffix = query.toString() ? `?${query}` : "";
        const boys = await adminApi(`/delivery-boys${suffix}`);
        renderDeliveryBoys(boys);
    } catch (error) {
        showMessage(adminMessage, error.message, "error");
    }
}

// Build one parcel card with its details and status history.
function createParcelCard(parcel) {
    const card = document.createElement("article");
    card.className = "card parcel-card-admin";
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
    addDetailLine(details, "Address", `${parcel.address}, ${parcel.city}, ${parcel.postalCode}`);
    addDetailLine(details, "COD amount", `₹${Number(parcel.codAmount || 0).toLocaleString("en-IN")}`);
    addDetailLine(details, "Delivery person", parcel.deliveryBoy?.name || "Unassigned");
    addDetailLine(details, "Delivery phone", parcel.deliveryBoy?.phone || "—");
    addDetailLine(details, "Cash collected", parcel.codCollected ? "Yes" : "No");
    if (parcel.failReason) addDetailLine(details, "Failure reason", parcel.failReason);
    card.append(details);

    card.append(createTextElement("h3", "timeline-title", "Parcel timeline"));
    card.append(createTimeline(parcel.statusHistory));
    return card;
}

// Replace the parcel list with the latest results.
function renderParcels(parcels) {
    parcelList.replaceChildren();
    if (!parcels.length) {
        parcelList.append(createTextElement("p", "empty-state", "No parcels match these filters."));
        return;
    }
    for (const parcel of parcels) parcelList.append(createParcelCard(parcel));
}

// Load parcels using the selected status and city filters.
async function loadParcels() {
    const query = new URLSearchParams();
    if (parcelStatusFilter.value) query.set("status", parcelStatusFilter.value);
    if (parcelCityFilter.value.trim()) query.set("city", parcelCityFilter.value.trim());
    try {
        const suffix = query.toString() ? `?${query}` : "";
        const parcels = await adminApi(`/parcels${suffix}`);
        renderParcels(parcels);
    } catch (error) {
        showMessage(adminMessage, error.message, "error");
    }
}

// Show the admin tools and load their current data.
function showAdminPanel() {
    loginPanel.hidden = true;
    adminPanel.hidden = false;
    logoutButton.hidden = false;
    loadDeliveryBoys();
    loadParcels();
}

// Sign the admin in and open the admin tools.
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginMessage.hidden = true;
    const loginId = document.querySelector("#login-id").value.trim();
    const password = document.querySelector("#password").value;
    try {
        const result = await api("/auth/admin/login", {
            method: "POST",
            body: { loginId, password },
        });
        sessionStorage.setItem(TOKEN_KEY, result.token);
        loginForm.reset();
        showAdminPanel();
    } catch (error) {
        showMessage(loginMessage, error.message, "error");
    }
});

// Create a delivery-person account from the form fields.
createBoyForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(createBoyForm);
    const payload = {
        name: form.get("name").trim(),
        phone: form.get("phone").trim(),
        city: form.get("city").trim(),
        password: form.get("password"),
    };
    try {
        await adminApi("/delivery-boys", { method: "POST", body: payload });
        createBoyForm.reset();
        showMessage(adminMessage, "Delivery person created.", "success");
        await loadDeliveryBoys();
    } catch (error) {
        showMessage(adminMessage, error.message, "error");
    }
});

// Clear the saved token and return to the admin sign-in form.
logoutButton.addEventListener("click", () => {
    sessionStorage.removeItem(TOKEN_KEY);
    adminPanel.hidden = true;
    logoutButton.hidden = true;
    loginPanel.hidden = false;
    boyList.replaceChildren();
    parcelList.replaceChildren();
});

// Reload the lists when an admin refreshes or changes a filter.
document.querySelector("#refresh-boys").addEventListener("click", loadDeliveryBoys);
document.querySelector("#refresh-parcels").addEventListener("click", loadParcels);
boyCityFilter.addEventListener("change", loadDeliveryBoys);
parcelStatusFilter.addEventListener("change", loadParcels);
parcelCityFilter.addEventListener("change", loadParcels);

// Restore the admin view when an admin token is already saved.
if (sessionStorage.getItem(TOKEN_KEY)) showAdminPanel();
