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

window.scanQrCode = async (pattern) => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera scanning requires HTTPS. You can still type the code.");
    }
    if (!("BarcodeDetector" in window)) {
        throw new Error("This browser cannot scan QR codes. You can still type the code.");
    }

    const dialog = document.createElement("dialog");
    const video = document.createElement("video");
    const message = document.createElement("p");
    const close = document.createElement("button");
    const content = document.createElement("div");
    video.setAttribute("playsinline", "");
    video.autoplay = true;
    video.style.width = "min(90vw, 480px)";
    message.textContent = "Point the camera at the parcel QR code.";
    close.type = "button";
    close.textContent = "Close";
    content.append(message, video, close);
    dialog.append(content);
    document.body.append(dialog);

    let stream;
    let resolveScan;
    let rejectScan;
    const result = new Promise((resolve, reject) => {
        resolveScan = resolve;
        rejectScan = reject;
    });
    close.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => rejectScan(new Error("QR scan cancelled.")), { once: true });
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        video.srcObject = stream;
        await video.play();
        dialog.showModal();
        const detector = new BarcodeDetector({ formats: ["qr_code"] });
        const scan = async () => {
            if (!dialog.open) return;
            try {
                const codes = await detector.detect(video);
                const value = codes.find((item) => pattern.test(item.rawValue))?.rawValue;
                if (value) {
                    dialog.close();
                    resolveScan(value);
                    return;
                }
            } catch (error) {
                dialog.close();
                rejectScan(error);
                return;
            }
            window.setTimeout(scan, 150);
        };
        scan();
        return await result;
    } finally {
        stream?.getTracks().forEach((track) => track.stop());
        dialog.remove();
    }
};
