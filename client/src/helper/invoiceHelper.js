// invoiceHelper.js - Shared helper to extract invoice data from order object
// Usage: getInvoiceData(order) returns the data object for generateCustomerInvoice

export function getInvoiceData(order) {
  if (!order) return null;

  // Payment state must come from the persisted order.  Do not infer it from
  // the payment method: COD and an unfinished online payment are both unpaid.
  const paymentStatus = String(order.paymentStatus || 'pending').toLowerCase();
  const subtotal = Number(order.subtotal) || order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingFee = Number(order.shippingFee) || 0;
  const total = Number(order.totalAmount) || 0;

  return {
    storeName: 'E-Store',
    // storeLogo: '', // Optionally add base64 logo here
    invoiceNumber: order.invoiceNumber || order._id.slice(-8).toUpperCase(),
    orderId: order._id,
    customerName: order.shippingAddress?.name || order.user?.name || '',
    customerEmail: order.shippingAddress?.email || order.user?.email || '',
    products: order.items.map(item => ({
      name: item.product?.title || 'Product',
      quantity: item.quantity,
      price: Number(item.discount || item.price)
    })),
    subtotal,
    shippingFee,
    discount: Math.max(0, subtotal + shippingFee - total),
    total,
    paymentMethod: order.paymentMethod,
    status: paymentStatus,
    orderDate: order.createdAt
  };
}
