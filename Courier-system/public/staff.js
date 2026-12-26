document.addEventListener("alpine:init", () => {
    Alpine.data("staffApp", () => ({
        tokenKey: "courierStaffToken",
        signedIn: false,
        loading: false,
        saving: false,
        busyId: null,
        message: "",
        messageType: "success",
        loginId: "",
        password: "",
        status: "",
        parcels: [],
        boysByCity: {},
        assignments: {},

        init() {
            this.signedIn = Boolean(sessionStorage.getItem(this.tokenKey));
            if (this.signedIn) this.loadParcels();
        },

        notify(message, type = "success") {
            this.message = message;
            this.messageType = type;
        },

        async api(path, options = {}, authenticated = true) {
            const headers = { Accept: "application/json" };
            const token = authenticated ? sessionStorage.getItem(this.tokenKey) : null;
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
            if (response.status === 401 && authenticated) {
                this.logout();
                throw new Error("Your session expired. Please sign in again.");
            }
            if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
            return data;
        },

        async login() {
            this.saving = true;
            try {
                const result = await this.api("/auth/login", {
                    method: "POST",
                    body: { loginId: this.loginId.trim(), password: this.password },
                }, false);
                sessionStorage.setItem(this.tokenKey, result.token);
                this.password = "";
                this.signedIn = true;
                await this.loadParcels();
            } catch (error) {
                this.notify(error.message, "error");
            } finally {
                this.saving = false;
            }
        },

        async loadParcels() {
            this.loading = true;
            this.boysByCity = {};
            this.assignments = {};
            const query = new URLSearchParams();
            if (this.status) query.set("status", this.status);
            try {
                const suffix = query.toString() ? `?${query}` : "";
                this.parcels = await this.api(`/parcels${suffix}`);
            } catch (error) {
                this.notify(error.message, "error");
            } finally {
                this.loading = false;
            }
        },

        async loadBoys(city) {
            const key = String(city || "").trim().toLowerCase();
            if (Object.prototype.hasOwnProperty.call(this.boysByCity, key)) return;
            this.boysByCity[key] = [];
            try {
                const query = new URLSearchParams({ city: key });
                this.boysByCity[key] = await this.api(`/delivery-boys/available?${query}`);
            } catch (error) {
                this.boysByCity[key] = [];
                this.notify(error.message, "error");
            }
        },

        optionsFor(city) {
            return this.boysByCity[String(city || "").trim().toLowerCase()] || [];
        },

        async updateParcel(parcelId, update, message) {
            this.busyId = parcelId;
            try {
                await this.api(`/parcels/${encodeURIComponent(parcelId)}/status`, {
                    method: "PATCH",
                    body: update,
                });
                await this.loadParcels();
                this.notify(message);
            } catch (error) {
                this.notify(error.message, "error");
            } finally {
                this.busyId = null;
            }
        },

        async retryDelivery(parcel) {
            this.busyId = parcel._id;
            try {
                await this.api(`/parcels/${encodeURIComponent(parcel._id)}/retry-delivery`, {
                    method: "POST",
                    body: { deliveryBoyId: this.assignments[parcel._id] },
                });
                await this.loadParcels();
                this.notify("Delivery reassigned for another attempt.");
            } catch (error) {
                this.notify(error.message, "error");
            } finally {
                this.busyId = null;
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
                ["Delivery status", !parcel.deliveryStatus || parcel.deliveryStatus === "none"
                    ? "Not sent"
                    : this.formatStatus(parcel.deliveryStatus)],
                ["COD collected", parcel.codCollected ? "Yes" : "No"],
                ...(parcel.failReason ? [["Failure reason", parcel.failReason]] : []),
                ...(parcel.deliveryBoyName ? [["Delivery person", parcel.deliveryBoyName]] : []),
            ];
        },

        formatStatus(value) {
            return String(value || "unknown").replace(/_/g, " ");
        },

        formatTime(value) {
            const date = new Date(value);
            return Number.isNaN(date.getTime()) ? "Time unavailable" : date.toLocaleString();
        },

        logout() {
            sessionStorage.removeItem(this.tokenKey);
            this.signedIn = false;
            this.parcels = [];
        },
    }));
});
