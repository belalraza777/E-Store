# Logistics

Logistics is a standalone shipment-management project integrated with E-Store.
It contains three Express/MongoDB APIs and one React operations app:

| Project | Responsibility | Default port |
|---|---|---:|
| `main-server` | Shipment records, staff operations, E-Store API, signed webhooks | 3001 |
| `delivery-server` | Delivery parcels, delivery admins and delivery boys | 3002 |
| `pickup-server` | Pickup jobs, pickup admins and pickup boys | 3003 |
| `client` | Shared staff/admin/boy web application | 5173 |

The APIs and databases are separate. Configure and run each server independently.

## Shipment workflow

1. An E-Store admin sends an eligible order to Logistics. COD orders can be
   submitted immediately; online orders must be paid.
2. Logistics creates one shipment per client reference and generates a pickup
   code (`PK-XXXXXXXX`) and delivery code (`DL-XXXXXXXX`). E-Store receives the
   pickup code and shipment reference; the delivery code is not included in
   E-Store's client API response.
3. Logistics staff use **Shipments** to see shipment addresses, both codes,
   pickup/delivery assignments, COD amount, and status history. They assign a
   pickup boy in the sender's city. The pickup boy scans or enters the printed
   pickup code to confirm collection.
4. Staff scan or enter the pickup code at **Receive at warehouse**. Once the
   shipment reaches `at_warehouse`, staff pack it; this changes it to `packed`
   and opens the delivery QR label.
5. Staff assign a delivery boy in the receiver's city. Delivery labels can be
   printed again while the shipment is `packed`, `delivery_assigned`, or
   `failed`; failed deliveries can be reassigned and retried.
6. The delivery boy scans or enters the code from the parcel label for each
   update: `out_for_delivery`, followed by `delivered` or `failed`. COD
   deliveries require confirmation that cash was collected.
7. Logistics records the shipment timeline and sends signed status webhooks to
   E-Store. E-Store maintains its own order and payment statuses.

The delivery code is visible in the authenticated Logistics staff shipment
list. It is not included in E-Store's client shipment response or delivery-boy
parcel data. Boy screens accept the code scanned from, or typed from, the
printed parcel label.

Shipment statuses are `created`, `pickup_assigned`, `picked_up`,
`at_warehouse`, `packed`, `delivery_assigned`, `out_for_delivery`, `failed`,
`delivered`, and `cancelled`. Logistics only permits cancellation before
pickup; E-Store requests cancellation through the client API.

## Setup

Use a separate terminal for each service. Each backend needs its own `.env`
file and MongoDB database URL (`MONGO_URI`).

Start the Logistics API:

```powershell
cd Logistics\main-server
npm install
npm run dev
```

Start the Pickup API:

```powershell
cd Logistics\pickup-server
npm install
npm run dev
```

Start the Delivery API:

```powershell
cd Logistics\delivery-server
npm install
npm run dev
```

Configure each backend's local environment before starting it:

- `main-server`: `MONGO_URI`, `JWT_SECRET`, `STAFF_LOGIN_ID`,
  `STAFF_PASSWORD`, `SERVICE_CITIES`, `PICKUP_URL`, `PICKUP_API_KEY`,
  `PICKUP_WEBHOOK_SECRET`, `DELIVERY_URL`, `DELIVERY_API_KEY`, and
  `DELIVERY_WEBHOOK_SECRET`. `PORT` is optional (default `3001`).
- `pickup-server` and `delivery-server`: `MONGO_URI`, `JWT_SECRET`,
  `ADMIN_LOGIN_ID`, `ADMIN_PASSWORD`, `LOGISTICS_API_KEY`,
  `LOGISTICS_WEBHOOK_URL`, and `WEBHOOK_SECRET`. Their default ports are
  `3003` and `3002`, respectively.

Match `main-server`'s `PICKUP_API_KEY` to `pickup-server`'s
`LOGISTICS_API_KEY`, and `DELIVERY_API_KEY` to `delivery-server`'s
`LOGISTICS_API_KEY`. Match `PICKUP_WEBHOOK_SECRET` and
`DELIVERY_WEBHOOK_SECRET` on `main-server` to the corresponding
`WEBHOOK_SECRET` on each service. These are separate from E-Store's per-client
webhook secret. Keep secrets in each service's environment; do not commit them.

Start the operations app in another terminal:

```powershell
cd Logistics\client
npm install
Copy-Item .env.example .env
npm run dev
```

The Vite proxy defaults to the API ports above. Change `LOGISTICS_TARGET`,
`PICKUP_TARGET`, or `DELIVERY_TARGET` in `client/.env` if the APIs use different
hosts or ports. Open the local URL printed by Vite.

The app has separate sign-ins for Logistics staff, Pickup admins/boys, and
Delivery admins/boys. Staff and admin accounts are configured by their
respective backend environment; boy accounts are managed by the respective
admin interface.

## Connect E-Store

1. Sign in to the Logistics app as staff and open **Clients**.
2. Create an E-Store client with webhook URL
   `https://<estore-host>/webhooks/courier`.
3. Save the API key and webhook secret shown at creation; they are only
   displayed once.
4. Configure E-Store with:
   - `LOGISTICS_URL`: Logistics API base URL
   - `LOGISTICS_CLIENT_KEY`: the client's API key
   - `LOGISTICS_WEBHOOK_SECRET`: the client's webhook secret
   - `LOGISTICS_SENDER_NAME`, `LOGISTICS_SENDER_PHONE`,
     `LOGISTICS_SENDER_ADDRESS`, `LOGISTICS_SENDER_CITY`,
     `LOGISTICS_SENDER_POSTAL_CODE`, and `LOGISTICS_SENDER_COUNTRY`
5. Restart E-Store. The webhook path retains `/webhooks/courier` for
   compatibility, but shipment events are sent by this Logistics project.

The client API uses `x-api-key` authentication. Logistics signs E-Store
webhooks with HMAC-SHA256 in the `x-signature` header.

## Development checks

From `Logistics/client`:

```powershell
npm test
npm run lint
npm run build
```

See [the operations app guide](client/README.md) for its screen and proxy
details.
