// Send an API request, attach the saved token, and handle errors.
async function api(path, options = {}, tokenKey = null, loginPage = "/") {
    const headers = { Accept: "application/json" };
    const token = tokenKey ? sessionStorage.getItem(tokenKey) : null;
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

    if (response.status === 401 && tokenKey) {
        sessionStorage.removeItem(tokenKey);
        window.location.assign(loginPage);
        throw new Error("Your session expired. Please sign in again.");
    }
    if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
    return data;
}

// Show a message using safe text instead of HTML.
function showMessage(element, message, type = "info") {
    element.textContent = message;
    element.className = `message${type === "info" ? "" : ` message--${type}`}`;
    element.hidden = false;
}

// Display a date in the user's local time.
function formatTime(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Time unavailable" : date.toLocaleString();
}

// Make a status easier to read on the page.
function formatStatus(value) {
    return String(value || "unknown").replace(/_/g, " ");
}

// Create an element and put the given text inside it safely.
function createTextElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    element.textContent = text;
    return element;
}

// Add one label and value to a details section.
function addDetailLine(parent, label, value) {
    const line = document.createElement("p");
    line.className = "detail-line";
    const name = document.createElement("strong");
    name.textContent = `${label}: `;
    line.append(name, document.createTextNode(value || "—"));
    parent.append(line);
}

// Build a list showing each parcel status and when it happened.
function createTimeline(history = []) {
    const list = document.createElement("ol");
    list.className = "timeline";
    for (const event of history) {
        const item = document.createElement("li");
        item.className = "timeline-item";
        const status = createTextElement("strong", "", formatStatus(event.status));
        const time = document.createElement("time");
        time.dateTime = event.at || "";
        time.textContent = formatTime(event.at);
        item.append(status, time);
        list.append(item);
    }
    return list;
}
