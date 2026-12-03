import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import mongoose from 'mongoose';
import authOptions from '@/lib/auth';
import connectDB from '@/lib/db';
import Order from '@/models/Order';

// GET /api/orders/[id] - Fetch single order for order confirmation / customer view
export async function GET(req, { params }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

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

    const isAdmin =
      session.user.role === 'admin' ||
      session.user.role === 'super_admin' ||
      session.user.role === 'order_staff';
    const orderCustomerId = order.customer?._id?.toString() || order.customer?.toString();

    if (!isAdmin && orderCustomerId && orderCustomerId !== session.user.id) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json(order, { status: 200 });
  } catch (error) {
    console.error('Error fetching order:', error);
    return NextResponse.json({ message: 'Failed to fetch order' }, { status: 500 });
  }
}
