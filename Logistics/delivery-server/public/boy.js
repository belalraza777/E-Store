document.addEventListener("alpine:init", () => {
    Alpine.data("boyApp", () => ({
        tokenKey: "deliveryBoyToken",
        signedIn: false,
        loading: false,
        saving: false,
        busyId: null,
        message: "",
        messageType: "success",
        phone: "",
        password: "",
        name: "Delivery person",
        city: "",
        onDuty: false,
        status: "",
        parcels: [],
        cashCollected: {},
        failReasons: {},
        deliveryCodes: {},

        init() {
            this.signedIn = Boolean(sessionStorage.getItem(this.tokenKey));
            if (this.signedIn) this.openPanel();
        },

        notify(message, type = "success") {
            // this.message = message;
            // this.messageType = type;
            alert(message);
        },

        boyApi(path, options = {}) {
            return window.api(path, options, this.tokenKey, "/boy.html");
        },

        async login() {
            this.saving = true;
            try {
                const result = await window.api("/login", {
                    method: "POST",
                    body: { phone: this.phone.trim(), password: this.password },
                });
                sessionStorage.setItem(this.tokenKey, result.token);
                this.password = "";
                this.signedIn = true;
                await this.openPanel();
            } catch (error) {
                this.notify(error.message, "error");
            } finally {
                this.saving = false;
            }
        },

        async openPanel() {
            try {
                await Promise.all([this.loadProfile(), this.loadParcels()]);
            } catch (error) {
                this.notify(error.message, "error");
            }
        },

        async loadProfile() {
            const profile = await this.boyApi("/me");
            this.name = profile.name;
            this.city = profile.city;
            this.phone = profile.phone;
            this.onDuty = profile.isOnDuty;
        },

        async toggleDuty() {
            const previous = !this.onDuty;
            this.saving = true;
            try {
                const profile = await this.boyApi("/me/duty", {
                    method: "PATCH",
                    body: { isOnDuty: this.onDuty },
                });
                this.onDuty = profile.isOnDuty;
                this.notify(this.onDuty ? "You are now on duty." : "You are now off duty.");
            } catch (error) {
                this.onDuty = previous;
                this.notify(error.message, "error");
            } finally {
                this.saving = false;
            }
        },

        async loadParcels() {
            this.loading = true;
            const query = new URLSearchParams();
            if (this.status) query.set("status", this.status);
            try {
                const suffix = query.toString() ? `?${query}` : "";
                this.parcels = await this.boyApi(`/parcels/mine${suffix}`);
            } catch (error) {
                this.notify(error.message, "error");
            } finally {
                this.loading = false;
            }
        },

        async updateParcel(parcel, update) {
            this.busyId = parcel._id;
            try {
                await this.boyApi(`/parcels/${encodeURIComponent(parcel._id)}/status`, {
                    method: "PATCH",
                    body: update,
                });
                delete this.deliveryCodes[parcel._id];
                this.notify(`Order ${parcel.orderId} updated.`);
                await this.loadParcels();
            } catch (error) {
                this.notify(error.message, "error");
            } finally {
                this.busyId = null;
            }
        },

        async scanCode(parcelId) {
            try {
                this.deliveryCodes[parcelId] = await window.scanQrCode(/^DL-[A-F0-9]{8}$/i);
            } catch (error) {
                if (error.message !== "QR scan cancelled.") this.notify(error.message, "error");
            }
        },

        parcelDetails(parcel) {
            return [
                ["Customer", parcel.customerName],
                ["Phone", parcel.customerPhone],
                ["Address", parcel.address],
                ["City", parcel.city],
                ["Postal code", parcel.postalCode],
                ["COD amount", `₹${Number(parcel.codAmount || 0).toLocaleString("en-IN")}`],
                ...(parcel.codAmount > 0 ? [["Cash collected", parcel.codCollected ? "Yes" : "No"]] : []),
                ...(parcel.failReason ? [["Failure reason", parcel.failReason]] : []),
            ];
        },

        logout() {
            sessionStorage.removeItem(this.tokenKey);
            this.signedIn = false;
            this.parcels = [];
        },

        formatStatus(value) {
            return window.formatStatus(value);
        },

        formatTime(value) {
            return window.formatTime(value);
        },
    }));
});
