// Shapes copied from the real server code (Shipment model, Parcel model, Pickup model, boy controllers).
const address = (name, city) => ({
  name, phone: "9876543210", address: "12 Main Road", city, postalCode: "800001", country: "India",
})

export const shipment = (overrides) => ({
  _id: "s1",
  clientReference: "ORD-1001",
  sender: address("Store", "gaya"),
  receiver: address("Ravi", "patna"),
  codAmount: 500,
  currency: "INR",
  pickupCode: "PK-9F3A21C7",
  deliveryCode: "DL-A1B2C3D4",
  status: "created",
  codCollected: false,
  statusHistory: [{ status: "created", at: "2026-12-29T10:00:00.000Z" }],
  createdAt: "2026-12-29T10:00:00.000Z",
  ...overrides,
})

export const parcel = (overrides) => ({
  _id: "p1",
  orderId: "ORD-1001",
  customerName: "Ravi",
  customerPhone: "9876543210",
  address: "12 Main Road",
  city: "patna",
  postalCode: "800001",
  codAmount: 0,
  status: "assigned",
  codCollected: false,
  ...overrides,
})

export const pickup = (overrides) => ({
  _id: "k1",
  clientReference: "ORD-1001",
  sender: address("Store", "gaya"),
  status: "assigned",
  ...overrides,
})

export const boy = (overrides) => ({
  id: "b1", name: "Amit", phone: "9000000001", city: "patna",
  isActive: true, isOnDuty: true, openParcels: 2, ...overrides,
})
