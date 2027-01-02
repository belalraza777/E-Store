# E-Store and Logistics integration

## Project boundary

Logistics is a separate project. E-Store does not manage its pickup or delivery
staff; it creates and cancels shipments through the Logistics client API and
receives shipment updates through a signed webhook.

E-Store keeps its own `orderStatus` and `paymentStatus`. Logistics' `status` is
the source of truth for shipment fulfillment and is stored in E-Store as
`shipmentStatus`.

## Shipment flow

1. A customer places an order. COD orders can be sent immediately; online
   orders must be paid first.
2. An E-Store admin sends an eligible order to Logistics. E-Store uses the
   order ID as the shipment reference, includes sender and receiver addresses,
   and sends the order total as COD amount for COD orders.
3. Logistics creates one shipment per client reference and returns its
   shipment ID, reference, pickup code, and current status. It also generates
   a delivery code, which is not included in the client response. E-Store stores
   the shipment ID and pickup code.
4. Logistics reports shipment changes through signed webhooks. Its shipment
   lifecycle is `created`, `pickup_assigned`, `picked_up`, `at_warehouse`,
   `packed`, `delivery_assigned`, `out_for_delivery`, `failed`, `delivered`,
   and `cancelled`.
5. E-Store records valid, in-order shipment events in the order timeline.
   `out_for_delivery` advances the E-Store order to `shipped`; `delivered`
   advances it to `delivered`.
6. For a delivered COD shipment, Logistics must confirm cash collection before
   E-Store marks payment as paid. E-Store emails customers for out-for-delivery,
   failed-delivery, and delivered events.

## API and webhook configuration

- E-Store calls `POST /shipments` with the Logistics client API key in
  `x-api-key`.
- E-Store calls `POST /shipments/:reference/cancel` when cancelling an order
  that already has a Logistics shipment.
- The Logistics client webhook URL must target E-Store's
  `/webhooks/courier` endpoint. That path is retained for compatibility.
- The webhook secret on the Logistics client must match
  `LOGISTICS_WEBHOOK_SECRET` in E-Store. E-Store verifies the `x-signature`
  HMAC against the exact raw request body.
- The E-Store sender address is configured with `LOGISTICS_SENDER_*`
  environment variables. Receiver details come from the order shipping
  address and customer profile.
- The authenticated Logistics staff shipment list displays both codes and
  pickup/delivery assignment details. Staff can print the pickup label before
  collection and the delivery label after packing, including reprints while
  delivery is assigned or has failed.
- Pickup and delivery boy APIs do not expose either code in shipment details.
  Staff print the parcel labels; the boys scan or enter the printed code when
  making status updates.

## Cancellation and administration

- E-Store prevents cancellation after Logistics reports pickup or a later
  shipment step. Logistics itself permits shipment cancellation only before
  pickup.
- A cancellation calls Logistics first when a shipment was created or its
  creation was attempted. If Logistics rejects cancellation, E-Store does not
  complete the order cancellation.
- Admins cannot manually mark an order shipped or delivered after Logistics
  has taken control of its shipment.
- Order status and payment status remain E-Store responsibilities; shipment
  events do not replace them.
- Webhook events that are repeated, invalid, or out of sequence do not change
  shipment state.
