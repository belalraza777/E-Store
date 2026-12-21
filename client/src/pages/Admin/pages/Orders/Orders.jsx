// Orders.jsx - Admin order management page with filtering and search
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { FiPackage, FiTruck, FiCheckCircle, FiXCircle, FiSearch, FiRefreshCw, FiBarChart2, FiSend } from 'react-icons/fi';
import useOrderStore from '../../../../store/orderStore.js';
import './Orders.css';
import Skeleton from '../../../../components/ui/Skeleton/Skeleton.jsx';
export default function AdminOrders() {
  const {
    orders,
    loading,
    orderPagination,
    orderStats,
    orderCities,
    fetchAdminOrders,
    sendOrderToCourier,
  } = useOrderStore();
  const [filterStatus, setFilterStatus] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [page, setPage] = useState(1);
  const [sendingOrderId, setSendingOrderId] = useState(null);

  useEffect(() => {
    const timeoutId = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300);
    return () => clearTimeout(timeoutId);
  }, [searchTerm]);

  const loadOrders = useCallback(async () => {
    const result = await fetchAdminOrders({
      status: filterStatus,
      city: cityFilter,
      search: debouncedSearch,
      page,
      limit: 20,
    });
    if (!result.success) {
      toast.error(result.message || 'Failed to load orders');
    }
  }, [fetchAdminOrders, filterStatus, cityFilter, debouncedSearch, page]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleSendToCourier = async (orderId) => {
    if (sendingOrderId) return;
    setSendingOrderId(orderId);
    const result = await sendOrderToCourier(orderId);
    setSendingOrderId(null);
    if (result.success) {
      toast.success(result.message || 'Order sent to courier');
    } else {
      toast.error(result.message || 'Failed to send order to courier');
    }
  };

  const canSendToCourier = (order) =>
    order.orderStatus === 'placed' &&
    (order.paymentMethod === 'COD' || order.paymentStatus === 'paid') &&
    ['none', 'failed'].includes(order.courierStatus || 'none');

  const formatStatus = (status) => status?.replace(/_/g, ' ') || 'unknown';
  const formatCourierStatus = (status) =>
    !status || status === 'none' ? 'Not sent' : formatStatus(status);

  const stats = orderStats || { total: 0, placed: 0, shipped: 0, delivered: 0, cancelled: 0 };
  const cities = orderCities || [];
  const totalPages = Math.max(orderPagination?.totalPages || 0, 1);

  return (
    <div className="admin-orders-page">
      {/* Page Header with stats */}
      <div className="admin-orders-page__header">
        <div>
          <p className="admin-orders-page__eyebrow"><FiBarChart2 /> Admin</p>
          <h1>Orders Management</h1>
          <p className="admin-orders-page__subtext">Track and manage all customer orders</p>
        </div>
        {/* Quick stats display */}
        <div className="admin-orders-page__header-stats">
          <div className="admin-orders-page__stat">
            <div className="admin-orders-page__stat-value">{stats.total}</div>
            <div className="admin-orders-page__stat-label">Total Orders</div>
          </div>
          <div className="admin-orders-page__stat">
            <div className="admin-orders-page__stat-value">{stats.placed}</div>
            <div className="admin-orders-page__stat-label">Placed</div>
          </div>
          <div className="admin-orders-page__stat">
            <div className="admin-orders-page__stat-value">{stats.shipped}</div>
            <div className="admin-orders-page__stat-label">Shipped</div>
          </div>
          <div className="admin-orders-page__stat">
            <div className="admin-orders-page__stat-value">{stats.delivered}</div>
            <div className="admin-orders-page__stat-label">Delivered</div>
          </div>
        </div>
      </div>

      {/* Search and Filter Section */}
      <div className="admin-orders-page__filter-section">
        {/* Search input */}
        <div className="admin-orders-page__search-box">
          <input
            type="text"
            placeholder="Search by customer name, email, or order ID..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="admin-orders-page__search-input"
          />
          <FiSearch className="admin-orders-page__search-icon" />
        </div>
        {/* Status filter and refresh */}
        <div className="admin-orders-page__filter-controls">
          <select
            value={cityFilter}
            onChange={(e) => {
              setCityFilter(e.target.value);
              setPage(1);
            }}
            className="admin-orders-page__filter-select admin-orders-page__city-select"
          >
            <option value="">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
            }}
            className="admin-orders-page__filter-select"
          >
            <option value="">All Orders ({stats.total})</option>
            <option value="placed">Placed ({stats.placed})</option>
            <option value="shipped">Shipped ({stats.shipped})</option>
            <option value="delivered">Delivered ({stats.delivered})</option>
            <option value="cancelled">Cancelled ({stats.cancelled})</option>
          </select>
          <button className="admin-orders-page__refresh-btn" onClick={() => loadOrders()} disabled={loading}>
            <FiRefreshCw className={loading ? 'spinning' : ''} />
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Orders List */}
      {loading && orders.length === 0 ? (
        // Loading state
        <div className="admin-orders-page__loading" aria-busy="true">
          <Skeleton variant="circle" width="56px" height="56px" aria-label="Loading orders" />
          <Skeleton variant="text" width="240px" />
          <Skeleton variant="text" width="180px" />
        </div>
      ) : orders.length === 0 ? (
        // Empty state
        <div className="admin-orders-page__empty">
          <FiPackage size={48} />
          <p>No orders found</p>
          {(filterStatus || searchTerm || cityFilter) && <p className="admin-orders-page__empty-hint">Try adjusting your filters</p>}
        </div>
      ) : (
        <>
          <p className="admin-orders-page__results-count">
            Showing {orders.length} of {orderPagination?.total || 0} matching orders
          </p>
          {loading && <p className="admin-orders-page__loading-note" aria-live="polite">Updating results...</p>}
          <div className="admin-orders-page__list-shell" aria-busy={loading}>
            <table className="admin-orders-page__orders-table">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Items</th>
                  <th scope="col">Total / Payment</th>
                  <th scope="col">Ship to</th>
                  <th scope="col">Fulfillment</th>
                  <th scope="col"><span className="admin-orders-page__visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const items = order.items || [];
                  const itemQuantity = items.reduce((total, item) => total + (Number(item.quantity) || 0), 0);

                  return (
                    <tr key={order._id}>
                      <td>
                        <div className="admin-orders-page__order-cell">
                          <Link to={`/admin/orders/${order._id}`} className="admin-orders-page__order-id">
                            #{order._id.slice(-6).toUpperCase()}
                          </Link>
                          <span className={`admin-orders-page__status-badge admin-orders-page__status-badge--${order.orderStatus}`}>
                            {order.orderStatus === 'placed' && <FiPackage />}
                            {order.orderStatus === 'shipped' && <FiTruck />}
                            {order.orderStatus === 'delivered' && <FiCheckCircle />}
                            {order.orderStatus === 'cancelled' && <FiXCircle />}
                            {formatStatus(order.orderStatus)}
                          </span>
                          <time className="admin-orders-page__order-date" dateTime={order.createdAt}>
                            {new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                          </time>
                        </div>
                      </td>
                      <td>
                        <div className="admin-orders-page__customer-cell">
                          <span className="admin-orders-page__cell-primary">{order.user?.name || 'Unknown customer'}</span>
                          <span className="admin-orders-page__cell-secondary">{order.user?.email || 'No email'}</span>
                        </div>
                      </td>
                      <td>
                        <div className="admin-orders-page__cell-stack">
                          <span className="admin-orders-page__cell-primary">{itemQuantity} items</span>
                          <span className="admin-orders-page__cell-secondary">{items.length} line items</span>
                        </div>
                      </td>
                      <td>
                        <div className="admin-orders-page__cell-stack">
                          <span className="admin-orders-page__cell-primary">
                            ₹{Number(order.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <span className="admin-orders-page__cell-secondary">{order.paymentMethod || 'Payment method unknown'}</span>
                          <span className={`admin-orders-page__payment-badge admin-orders-page__payment-badge--${order.paymentStatus}`}>
                            {order.paymentStatus || 'unknown'}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="admin-orders-page__cell-stack">
                          <span className="admin-orders-page__cell-primary">{order.shippingAddress?.city || 'No city'}</span>
                          <span className="admin-orders-page__cell-secondary">{order.shippingAddress?.postalCode || 'No postal code'}</span>
                        </div>
                      </td>
                      <td>
                        <div className="admin-orders-page__cell-stack">
                          <span className="admin-orders-page__cell-secondary">Courier: {formatCourierStatus(order.courierStatus)}</span>
                          <span className="admin-orders-page__cell-secondary">Delivery: {formatStatus(order.deliveryStatus || 'pending')}</span>
                        </div>
                      </td>
                      <td>
                        <div className="admin-orders-page__row-actions">
                          <Link to={`/admin/orders/${order._id}`} className="admin-orders-page__action-hint">
                            View
                          </Link>
                          {canSendToCourier(order) && (
                            <button
                              type="button"
                              className="admin-orders-page__send-courier-btn"
                              onClick={() => handleSendToCourier(order._id)}
                              disabled={sendingOrderId !== null}
                            >
                              <FiSend />
                              {sendingOrderId === order._id ? 'Sending...' : 'Send to courier'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {orderPagination?.total > 0 && (
            <nav className="admin-orders-page__pagination" aria-label="Order list pages">
              <span>Page {page} of {totalPages}</span>
              <div>
                <button
                  type="button"
                  className="admin-orders-page__page-btn"
                  onClick={() => setPage((currentPage) => currentPage - 1)}
                  disabled={loading || page <= 1}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="admin-orders-page__page-btn"
                  onClick={() => setPage((currentPage) => currentPage + 1)}
                  disabled={loading || page >= totalPages}
                >
                  Next
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
