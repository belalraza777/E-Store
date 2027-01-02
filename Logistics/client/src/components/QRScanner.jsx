import { useState } from "react";
import { Scanner } from "@yudiel/react-qr-scanner";

// A box for the parcel code. Type it, or tap "Scan QR" to use the camera.
//   prefix "PK" = pickup code, "DL" = delivery code
// Typing always works. The camera needs HTTPS (or localhost).
export default function QRScanner({ value, onChange, prefix, label = "Parcel code" }) {
    const [scanning, setScanning] = useState(false);
    const [message, setMessage] = useState("");

    // A code looks like PK-9F3A21C7
    const pattern = new RegExp(`^${prefix}-[0-9A-F]{8}$`);

    // The camera read something
    const handleScan = (results) => {
        const text = (results[0]?.rawValue || "").trim().toUpperCase();

        if (!pattern.test(text)) {
            setMessage(`This QR is not valid. Try again.`);
            return; // keep the camera open
        }

        onChange(text);
        setMessage("");
        setScanning(false);
    };

    // The camera could not start
    const handleError = (error) => {
        if (error?.kind === "permission-denied") {
            setMessage("Camera permission was denied. Type the code instead.");
        } else if (error?.kind === "insecure-context") {
            setMessage("The camera needs HTTPS. Type the code instead.");
        } else {
            setMessage("Camera is not available. Type the code instead.");
        }
        setScanning(false);
    };

    return (
        <div className="scanner">
            <label className="field">
                <span>{label}</span>
                <div className="scanner__row">
                    <input
                        value={value}
                        onChange={(event) => onChange(event.target.value.toUpperCase())}
                        placeholder={`${prefix}-XXXXXXXX`}
                        autoCapitalize="characters"
                        autoComplete="off"
                    />
                    <button
                        type="button"
                        className="btn btn--ghost"
                        onClick={() => {
                            setMessage("");
                            setScanning(!scanning);
                        }}
                    >
                        {scanning ? "Close camera" : "Scan QR"}
                    </button>
                </div>
            </label>

            {scanning && (
                <div className="scanner__camera">
                    <Scanner
                        onScan={handleScan}
                        onError={handleError}
                        formats={["qr_code"]}
                        constraints={{ facingMode: "environment" }}
                    />
                </div>
            )}

            {message && <p className="notice notice--error">{message}</p>}
        </div>
    );
}
