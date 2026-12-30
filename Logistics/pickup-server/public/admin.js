document.addEventListener("alpine:init", () => {
    Alpine.data("pickupAdmin", () => ({
        tokenKey: "pickupAdminToken", signedIn: false, saving: false, loading: false, busy: "", message: "", error: false, loginId: "", password: "", city: "", tab: "team", boys: [], form: { name: "", phone: "", city: "", password: "" },
        init() { this.signedIn = Boolean(sessionStorage.getItem(this.tokenKey)); if (this.signedIn) this.loadBoys(); },
        async api(path, options = {}, auth = true) { const headers = { Accept: "application/json" }; const token = sessionStorage.getItem(this.tokenKey); if (auth && token) headers.Authorization = `Bearer ${token}`; if (options.body) headers["Content-Type"] = "application/json"; const response = await fetch(path, { ...options, headers, body: options.body ? JSON.stringify(options.body) : undefined }); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.message || "Request failed"); return data; },
        note(message, error = false) {
            // this.message = message; this.error = error;
            alert(message);
        },
        async login() { this.saving = true; try { const result = await this.api("/admin/login", { method: "POST", body: { loginId: this.loginId.trim(), password: this.password } }, false); sessionStorage.setItem(this.tokenKey, result.token); this.signedIn = true; this.password = ""; await this.loadBoys(); this.note("Signed in."); } catch (e) { this.note(e.message, true); } finally { this.saving = false; } },
        async loadBoys() { this.loading = true; try { this.boys = await this.api(`/pickup-boys${this.city.trim() ? `?city=${encodeURIComponent(this.city.trim())}` : ""}`); } catch (e) { this.note(e.message, true); } finally { this.loading = false; } },
        async create() { this.saving = true; try { await this.api("/pickup-boys", { method: "POST", body: this.form }); this.form = { name: "", phone: "", city: "", password: "" }; this.tab = "team"; await this.loadBoys(); this.note("Pickup person created."); } catch (e) { this.note(e.message, true); } finally { this.saving = false; } },
        async toggle(boy) { this.busy = boy.id; try { await this.api(`/pickup-boys/${encodeURIComponent(boy.id)}`, { method: "PATCH", body: { isActive: !boy.isActive } }); await this.loadBoys(); this.note(`Pickup person ${boy.isActive ? "deactivated" : "activated"}.`); } catch (e) { this.note(e.message, true); } finally { this.busy = ""; } },
        logout() { sessionStorage.removeItem(this.tokenKey); this.signedIn = false; this.boys = []; },
    }));
});
