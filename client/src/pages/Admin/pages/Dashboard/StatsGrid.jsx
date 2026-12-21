import React from 'react';
import { FiDollarSign, FiShoppingCart, FiShoppingBag, FiClock, FiTrendingUp, FiTrendingDown, FiAlertCircle } from 'react-icons/fi';

const PERIOD_LABELS = { today: 'Today', month: 'This month', year: 'This year' };
const PREVIOUS_PERIOD_LABELS = { today: 'yesterday', month: 'last month', year: 'last year' };

export default function StatsGrid({ stats, period }) {
  const periodLabel = PERIOD_LABELS[period];
  return (
    <div className="admin-dashboard__stats-grid">
      {/* Revenue Card */}
      <div className="admin-dashboard__stat-card admin-dashboard__stat-card--revenue">
        <div className="admin-dashboard__stat-icon">
          <FiDollarSign />
        </div>
        <div className="admin-dashboard__stat-content">
          <p className="admin-dashboard__stat-label">Revenue · {periodLabel}</p>
          <h2 className="admin-dashboard__stat-value">₹{stats.revenue.toLocaleString('en-IN')}</h2>
          <div className="admin-dashboard__stat-footer">
            <span className={`admin-dashboard__stat-change ${stats.revenueGrowth >= 0 ? 'admin-dashboard__stat-change--positive' : 'admin-dashboard__stat-change--negative'}`}>
              {stats.revenueGrowth >= 0 ? <FiTrendingUp /> : <FiTrendingDown />}
              {stats.revenueGrowth >= 0 ? '+' : '-'}{Math.abs(stats.revenueGrowth).toFixed(1)}% vs {PREVIOUS_PERIOD_LABELS[period]}
            </span>
          </div>
        </div>
      </div>
      {/* Orders Card */}
      <div className="admin-dashboard__stat-card admin-dashboard__stat-card--orders">
        <div className="admin-dashboard__stat-icon">
          <FiShoppingCart />
        </div>
        <div className="admin-dashboard__stat-content">
          <p className="admin-dashboard__stat-label">Orders · {periodLabel}</p>
          <h2 className="admin-dashboard__stat-value">{stats.orders}</h2>
          <div className="admin-dashboard__stat-footer">
            <span className="admin-dashboard__stat-detail">All order statuses</span>
          </div>
        </div>
      </div>
      {/* Products Card */}
      <div className="admin-dashboard__stat-card admin-dashboard__stat-card--products">
        <div className="admin-dashboard__stat-icon">
          <FiShoppingBag />
        </div>
        <div className="admin-dashboard__stat-content">
          <p className="admin-dashboard__stat-label">Catalog products</p>
          <h2 className="admin-dashboard__stat-value">{stats.totalProducts}</h2>
          <div className="admin-dashboard__stat-footer">
            <span className="admin-dashboard__stat-detail">
              <FiAlertCircle /> {stats.lowStockProducts} below 10 units
            </span>
          </div>
        </div>
      </div>
      {/* Pending Orders Card */}
      <div className="admin-dashboard__stat-card admin-dashboard__stat-card--pending">
        <div className="admin-dashboard__stat-icon">
          <FiClock />
        </div>
        <div className="admin-dashboard__stat-content">
          <p className="admin-dashboard__stat-label">Open orders</p>
          <h2 className="admin-dashboard__stat-value">{stats.pendingOrders}</h2>
          <div className="admin-dashboard__stat-footer">
            <span className="admin-dashboard__stat-detail">Placed or shipped · all time</span>
          </div>
        </div>
      </div>
    </div>
  );
}
