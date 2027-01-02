// OrderDetail.jsx - Detailed view of a single order with status tracking
import React, { useEffect, useState } from 'react';
import { getInvoiceData } from '../../helper/invoiceHelper';
import { generateCustomerInvoice } from '../../utils/bill';
import CancelOrderModal from './CancelOrderModal';
import { Link, useParams } from 'react-router-dom';
import useOrderStore from '../../store/orderStore';
import { toast } from 'sonner';
import Skeleton from '../../components/ui/Skeleton/Skeleton.jsx';
import './OrderDetail.css';

export default function OrderDetail() {
  // Get order ID from URL params
  const { id } = useParams();
  // Get order state and actions from store
  const { currentOrder, loading, fetchOrderById, cancelOrder, clearCurrentOrder } = useOrderStore();
  // Cancel modal state
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Fetch order on mount
  useEffect(() => {
    fetchOrderById(id);
    // Clear current order on unmount
    return () => clearCurrentOrder();
  }, [id]);

  // Handle order cancellation
  const handleCancelSubmit = async () => {
    if (!cancelReason.trim()) {
      toast.error('Please provide a reason for cancellation');
      return;
    }
    setCancelling(true);
    const result = await cancelOrder(id, cancelReason);
    setCancelling(false);
    if (result?.success) {
      toast.success('Order cancelled successfully');
      // Refresh order data
      fetchOrderById(id);
      setShowCancelModal(false);
    } else {
      toast.error(result.message || 'Failed to cancel order');
    }
  };

  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Define order status steps for tracker
  const statusSteps = ['placed', 'shipped', 'delivered'];

  // Get current step index based on order status
  const getCurrentStepIndex = (status) => {
    if (status === 'cancelled') return -1;
    return statusSteps.indexOf(status);
  };

  // Show loading state
  if (loading || !currentOrder) {
    return (
      <div className="order-detail">
        <div className="order-detail__loading" aria-busy="true">
          <Skeleton variant="circle" width="56px" height="56px" aria-label="Loading order details" />
          <Skeleton variant="text" width="260px" />
          <Skeleton variant="text" width="200px" />
        </div>
      </div>
    );
  }

  const order = currentOrder;
  const shippingFee = Number(order.shippingFee) || 0;
  const currentStepIndex = getCurrentStepIndex(order.orderStatus);
  const shipmentStatus = order.shipmentStatus || (order.shipmentSendStatus === 'failed' ? 'send_failed' : 'not_sent');
  const canCancelOrder = order.orderStatus !== 'cancelled' &&
    order.orderStatus !== 'delivered' &&
    !['picked_up', 'at_warehouse', 'packed', 'delivery_assigned', 'out_for_delivery', 'failed', 'delivered']
      .includes(shipmentStatus);

  return (
    <div className="order-detail">
      {/* Header with back link */}
      <div className="order-detail__header">
        <Link to="/orders" className="order-detail__back">
          ← Back to Orders
        </Link>
        <h1>Order #{order._id.slice(-8).toUpperCase()}</h1>
        <p className="order-detail__date">Placed on {formatDate(order.createdAt)}</p>
        <button
          className="order-detail__button order-detail__button--invoice"
          onClick={() => generateCustomerInvoice(getInvoiceData(order))}
        >
          Download Invoice
        </button>
      </div>

      {/* Order Status Tracker - visual progress indicator */}
      {order.orderStatus !== 'cancelled' ? (
        <div className="order-detail__tracker">
          <div className="order-detail__steps">
            {statusSteps.map((status, index) => (
              <div
                key={status}
                className={`order-detail__step ${index < currentStepIndex ? 'order-detail__step--completed' :
                  index === currentStepIndex ? 'order-detail__step--active' : ''
                  }`}
              >
                <div className="order-detail__step-icon" aria-hidden="true">
                  {index < currentStepIndex ? '✓' :
                    status === 'placed' ? '📋' :
                      status === 'shipped' ? '🚚' : '📦'}
                </div>
                <div>
                  <div className="order-detail__step-label">{status.charAt(0).toUpperCase() + status.slice(1)}</div>
                  {index <= currentStepIndex && order[`${status}At`] && (
                    <div className="order-detail__step-date">{formatDate(order[`${status}At`])}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        // Cancelled order banner
        <div className="order-detail__tracker order-detail__tracker--cancelled">
          <p className="order-detail__cancelled-title">This order was cancelled</p>
          {order.cancelReason && (
            <p className="order-detail__cancelled-reason">Reason: {order.cancelReason}</p>
          )}
          {/* Refund notice */}
          {order.paymentStatus === 'refunded' && (
            <p className="order-detail__cancelled-reason">
              💳 Refund of ₹{Number(order.refund?.amount).toLocaleString()} initiated — reflects in 5–7 business days.
            </p>
          )}
        </div>
      )}

      {order.statusHistory?.length > 0 && (
        <section className="order-detail__card order-detail__history">
          <h3 className="order-detail__card-title">Status History</h3>
          <ol className="order-detail__timeline" aria-label="Order status history">
            {order.statusHistory.map((entry, index) => (
              <li
                key={`${entry.status}-${entry.at}-${index}`}
                className={`order-detail__timeline-item${index === order.statusHistory.length - 1 ? ' order-detail__timeline-item--latest' : ''}`}
              >
                <span className="order-detail__timeline-marker" aria-hidden="true" />
                <div className="order-detail__timeline-content">
                  <span className="order-detail__timeline-status">{entry.status.replace(/_/g, ' ')}</span>
                  <time className="order-detail__timeline-date" dateTime={entry.at}>
                    {formatDate(entry.at)}
                  </time>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Order Details Grid */}
      <div className="order-detail__grid">
        {/* Shipping Address Card */}
        <div className="order-detail__card">
          <h3 className="order-detail__card-title">Shipping Address</h3>
          <p>
            {order.shippingAddress?.name && <><span className="order-detail__highlight">{order.shippingAddress.name}</span><br /></>}
            {order.shippingAddress?.phone && <><a href={`tel:${order.shippingAddress.phone}`}>{order.shippingAddress.phone}</a><br /></>}
            <span className="order-detail__highlight">{order.shippingAddress?.address}</span><br />
            {order.shippingAddress?.city}, {order.shippingAddress?.postalCode}<br />
            {order.shippingAddress?.country}
          </p>
        </div>

        {/* Payment Info Card */}
        <div className="order-detail__card">
          <h3 className="order-detail__card-title">Payment Information</h3>
          <p>
            Method: <span className="order-detail__highlight">{order.paymentMethod}</span><br />
            Status: <span className="order-detail__highlight">
              {order.paymentStatus?.charAt(0).toUpperCase() + order.paymentStatus?.slice(1)}
            </span><br />
            {/* Show refund details if refunded */}
            {order.paymentStatus === 'refunded' && order.refund && (
              <span className="order-detail__highlight">
                Refund of ₹{Number(order.refund.amount).toLocaleString()} initiated on {new Date(order.refund.initiatedAt).toLocaleDateString()}
              </span>
            )}
          </p>
        </div>

        <div className="order-detail__card">
          <h3 className="order-detail__card-title">Delivery Information</h3>
          <p>
            Shipment: <span className="order-detail__highlight">{shipmentStatus.replace(/_/g, ' ')}</span>
            {order.deliveryBoyName && (
              <>
                <br />Delivery person: <span className="order-detail__highlight">{order.deliveryBoyName}</span>
              </>
            )}
            {order.deliveryBoyPhone && (
              <>
                <br />Phone: <a href={`tel:${order.deliveryBoyPhone}`}>{order.deliveryBoyPhone}</a>
              </>
            )}
          </p>
        </div>
      </div>

      {/* Order Items Card */}
      <div className="order-detail__items-card">
        <div className="order-detail__items-header">
          <h3>Order Items ({order.items.length})</h3>
        </div>
        <div className="order-detail__items">
          {order.items.map(item => (
            <div key={item._id} className="order-detail__item">
              {/* Product image */}
              <div className="order-detail__item-image">
                <img
                  src={Array.isArray(item.product.images) && item.product.images[0] ? item.product.images[0].url : '/placeholder.png'}
                  alt={item.product?.title || 'Product'}
                />
              </div>
              {/* Product details */}
              <div>
                <h4 className="order-detail__item-name">
                  <Link to={`/products/${item.product?.slug}`}>
                    {item.product?.title || 'Product'}
                  </Link>
                </h4>
                <p className="order-detail__item-meta">
                  Qty: {item.quantity} × ₹{Number(item.discount || item.price).toLocaleString()}
                </p>
              </div>
              {/* Item total - use discount if available, else regular price */}
              <div>
                <p className="order-detail__item-total">
                  ₹{Number((item.discount || item.price) * item.quantity).toLocaleString()}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Order Summary Footer */}
        <div className="order-detail__items-footer">
          <div className="order-detail__total">
            <span className="order-detail__total-label">Shipping</span>
            <span className="order-detail__total-amount">
              {shippingFee ? `₹${shippingFee.toLocaleString('en-IN')}` : 'FREE'}
            </span>
          </div>
          <div className="order-detail__total">
            <span className="order-detail__total-label">Order Total</span>
            <span className="order-detail__total-amount">₹{Number(order.totalAmount).toLocaleString()}</span>
          </div>
          {/* Cancel button */}
          <div>
            {order.orderStatus === 'cancelled' ? (
              <button className="order-detail__button" disabled>
                Cancelled
              </button>
            ) : !canCancelOrder ? (
              <span className="order-detail__highlight">
                {order.orderStatus === 'delivered' ? 'Order delivered' : 'Cancellation unavailable after handover'}
              </span>
            ) : (
              <button
                className="order-detail__button order-detail__button--danger"
                onClick={() => setShowCancelModal(true)}
                disabled={cancelling}
              >
                {cancelling ? 'Cancelling...' : 'Cancel Order'}
              </button>
            )}
          </div>
        </div>
      </div>


      {/* Cancel Order Modal */}
      <CancelOrderModal
        show={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        cancelReason={cancelReason}
        setCancelReason={setCancelReason}
        onSubmit={handleCancelSubmit}
        cancelling={cancelling}
        isPaidOnline={order.paymentMethod === 'Online' && order.paymentStatus === 'paid'}
      />
    </div>
  );
}
