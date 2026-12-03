import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import Order from '@/models/Order';

const VALID_STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'];
const PAYMENT_STATUS_MAP = {
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded',
};

// GET /api/admin/orders/[id] - Fetch single order for admin dashboard
export async function GET(req, { params }) {
  try {
    const { id } = await params;
    await connectDB();

    let order = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      order = await Order.findById(id)
        .populate('customer', 'name email')
        .populate('items.product', 'name images slug')
        .lean();
    }
    if (!order) {
      order = await Order.findOne({ orderNumber: id })
        .populate('customer', 'name email')
        .populate('items.product', 'name images slug')
        .lean();
    }

    if (!order) {
      return NextResponse.json({ message: 'Order not found' }, { status: 404 });
    }

    return NextResponse.json(order, { status: 200 });
  } catch (error) {
    console.error('Error fetching admin order:', error);
    return NextResponse.json({ message: 'Failed to fetch order' }, { status: 500 });
  }
}

// PATCH /api/admin/orders/[id] - Update order status or verify/update payment status
export async function PATCH(req, { params }) {
  try {
    const { id } = await params;
    const body = await req.json();

    await connectDB();

    const order = mongoose.Types.ObjectId.isValid(id)
      ? await Order.findById(id)
      : await Order.findOne({ orderNumber: id });

    if (!order) {
      return NextResponse.json({ message: 'Order not found' }, { status: 404 });
    }

    if (body.status !== undefined) {
      const nextStatus = String(body.status).trim().toLowerCase();
      if (!VALID_STATUSES.includes(nextStatus)) {
        return NextResponse.json({ message: 'Invalid order status' }, { status: 400 });
      }
      if (order.status !== nextStatus) {
        order.status = nextStatus;
        order.trackingHistory = order.trackingHistory || [];
        order.trackingHistory.push({
          status: nextStatus,
          message: `Order status updated to ${nextStatus} by admin.`,
          timestamp: new Date(),
        });
      }
    }

    if (body.paymentStatus !== undefined) {
      const normalizedKey = String(body.paymentStatus).trim().toLowerCase();
      const nextPaymentStatus = PAYMENT_STATUS_MAP[normalizedKey];
      if (!nextPaymentStatus) {
        return NextResponse.json({ message: 'Invalid payment status' }, { status: 400 });
      }
      order.paymentStatus = nextPaymentStatus;
      order.paymentDetails = order.paymentDetails || {};
      if (nextPaymentStatus === 'Paid') {
        order.paymentDetails.verifiedAt = new Date();
      } else {
        order.paymentDetails.verifiedAt = null;
      }
    }

    await order.save();

    const populatedOrder = await Order.findById(order._id)
      .populate('customer', 'name email')
      .populate('items.product', 'name images slug')
      .lean();

    return NextResponse.json(
      { message: 'Order updated successfully', order: populatedOrder },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error updating admin order:', error);
    return NextResponse.json(
      { message: error.message || 'Failed to update order' },
      { status: 500 }
    );
  }
}
