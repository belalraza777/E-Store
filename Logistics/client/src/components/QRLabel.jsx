import { QRCodeSVG } from "qrcode.react";

// A pop-up with the QR picture of a code, ready to print and stick on the parcel.
// The print rules in index.css hide everything except ".print-area".
export default function QRLabel({ code, title, onClose }) {
    return (
        <div className="modal" role="dialog" aria-label={title}>
            <div className="modal__box">
                <div className="print-area label">
                    <p className="label__title">{title}</p>
                    <QRCodeSVG value={code} size={200} />
                    <p className="label__code">{code}</p>
                </div>
                <div className="modal__actions">
                    <button type="button" className="btn btn--primary" onClick={() => window.print()}>
                        Print
                    </button>
                    <button type="button" className="btn btn--ghost" onClick={onClose}>
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}
