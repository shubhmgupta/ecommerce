import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, XCircle, Clock, Package, DollarSign, TrendingUp, Calendar, MoreHorizontal, Eye } from 'lucide-react';
import toast from 'react-hot-toast';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [ordersMeta, setOrdersMeta] = useState({ current_page: 1, last_page: 1, total: 0, per_page: 10 });
  const [recentPayments, setRecentPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedFilter, setSelectedFilter] = useState('all');

  const token = localStorage.getItem('token');

  useEffect(() => {
    fetchDashboardStats();
    fetchOrders(1);
  }, [selectedFilter]);

  const fetchDashboardStats = async () => {
    try {
      // primary dashboard stats (AdminDashboardController::stats)
      const res = await fetch('http://localhost:8000/api/admin/dashboard/stats', {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      if (!res.ok) throw new Error('Failed to load dashboard stats')
      const data = await res.json();

      // system overview (has new_orders_today)
      let overview = {};
      try {
        const oRes = await fetch('http://localhost:8000/api/admin/dashboard/overview', {
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
        });
        if (oRes.ok) overview = await oRes.json();
      } catch (e) { /* ignore overview errors */ }

      // fetch categories and coupons counts (best-effort)
      let categoriesCount = null;
      try {
        const cRes = await fetch('http://localhost:8000/api/admin/categories', { headers: { 'Authorization': `Bearer ${token}` } });
        if (cRes.ok) {
          const cats = await cRes.json();
          categoriesCount = Array.isArray(cats) ? cats.length : (cats.data ? cats.data.length : null);
        }
      } catch (e) { }

      let couponsCount = null;
      try {
        const cpRes = await fetch('http://localhost:8000/api/admin/coupons', { headers: { 'Authorization': `Bearer ${token}` } });
        if (cpRes.ok) {
          const cps = await cpRes.json();
          couponsCount = Array.isArray(cps) ? cps.length : (cps.data ? cps.data.length : null);
        }
      } catch (e) { }

      // normalize into keys the UI expects
      const normalized = {
        total_orders: data.totalOrders ?? data.total_orders ?? 0,
        confirmed_orders: (data.ordersByStatus && (data.ordersByStatus.confirmed ?? data.ordersByStatus['confirmed'])) ?? data.confirmed_orders ?? 0,
        total_revenue: data.totalRevenue ?? data.total_revenue ?? 0,
        today_orders: (overview.activity && overview.activity.new_orders_today) ?? data.today_orders ?? 0,
        total_products: data.totalProducts ?? data.total_products ?? 0,
        total_users: data.totalUsers ?? data.total_users ?? 0,
        total_categories: categoriesCount ?? data.totalCategories ?? data.total_categories ?? 0,
        total_coupons: couponsCount ?? data.totalCoupons ?? data.total_coupons ?? 0,
        // pass-through raw fields for other UI pieces
        recentOrders: data.recentOrders ?? data.recent_orders ?? [],
        ordersByStatus: data.ordersByStatus ?? data.orders_by_status ?? {}
      };

      setStats(normalized);
      // map recent payments from recentOrders (server provides recentOrders)
      setRecentPayments((data.recentOrders ?? data.recent_orders ?? []).map(r => ({
        order_id: r.order_id || r.id || r.orderNumber || r.order_number,
        user: r.user || null,
        grand_total: r.grand_total ?? r.total_amount ?? r.amount,
        payments: r.payments ?? [],
        updated_at: r.updated_at ?? r.placed_at ?? null,
        payment_status: r.payment_status ?? null
      })));
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      toast.error('Failed to load dashboard statistics');
    }
  };

  const fetchOrders = async (page = 1) => {
    try {
      setLoading(true);
  // request 10 items per page
  const perPage = 7;
  let url = `http://localhost:8000/api/admin/orders?page=${page}&per_page=${perPage}`;

      if (selectedFilter !== 'all') {
        url += `&payment_status=${selectedFilter}`;
      }

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        let allItems = [];
        let meta = null;

        if (data && data.orders && data.orders.data) {
          // case 2
          allItems = data.orders.data || [];
          meta = data.orders;
        } else if (data && data.data && Array.isArray(data.data) && (data.current_page || data.last_page || data.total)) {
          // case 1: paginated object at top level
          allItems = data.data || [];
          meta = data;
        } else if (data && data.data && data.data.data) {
          // nested double-wrap
          allItems = data.data.data || [];
          meta = data.data;
        } else if (data && Array.isArray(data.orders)) {
          // case 3: wrapped array
          allItems = data.orders;
          meta = { total: allItems.length };
        } else if (data && Array.isArray(data.data)) {
          allItems = data.data;
          meta = { total: allItems.length };
        } else if (Array.isArray(data)) {
          // case 4: raw array
          allItems = data;
          meta = { total: allItems.length };
        } else if (data && data.orders && Array.isArray(data.orders.data) === false && typeof data.orders === 'object') {
          // defensive: orders object but not shaped as above
          allItems = data.orders.data || [];
          meta = data.orders;
        } else {
          // fallback: try to pick data.orders or data.data if they exist
          allItems = data.orders || data.data || [];
          if (!Array.isArray(allItems)) allItems = [];
          meta = { total: allItems.length };
        }

        // If the server provided pagination meta (current_page etc), trust it and show items as-is
        if (meta && (meta.current_page || meta.last_page || meta.per_page || meta.perPage || meta.total)) {
          const per = meta.per_page ?? meta.perPage ?? perPage;
          // If server accidentally returned a full list, still slice to per to keep UI consistent
          const pageItems = allItems.length > per ? allItems.slice(0, per) : allItems;
          setOrders(pageItems);
          setOrdersMeta({
            current_page: meta.current_page || page,
            last_page: meta.last_page || Math.max(1, Math.ceil((meta.total || allItems.length) / per)),
            total: meta.total ?? allItems.length,
            per_page: per
          });
        } else {
          // No server pagination provided -> do client-side pagination
          const total = allItems.length;
          const last = Math.max(1, Math.ceil(total / perPage));
          const current = Math.min(Math.max(1, page), last);
          const start = (current - 1) * perPage;
          const pageItems = allItems.slice(start, start + perPage);
          setOrders(pageItems);
          setOrdersMeta({ current_page: current, last_page: last, total, per_page: perPage });
        }
      }
    } catch (error) {
      console.error('Error fetching orders:', error);
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  const updateOrderStatus = async (orderId, orderStatus, paymentStatus = null) => {
    try {
      const response = await fetch(`http://localhost:8000/api/admin/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          order_status: orderStatus,
          ...(paymentStatus && { payment_status: paymentStatus })
        })
      });

      if (response.ok) {
        toast.success(`Order #${orderId} status updated to ${orderStatus}`);
        fetchOrders(ordersMeta.current_page || 1); // Refresh the orders list, keep current page
        fetchDashboardStats(); // Refresh stats
      } else {
        toast.error('Failed to update order status');
      }
    } catch (error) {
      console.error('Error updating order status:', error);
      toast.error('Error updating order status');
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-500" />;
      case 'pending':
        return <Clock className="w-5 h-5 text-yellow-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-500" />;
    }
  };

  const getStatusBadge = (status) => {
    const baseClasses = "px-2 py-1 rounded-full text-xs font-medium";
    switch (status) {
      case 'completed':
        return `${baseClasses} bg-green-100 text-green-800`;
      case 'confirmed':
        return `${baseClasses} bg-green-100 text-green-800`;
      case 'failed':
        return `${baseClasses} bg-red-100 text-red-800`;
      case 'pending':
        return `${baseClasses} bg-yellow-100 text-yellow-800`;
      case 'cancelled':
        return `${baseClasses} bg-red-100 text-red-800`;
      default:
        return `${baseClasses} bg-gray-100 text-gray-800`;
    }
  };

  // Compact dynamic stat configuration
  const statConfig = [
    { key: 'total_orders', label: 'Total Orders', icon: Package, color: 'blue' },
    { key: 'confirmed_orders', label: 'Confirmed', icon: CheckCircle, color: 'green' },
    { key: 'total_revenue', label: 'Revenue', icon: DollarSign, color: 'green' },
    { key: 'today_orders', label: "Today's Orders", icon: TrendingUp, color: 'purple' }
  ];

  if (loading && !stats) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading admin dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Admin Dashboard</h1>
          <p className="text-sm text-gray-600">Overview — payments, orders, quick actions</p>
        </div>
      </div>

      {/* Quick actions (compact) */}
      <div className="mb-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link to="/admin/products" className="bg-white rounded-md shadow-sm p-3 flex items-center justify-between space-x-3 hover:shadow">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-blue-50 rounded-md"><Package className="w-5 h-5 text-blue-600" /></div>
              <div className="text-sm">
                <div className="font-medium text-gray-900">Products</div>
                <div className="text-xs text-gray-500">Manage</div>
              </div>
            </div>
            <div className="text-sm font-semibold text-gray-700">{stats ? (stats.total_products ?? '—') : '—'}</div>
          </Link>

          <Link to="/admin/categories" className="bg-white rounded-md shadow-sm p-3 flex items-center justify-between space-x-3 hover:shadow">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-green-50 rounded-md"><Package className="w-5 h-5 text-green-600" /></div>
              <div className="text-sm">
                <div className="font-medium text-gray-900">Categories</div>
                <div className="text-xs text-gray-500">Manage</div>
              </div>
            </div>
            <div className="text-sm font-semibold text-gray-700">{stats ? (stats.total_categories ?? '—') : '—'}</div>
          </Link>

          <Link to="/admin/orders" className="bg-white rounded-md shadow-sm p-3 flex items-center justify-between space-x-3 hover:shadow">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-purple-50 rounded-md"><Calendar className="w-5 h-5 text-purple-600" /></div>
              <div className="text-sm">
                <div className="font-medium text-gray-900">Orders</div>
                <div className="text-xs text-gray-500">View</div>
              </div>
            </div>
            <div className="text-sm font-semibold text-gray-700">{stats ? (stats.total_orders ?? '—') : '—'}</div>
          </Link>

          <Link to="/admin/coupons" className="bg-white rounded-md shadow-sm p-3 flex items-center justify-between space-x-3 hover:shadow">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-yellow-50 rounded-md"><DollarSign className="w-5 h-5 text-yellow-600" /></div>
              <div className="text-sm">
                <div className="font-medium text-gray-900">Coupons</div>
                <div className="text-xs text-gray-500">Manage</div>
              </div>
            </div>
            <div className="text-sm font-semibold text-gray-700">{stats ? (stats.total_coupons ?? '—') : '—'}</div>
          </Link>
        </div>
      </div>

      {/* Stats Cards (dynamic, compact) */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {statConfig.map((s) => {
            const Icon = s.icon;
            const value = s.key === 'total_revenue' ? `₹${(stats[s.key] || 0).toLocaleString()}` : (stats[s.key] ?? 0);
            return (
              <div key={s.key} className="bg-white rounded-md shadow-sm p-3 flex items-center">
                <div className={`p-2 rounded-md bg-${s.color}-50`}>
                  <Icon className={`w-5 h-5 text-${s.color}-600`} />
                </div>
                <div className="ml-3 text-sm">
                  <div className="text-xs text-gray-500">{s.label}</div>
                  <div className="font-semibold text-gray-900">{value}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Confirmed Payments */}
      {recentPayments.length > 0 && (
        <div className="bg-white rounded-md shadow-sm mb-6">
          <div className="px-3 py-2 border-b border-gray-200">
            <h2 className="text-sm font-medium text-gray-900 flex items-center">
              <CheckCircle className="w-4 h-4 text-green-500 mr-2" />
              Recent Confirmed Payments
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Order</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Amt</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Method</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {recentPayments.slice(0,5).map((order) => (
                  <tr key={order.order_id} className="hover:bg-gray-50">
                    <td className="px-3 py-2 whitespace-nowrap font-medium text-gray-900">#{order.order_id}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-gray-700">{order.user?.name || 'N/A'}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-gray-900">₹{order.grand_total?.toLocaleString()}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-gray-700">{order.payments?.[0]?.payment_gateway || order.payment_method}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-gray-500">{new Date(order.updated_at).toLocaleDateString()}</td>
                    <td className="px-3 py-2 whitespace-nowrap"><span className={getStatusBadge(order.payment_status)}>{order.payment_status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Orders Table */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-3 py-2 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-medium text-gray-900">All Orders</h2>
            <div className="flex space-x-2">
              <select
                value={selectedFilter}
                onChange={(e) => setSelectedFilter(e.target.value)}
                className="border border-gray-300 rounded-md px-2 py-1 text-sm"
              >
                <option value="all">All Orders</option>
                <option value="completed">Completed Payments</option>
                <option value="pending">Pending Payments</option>
                <option value="failed">Failed Payments</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-2 text-gray-600">Loading orders...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No orders found
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Order</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Amt</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Payment</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {orders.map((order) => (
                  <tr key={order.order_id} className="hover:bg-gray-50">
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-5 h-5">{getStatusIcon(order.payment_status)}</div>
                        <div className="ml-2">
                          <div className="text-sm font-medium text-gray-900">#{order.order_id}</div>
                          <div className="text-xs text-gray-500">{order.items?.length || 0} items</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{order.user?.name || 'N/A'}</div>
                      <div className="text-xs text-gray-500">{order.user?.email || ''}</div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-900">₹{order.grand_total?.toLocaleString()}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="text-xs"><span className={getStatusBadge(order.payment_status)}>{order.payment_status}</span></div>
                      <div className="text-xs text-gray-500 mt-1">{order.payment_method}</div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap"><span className={getStatusBadge(order.order_status)}>{order.order_status}</span></td>
                    <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-500">{new Date(order.placed_at).toLocaleDateString()}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-2">
                        {order.order_status === 'pending' && order.payment_status === 'completed' && (
                          <button
                            onClick={() => updateOrderStatus(order.order_id, 'confirmed')}
                            className="text-green-600 hover:text-green-900 px-2 py-0.5 border border-green-600 rounded text-xs"
                            title="Confirm order"
                          >
                            Confirm
                          </button>
                        )}
                        {order.order_status === 'confirmed' && (
                          <button
                            onClick={() => updateOrderStatus(order.order_id, 'processing')}
                            className="text-blue-600 hover:text-blue-900 px-2 py-0.5 border border-blue-600 rounded text-xs"
                            title="Mark as processing"
                          >
                            Process
                          </button>
                        )}
                        <Link to={`/admin/orders`} className="text-gray-500 hover:text-gray-700 text-xs" title="View orders">
                          <Eye className="w-4 h-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {/* Pagination controls */}
        <div className="px-3 py-2 flex items-center justify-between border-t border-gray-100">
          <div className="text-xs text-gray-600">
            Showing {Math.min(((ordersMeta.current_page-1)*ordersMeta.per_page)+1, ordersMeta.total || 0)} - {Math.min(ordersMeta.current_page*ordersMeta.per_page, ordersMeta.total || 0)} of {ordersMeta.total}
          </div>
          <div className="flex items-center space-x-1">
            <button
              onClick={() => fetchOrders(Math.max(1, (ordersMeta.current_page || 1) - 1))}
              disabled={ordersMeta.current_page <= 1}
              className={`px-2 py-1 text-xs rounded ${ordersMeta.current_page <= 1 ? 'text-gray-300 border-gray-200' : 'text-gray-700 border-gray-300' } border`}
            >Prev</button>

            {/* page numbers (small window) */}
            {(() => {
              const pages = [];
              const current = ordersMeta.current_page || 1;
              const last = ordersMeta.last_page || 1;
              let start = Math.max(1, current - 2);
              let end = Math.min(last, start + 4);
              if (end - start < 4) start = Math.max(1, end - 4);
              for (let p = start; p <= end; p++) {
                pages.push(
                  <button
                    key={p}
                    onClick={() => fetchOrders(p)}
                    className={`px-2 py-1 text-xs rounded ${p === current ? 'bg-blue-600 text-white' : 'text-gray-700 bg-white border border-gray-200'}`}
                  >{p}</button>
                )
              }
              return pages;
            })()}

            <button
              onClick={() => fetchOrders(Math.min((ordersMeta.last_page || 1), (ordersMeta.current_page || 1) + 1))}
              disabled={ordersMeta.current_page >= (ordersMeta.last_page || 1)}
              className={`px-2 py-1 text-xs rounded ${ordersMeta.current_page >= (ordersMeta.last_page || 1) ? 'text-gray-300 border-gray-200' : 'text-gray-700 border-gray-300' } border`}
            >Next</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
