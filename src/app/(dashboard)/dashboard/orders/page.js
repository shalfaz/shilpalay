"use client";

import { Eye, Search, Filter, Download } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Swal from 'sweetalert2';

export default function OrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    let active = true;

    const loadOrders = async () => {
      try {
        const res = await fetch('/api/admin/orders', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (active) setOrders(Array.isArray(data) ? data : []);
        } else if (active) {
          setOrders([]);
        }
      } catch (error) {
        console.error('Error fetching orders:', error);
        if (active) setOrders([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadOrders();

    const handleOrderUpdate = () => {
      loadOrders();
    };

    window.addEventListener('orderUpdated', handleOrderUpdate);
    return () => {
      active = false;
      window.removeEventListener('orderUpdated', handleOrderUpdate);
    };
  }, []);

  const filteredOrders = orders.filter((order) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      order.orderNumber?.toLowerCase().includes(q) ||
      order.customer?.name?.toLowerCase().includes(q) ||
      order.customer?.email?.toLowerCase().includes(q) ||
      order.shippingAddress?.firstName?.toLowerCase().includes(q) ||
      order.shippingAddress?.lastName?.toLowerCase().includes(q) ||
      order.paymentDetails?.trxId?.toLowerCase().includes(q) ||
      order.paymentDetails?.bkashNumber?.toLowerCase().includes(q);

    const matchesStatus = statusFilter === 'all' || order.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status) => {
    switch (String(status || '').toLowerCase()) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'processing':
        return 'bg-blue-100 text-blue-800';
      case 'shipped':
        return 'bg-purple-100 text-purple-800';
      case 'delivered':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      case 'returned':
        return 'bg-orange-100 text-orange-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPaymentStatusColor = (paymentStatus) => {
    switch (String(paymentStatus || '').toLowerCase()) {
      case 'paid':
        return 'bg-green-100 text-green-800';
      case 'pending':
        return 'bg-amber-100 text-amber-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      case 'refunded':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatPaymentMethod = (method) => {
    const upper = String(method || 'COD').toUpperCase();
    if (upper === 'BKASH') return 'bKash';
    if (upper === 'COD') return 'COD';
    return method || 'COD';
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const updateOrderStatus = async (orderId, newStatus) => {
    const result = await Swal.fire({
      title: 'Update Order Status?',
      text: `Change status to ${newStatus}?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#000',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Yes, update',
    });

    if (result.isConfirmed) {
      try {
        const res = await fetch(`/api/admin/orders/${orderId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus }),
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.message || 'Failed to update order status');
        }

        const { order: updatedOrder } = await res.json();
        setOrders((prev) => prev.map((o) => (o._id === orderId ? updatedOrder : o)));
        window.dispatchEvent(new CustomEvent('orderUpdated'));
        Swal.fire('Success', `Order status updated to ${newStatus}`, 'success');
      } catch (error) {
        Swal.fire('Error', error.message || 'Failed to update order status', 'error');
      }
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">All Orders</h1>
          <p className="text-sm text-gray-500 mt-1">Manage and track all customer orders</p>
        </div>
        <button className="flex items-center gap-2 bg-black text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors">
          <Download className="w-4 h-4" />
          Export
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by order #, customer, email, or bKash TrxID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-black"
            />
          </div>
          <div className="relative">
            <Filter className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="pl-10 pr-8 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-black appearance-none bg-white"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
              <option value="returned">Returned</option>
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left py-4 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Order #</th>
                <th className="text-left py-4 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Customer</th>
                <th className="text-left py-4 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Items</th>
                <th className="text-left py-4 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                <th className="text-left py-4 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Total</th>
                <th className="text-left py-4 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Payment</th>
                <th className="text-center py-4 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="text-center py-4 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Quick Actions</th>
                <th className="text-right py-4 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan="9" className="text-center py-8 text-gray-500">
                    Loading orders...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan="9" className="text-center py-12">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center">
                        <Search className="w-8 h-8 text-gray-400" />
                      </div>
                      <p className="text-gray-500">No orders found</p>
                      <p className="text-sm text-gray-400">
                        Orders will appear here once customers complete checkout
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const isBkash = String(order.paymentMethod || '').toUpperCase() === 'BKASH';
                  const customerName =
                    order.customer?.name ||
                    `${order.shippingAddress?.firstName || ''} ${order.shippingAddress?.lastName || ''}`.trim() ||
                    'Guest';

                  return (
                    <tr key={order._id} className="hover:bg-gray-50 transition-colors">
                      <td className="py-4 px-5">
                        <span className="font-medium text-gray-900 font-mono text-xs">
                          #{order.orderNumber || order._id.slice(-8)}
                        </span>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex flex-col">
                          <span className="font-medium text-gray-900 text-sm">{customerName}</span>
                          <span className="text-xs text-gray-500">
                            {order.customer?.email || order.shippingAddress?.email || order.shippingAddress?.mobile}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-2">
                          {order.items?.slice(0, 3).map((item, idx) => (
                            <div
                              key={idx}
                              className="relative w-8 h-8 rounded border border-gray-200 overflow-hidden shrink-0"
                            >
                              {item.images?.thumbnail ? (
                                <Image
                                  src={item.images.thumbnail}
                                  alt={item.name}
                                  fill
                                  className="object-cover"
                                />
                              ) : (
                                <div className="w-full h-full bg-gray-100 flex items-center justify-center">
                                  <span className="text-[8px] text-gray-400">N/A</span>
                                </div>
                              )}
                            </div>
                          ))}
                          {order.items?.length > 3 && (
                            <span className="text-xs text-gray-500">+{order.items.length - 3}</span>
                          )}
                          <span className="text-xs text-gray-500">({order.items?.length || 0})</span>
                        </div>
                      </td>
                      <td className="py-4 px-5 text-xs text-gray-600 whitespace-nowrap">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span className="font-semibold text-gray-900 text-sm tabular-nums">
                          ৳ {Number(order.total || 0).toFixed(2)}
                        </span>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                                isBkash
                                  ? 'bg-pink-100 text-[#E2136E]'
                                  : 'bg-gray-100 text-gray-800'
                              }`}
                            >
                              {formatPaymentMethod(order.paymentMethod)}
                            </span>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium capitalize ${getPaymentStatusColor(
                                order.paymentStatus
                              )}`}
                            >
                              {order.paymentStatus || 'Pending'}
                            </span>
                          </div>
                          {isBkash && order.paymentDetails?.trxId && (
                            <span className="text-[11px] font-mono text-gray-500">
                              TrxID: {order.paymentDetails.trxId}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-5 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusColor(
                            order.status
                          )}`}
                        >
                          {order.status || 'pending'}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {order.status === 'pending' && (
                            <button
                              onClick={() => updateOrderStatus(order._id, 'processing')}
                              className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors cursor-pointer"
                              title="Mark as Processing"
                            >
                              Process
                            </button>
                          )}
                          {order.status === 'processing' && (
                            <button
                              onClick={() => updateOrderStatus(order._id, 'delivered')}
                              className="px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded hover:bg-green-200 transition-colors cursor-pointer"
                              title="Mark as Delivered"
                            >
                              Deliver
                            </button>
                          )}
                          {order.status !== 'cancelled' && order.status !== 'delivered' && (
                            <button
                              onClick={() => updateOrderStatus(order._id, 'cancelled')}
                              className="px-2 py-1 text-xs font-medium bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors cursor-pointer"
                              title="Cancel Order"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => router.push(`/dashboard/orders/${order._id}`)}
                            className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
