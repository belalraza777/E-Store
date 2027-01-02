window.scanQrCode = async () => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera scanning requires HTTPS. You can still type the code.");
    }
    if (!("BarcodeDetector" in window)) {
        throw new Error("This browser cannot scan QR codes. You can still type the code.");
    }
    const dialog = document.createElement("dialog");
    const video = document.createElement("video");
    const close = document.createElement("button");
    video.setAttribute("playsinline", "");
    video.autoplay = true;
    video.style.width = "min(90vw, 480px)";
    close.type = "button";
    close.textContent = "Close";
    dialog.append(video, close);
    document.body.append(dialog);
    let stream;
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        video.srcObject = stream;
        await video.play();
        dialog.showModal();
        const detector = new BarcodeDetector({ formats: ["qr_code"] });
        return await new Promise((resolve, reject) => {
            close.addEventListener("click", () => dialog.close());
            dialog.addEventListener("close", () => reject(new Error("QR scan cancelled.")), { once: true });
            const scan = async () => {
                if (!dialog.open) return;
                try {
                    const codes = await detector.detect(video);
                    const code = codes.find((item) => /^PK-[A-F0-9]{8}$/i.test(item.rawValue));
                    if (code) {
                        dialog.close();
                        resolve(code.rawValue);
                        return;
                    }
                } catch (error) {
                    dialog.close();
                    reject(error);
                    return;
                }
                window.setTimeout(scan, 150);
            };
            scan();
        });
    } finally {
        stream?.getTracks().forEach((track) => track.stop());
        dialog.remove();
    }
};
