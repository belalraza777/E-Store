import './Dashboard.css';
import React, { useEffect, useState } from 'react';
import { FiBarChart2 } from 'react-icons/fi';
import Skeleton from '../../../../components/ui/Skeleton/Skeleton.jsx';
import { getAdminDashboard } from '../../../../api/adminDashboardApi.js';

import StatsGrid from './StatsGrid.jsx';
import RecentOrders from './RecentOrders.jsx';
import LowStockAlert from './LowStockAlert.jsx';
import QuickActions from './QuickActions.jsx';

function AdminDashboard() {
  const [period, setPeriod] = useState('today');
  const [requestId, setRequestId] = useState(0);
  const [response, setResponse] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    getAdminDashboard(period, controller.signal).then((result) => {
      if (!active || result.cancelled) return;
      setResponse({
        period,
        data: result.success ? result.data : null,
        error: result.success ? '' : result.message,
      });
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [period, requestId]);

  const currentResponse = response?.period === period ? response : null;
  const dashboard = currentResponse?.data;
  const error = currentResponse?.error || '';
  const loading = !currentResponse;

  return (
    <div className="admin-dashboard">
      <div className="admin-dashboard__header">
        <div>
          <p className="admin-dashboard__eyebrow"><FiBarChart2 /> Admin</p>
          <h1>Dashboard</h1>
          <p className="admin-dashboard__subtext">Overview of your e-store performance</p>
        </div>
        <label className="admin-dashboard__period-filter">
          <span>Report period</span>
          <select value={period} onChange={(event) => setPeriod(event.target.value)}>
            <option value="today">Today</option>
            <option value="month">This month</option>
            <option value="year">This year</option>
          </select>
        </label>
      </div>

      {error && <p className="admin-dashboard__error" role="alert">{error}</p>}
      {error && (
        <button className="admin-dashboard__retry" type="button" onClick={() => setRequestId((id) => id + 1)}>
          Try again
        </button>
      )}
      {loading && dashboard && <p className="admin-dashboard__refreshing" aria-live="polite">Updating dashboard...</p>}
      {loading && !dashboard && (
        <div className="admin-dashboard__loading" aria-busy="true">
          <Skeleton variant="text" width="260px" aria-label="Loading dashboard" />
          <Skeleton variant="text" width="200px" />
        </div>
      )}
      {dashboard && (
        <>
          <StatsGrid stats={dashboard.stats} period={period} />
          <div className="admin-dashboard__content">
            <RecentOrders recentOrders={dashboard.recentOrders} period={period} />
            <LowStockAlert
              lowStockItems={dashboard.lowStockProducts}
              lowStockCount={dashboard.stats.lowStockProducts}
            />
          </div>
          <QuickActions />
        </>
      )}
    </div>
  );
}

export default React.memo(AdminDashboard);
