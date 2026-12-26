window.api = async (path, options = {}, tokenKey = null, loginPage = "/") => {
    const headers = { Accept: "application/json" };
    const token = tokenKey ? sessionStorage.getItem(tokenKey) : null;
    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.body !== undefined) headers["Content-Type"] = "application/json";

    const response = await fetch(path, {
        ...options,
        headers: { ...headers, ...options.headers },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const text = await response.text();
    let data = {};
    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        data = { message: text };
    }

    if (response.status === 401 && tokenKey) {
        sessionStorage.removeItem(tokenKey);
        window.location.assign(loginPage);
        throw new Error("Your session expired. Please sign in again.");
    }
    if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
    return data;
};

window.formatTime = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Time unavailable" : date.toLocaleString();
};

window.formatStatus = (value) => String(value || "unknown").replace(/_/g, " ");
