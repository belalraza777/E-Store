document.addEventListener("alpine:init", () => {
    Alpine.data("adminApp", () => ({
        tokenKey: "deliveryAdminToken",
        signedIn: false,
        saving: false,
        loadingBoys: false,
        loadingParcels: false,
        busyId: null,
        message: "",
        messageType: "success",
        loginId: "",
        password: "",
        activeTab: "boys",
        newBoy: { name: "", phone: "", city: "", password: "" },
        editingId: null,
        editForm: {},
        boys: [],
        parcels: [],
        boyCity: "",
        parcelCity: "",
        parcelStatus: "",

        init() {
            this.signedIn = Boolean(sessionStorage.getItem(this.tokenKey));
            if (this.signedIn) this.loadBoys();
        },

        notify(message, type = "success") {
            // this.message = message;
            // this.messageType = type;
            alert(message);
        },

        adminApi(path, options = {}) {
            return window.api(path, options, this.tokenKey, "/admin.html");
        },

        async login() {
            this.saving = true;
            try {
                const result = await window.api("/admin/login", {
                    method: "POST",
                    body: { loginId: this.loginId.trim(), password: this.password },
                });
                sessionStorage.setItem(this.tokenKey, result.token);
                this.signedIn = true;
                this.password = "";
                await this.loadBoys();
            } catch (error) {
                this.notify(error.message, "error");
            } finally {
                this.saving = false;
            }
        },

        selectTab(tab) {
            this.activeTab = tab;
            if (tab === "boys") this.loadBoys();
            if (tab === "parcels") this.loadParcels();
        },

        async loadBoys() {
            this.loadingBoys = true;
            const query = new URLSearchParams();
            if (this.boyCity.trim()) query.set("city", this.boyCity.trim());
            try {
                const suffix = query.toString() ? `?${query}` : "";
                this.boys = await this.adminApi(`/delivery-boys${suffix}`);
            } catch (error) {
                this.notify(error.message, "error");
            } finally {
                this.loadingBoys = false;
            }
        },

        async loadParcels() {
            this.loadingParcels = true;
            const query = new URLSearchParams();
            if (this.parcelStatus) query.set("status", this.parcelStatus);
            if (this.parcelCity.trim()) query.set("city", this.parcelCity.trim());
            try {
                const suffix = query.toString() ? `?${query}` : "";
                this.parcels = await this.adminApi(`/parcels${suffix}`);
            } catch (error) {
                this.notify(error.message, "error");
            } finally {
                this.loadingParcels = false;
            }
        },

        async createBoy() {
            this.saving = true;
            try {
                await this.adminApi("/delivery-boys", {
                    method: "POST",
                    body: this.newBoy,
                });
                this.newBoy = { name: "", phone: "", city: "", password: "" };
                this.notify("Delivery person created.");
                this.activeTab = "boys";
                await this.loadBoys();
            } catch (error) {
                this.notify(error.message, "error");
            } finally {
                this.saving = false;
            }
        },

        editBoy(boy) {
            this.editingId = boy.id;
            this.editForm = { name: boy.name, phone: boy.phone, city: boy.city, password: "" };
        },

        async saveBoy(boy) {
            this.busyId = boy.id;
            const update = { ...this.editForm };
            if (!update.password) delete update.password;
            try {
                await this.adminApi(`/delivery-boys/${encodeURIComponent(boy.id)}`, {
                    method: "PATCH",
                    body: update,
                });
                this.editingId = null;
                this.notify("Delivery person updated.");
                await this.loadBoys();
            } catch (error) {
                this.notify(error.message, "error");
            } finally {
                this.busyId = null;
            }
        },

        async toggleBoy(boy) {
            this.busyId = boy.id;
            try {
                await this.adminApi(`/delivery-boys/${encodeURIComponent(boy.id)}`, {
                    method: "PATCH",
                    body: { isActive: !boy.isActive },
                });
                this.notify(`Delivery person ${boy.isActive ? "deactivated" : "activated"}.`);
                await this.loadBoys();
            } catch (error) {
                this.notify(error.message, "error");
            } finally {
                this.busyId = null;
            }
        },

        boyDetails(boy) {
            return [
                ["Phone", boy.phone],
                ["City", boy.city],
                ["Open parcels", boy.openParcels || 0],
            ];
        },

        parcelDetails(parcel) {
            return [
                ["Customer", parcel.customerName],
                ["Phone", parcel.customerPhone],
                ["Address", `${parcel.address}, ${parcel.city}, ${parcel.postalCode}`],
                ["COD amount", `₹${Number(parcel.codAmount || 0).toLocaleString("en-IN")}`],
                ["Delivery person", parcel.deliveryBoy?.name || "Unassigned"],
                ["Delivery phone", parcel.deliveryBoy?.phone || "—"],
                ["Cash collected", parcel.codCollected ? "Yes" : "No"],
                ...(parcel.failReason ? [["Failure reason", parcel.failReason]] : []),
            ];
        },

        logout() {
            sessionStorage.removeItem(this.tokenKey);
            this.signedIn = false;
            this.boys = [];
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
