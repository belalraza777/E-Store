# Logistics Operations app (React)

One React app for every screen of the three services. The backends stay separate and unchanged.

| Login | Who | Uses |
|---|---|---|
| `/login/logistics` | Logistics staff | `main-server` |
| `/login/pickup-admin` | Pickup admin | `pickup-server` |
| `/login/pickup-boy` | Pickup boy (phone) | `pickup-server` |
| `/login/delivery-admin` | Delivery admin | `delivery-server` |
| `/login/delivery-boy` | Delivery boy (phone) | `delivery-server` |

Each login has its own session, so being logged in to one never logs you out of another.

## Run it

1. Start the three servers (default ports: Logistics 3001, Delivery 3002, Pickup 3003).
2. `cp .env.example .env` (a copy is already included). Change the `*_TARGET` lines if your ports differ.
3. `npm install`
4. `npm run dev`, then open the address Vite prints.

The app calls `/api/logistics`, `/api/pickup` and `/api/delivery`. Vite forwards them to the real servers, so there are no CORS problems. For production, serve `dist/` (`npm run build`) with nginx and add the same three `/api/...` proxy rules.

## First-time setup of E-Store

1. Log in as Logistics staff, open **Clients**, create a client with E-Store's webhook URL (`https://<your-store>/webhooks/courier`).
2. Copy the **API key** into E-Store as `LOGISTICS_CLIENT_KEY` and the **webhook secret** as `LOGISTICS_WEBHOOK_SECRET`. They are shown only once. Restart E-Store.

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build into `dist/` |
| `npm run lint` | Lint |
| `npm test` | 30 component and API tests (no server needed) |

## Folder map

```
src/
  config/areas.js       the five logins: fields, storage, home page, sidebar links
  store/authStore.js    one token per area (staff and admins: sessionStorage, boys: localStorage)
  services/api/         one axios instance per service and role (adds token, handles 401 and errors)
  services/             one file per topic: shipments, clients, pickup, delivery, auth
  hooks/useFetch.js     load data, reload, loading and error
  lib/                  status words and colours, formatting
  components/           shared pieces (layout, table, badges, QR scanner, QR label, boys manager)
  pages/<service>/<role>/   the screens
```

## Good to know

- **Camera scanning needs HTTPS** (or localhost). Typing the code always works.
- The delivery server wants the delivery code on **every** step, so the boy's code box is on each parcel card and is sent with each button.
- Logistics creates both codes with the shipment. The staff shipment list shows the pickup and delivery codes alongside pickup and delivery assignment details.
- Logistics staff can print a pickup label before collection and a delivery label after packing; delivery labels can be reprinted while assigned or after a failed attempt.
- Pickup and delivery boy screens never receive the codes. Boys scan or type the codes from the printed parcel labels; delivery updates require the delivery code each time.
- The Logistics dashboard counts come from the full shipment list, because the server does not paginate yet.
