"use client";

import { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Truck, Smartphone, Package, ArrowRight } from 'lucide-react';

function OrderConfirmationContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId');

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadOrder = async () => {
      // Read sessionStorage snapshot first for instant display
      let fallbackOrder = null;
      try {
        const cached = sessionStorage.getItem('lastPlacedOrder');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (!orderId || parsed._id === orderId || parsed.orderNumber === orderId) {
            fallbackOrder = parsed;
            if (active) setOrder(parsed);
          }
        }
      } catch {
        // Ignore storage errors
      }

      if (orderId) {
        try {
          const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`);
          if (res.ok) {
            const freshOrder = await res.json();
            if (active) setOrder(freshOrder);
          }
        } catch (error) {
          console.error('Error loading confirmation order:', error);
        }
      }

      if (active) {
        if (!fallbackOrder && !orderId) setOrder(null);
        setLoading(false);
      }
    };

    loadOrder();
    return () => {
      active = false;
    };
  }, [orderId]);

  if (loading) {
    return (
      <div className="min-h-[60vh] bg-white flex items-center justify-center px-4">
        <p className="text-xs uppercase tracking-[0.16em] text-gray-500">
          Loading order confirmation...
        </p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-[60vh] bg-white flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full text-center border border-[#e5e7eb] p-8">
          <Package className="w-10 h-10 text-gray-400 mx-auto mb-4 stroke-[1.5]" />
          <h1 className="text-lg font-bold uppercase tracking-[0.14em] text-gray-900 mb-2">
            Order Confirmation
          </h1>
          <p className="text-sm text-gray-600 mb-6">
            We couldn&apos;t load the order summary directly, but you can review all your orders in your account.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/my-account/order-history"
              className="bg-black text-white px-6 py-3 text-xs uppercase tracking-[0.15em] font-medium hover:bg-gray-800 transition-colors"
            >
              My Orders
            </Link>
            <Link
              href="/"
              className="border border-black text-black px-6 py-3 text-xs uppercase tracking-[0.15em] font-medium hover:bg-neutral-50 transition-colors"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isBkash = String(order.paymentMethod || '').toUpperCase() === 'BKASH';

  return (
    <div className="min-h-screen bg-white py-10 md:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="border border-[#e5e7eb] bg-white p-6 sm:p-10">
          {/* Header */}
          <div className="text-center pb-8 border-b border-[#e5e7eb]">
            <CheckCircle2 className="w-12 h-12 text-black mx-auto mb-4 stroke-[1.5]" />
            <p className="text-[11px] uppercase tracking-[0.2em] text-gray-500 font-medium mb-1">
              Thank You For Shopping With Shilpalay
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold uppercase tracking-[0.1em] text-gray-900">
              Order Confirmed
            </h1>
            <p className="mt-3 text-sm text-gray-600">
              Order Number:{' '}
              <span className="font-mono font-semibold text-gray-900">
                #{order.orderNumber}
              </span>
            </p>
          </div>

          {/* Payment & Delivery Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-[#e5e7eb]">
            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-[0.15em] text-gray-500 font-semibold">
                Payment Details
              </p>
              <div className="flex items-center gap-2">
                {isBkash ? (
                  <Smartphone className="w-4 h-4 text-[#E2136E]" />
                ) : (
                  <Truck className="w-4 h-4 text-gray-800" />
                )}
                <span className="text-sm font-semibold text-gray-900">
                  {isBkash ? 'bKash (Manual Verification)' : 'Cash on Delivery (COD)'}
                </span>
              </div>
              <p className="text-xs text-gray-600">
                Payment Status:{' '}
                <span className="font-semibold text-amber-700">
                  {order.paymentStatus || 'Pending'}
                </span>
              </p>
              {isBkash && order.paymentDetails && (
                <div className="mt-2 p-3 bg-neutral-50 border border-[#e5e7eb] text-xs space-y-1">
                  <p className="text-gray-600">
                    Sender Number:{' '}
                    <span className="font-mono font-semibold text-gray-900">
                      {order.paymentDetails.bkashNumber}
                    </span>
                  </p>
                  <p className="text-gray-600">
                    TrxID:{' '}
                    <span className="font-mono font-semibold text-gray-900">
                      {order.paymentDetails.trxId}
                    </span>
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-[0.15em] text-gray-500 font-semibold">
                Shipping Address
              </p>
              <p className="text-sm font-medium text-gray-900">
                {order.shippingAddress?.firstName} {order.shippingAddress?.lastName}
              </p>
              <p className="text-xs text-gray-600">{order.shippingAddress?.streetAddress1}</p>
              {order.shippingAddress?.streetAddress2 && (
                <p className="text-xs text-gray-600">{order.shippingAddress.streetAddress2}</p>
              )}
              <p className="text-xs text-gray-600">
                {order.shippingAddress?.city}, {order.shippingAddress?.district}{' '}
                {order.shippingAddress?.zipCode}
              </p>
              <p className="text-xs text-gray-600">{order.shippingAddress?.mobile}</p>
            </div>
          </div>

          {/* Items Summary */}
          <div className="py-6 border-b border-[#e5e7eb]">
            <p className="text-[11px] uppercase tracking-[0.15em] text-gray-500 font-semibold mb-4">
              Order Summary ({order.items?.length || 0} {order.items?.length === 1 ? 'item' : 'items'})
            </p>
            <div className="space-y-3">
              {order.items?.map((item, idx) => {
                const unitPrice = item.price?.salePrice || item.price?.regularPrice || 0;
                return (
                  <div key={item._id || idx} className="flex items-center justify-between text-sm">
                    <div className="pr-4">
                      <p className="font-medium text-gray-900">{item.name}</p>
                      <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                    </div>
                    <p className="font-medium text-gray-900 tabular-nums whitespace-nowrap">
                      ৳ {(unitPrice * (item.quantity || 1)).toFixed(2)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Totals */}
          <div className="py-6 space-y-2 text-xs">
            <div className="flex justify-between text-gray-600">
              <span className="uppercase tracking-[0.1em]">Subtotal</span>
              <span className="tabular-nums">৳ {Number(order.subtotal || 0).toFixed(2)}</span>
            </div>
            {Number(order.discount || 0) > 0 && (
              <div className="flex justify-between text-green-700">
                <span className="uppercase tracking-[0.1em]">Discount</span>
                <span className="tabular-nums">-৳ {Number(order.discount).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-600">
              <span className="uppercase tracking-[0.1em]">Shipping</span>
              <span className="tabular-nums">
                {Number(order.shippingCost || 0) === 0
                  ? 'FREE'
                  : `৳ ${Number(order.shippingCost).toFixed(2)}`}
              </span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span className="uppercase tracking-[0.1em]">VAT</span>
              <span className="tabular-nums">৳ {Number(order.vat || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-gray-900 pt-3 border-t border-[#e5e7eb]">
              <span className="uppercase tracking-[0.12em]">Total Payable</span>
              <span className="tabular-nums">৳ {Number(order.total || 0).toFixed(2)}</span>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-4 flex flex-col sm:flex-row gap-3">
            <Link
              href="/my-account/order-history"
              className="flex-1 bg-black text-white px-6 py-3 text-xs uppercase tracking-[0.16em] font-medium hover:bg-gray-800 transition-colors text-center inline-flex items-center justify-center gap-2"
            >
              View Order History
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/"
              className="flex-1 border border-black text-black px-6 py-3 text-xs uppercase tracking-[0.16em] font-medium hover:bg-neutral-50 transition-colors text-center"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] bg-white flex items-center justify-center">
          <p className="text-xs uppercase tracking-[0.16em] text-gray-500">Loading...</p>
        </div>
      }
    >
      <OrderConfirmationContent />
    </Suspense>
  );
}
