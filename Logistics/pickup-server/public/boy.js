document.addEventListener("alpine:init", () => {
    Alpine.data("pickupBoy", () => ({
        tokenKey: "pickupBoyToken", signedIn: false, saving: false, loading: false, busy: "", message: "", error: false, phone: "", password: "", profile: { name: "", city: "", isOnDuty: false }, pickups: [], codes: {},
        init() { this.signedIn = Boolean(sessionStorage.getItem(this.tokenKey)); if (this.signedIn) this.load(); },
        async api(path, options = {}, auth = true) { const headers = { Accept: "application/json" }; const token = sessionStorage.getItem(this.tokenKey); if (auth && token) headers.Authorization = `Bearer ${token}`; if (options.body) headers["Content-Type"] = "application/json"; const response = await fetch(path, { ...options, headers, body: options.body ? JSON.stringify(options.body) : undefined }); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.message || "Request failed"); return data; },
        note(message, error = false) {
            // this.message = message; this.error = error;
            alert(message);
        },
        async login() { this.saving = true; try { const result = await this.api("/login", { method: "POST", body: { phone: this.phone.trim(), password: this.password } }, false); sessionStorage.setItem(this.tokenKey, result.token); this.signedIn = true; this.password = ""; await this.load(); } catch (e) { this.note(e.message, true); } finally { this.saving = false; } },
        async load() { this.loading = true; try { const [profile, pickups] = await Promise.all([this.api("/me"), this.api("/pickups/mine")]); this.profile = profile; this.pickups = pickups; } catch (e) { this.note(e.message, true); } finally { this.loading = false; } },
        async duty() { this.saving = true; try { this.profile = await this.api("/me/duty", { method: "PATCH", body: { isOnDuty: this.profile.isOnDuty } }); } catch (e) { this.profile.isOnDuty = !this.profile.isOnDuty; this.note(e.message, true); } finally { this.saving = false; } },
        async scan(id) { try { this.codes[id] = await window.scanQrCode(/^PK-[A-F0-9]{8}$/i); } catch (e) { if (e.message !== "QR scan cancelled.") this.note(e.message, true); } },
        async confirm(pickup) { this.busy = pickup._id; try { await this.api(`/pickups/${encodeURIComponent(pickup._id)}/status`, { method: "PATCH", body: { status: "picked_up", code: this.codes[pickup._id].trim().toUpperCase() } }); this.note("Pickup confirmed."); await this.load(); } catch (e) { this.note(e.message, true); } finally { this.busy = ""; } },
        logout() { sessionStorage.removeItem(this.tokenKey); this.signedIn = false; this.pickups = []; },
    }));
});
