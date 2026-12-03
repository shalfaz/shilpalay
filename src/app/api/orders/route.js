import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import mongoose from 'mongoose';
import authOptions from '@/lib/auth';
import connectDB from '@/lib/db';
import Order from '@/models/Order';
import Product from '@/models/Product';
import Coupon from '@/models/Coupon';

const BD_MOBILE_REGEX = /^01[3-9]\d{8}$/;
const TRX_ID_REGEX = /^[A-Z0-9]{6,30}$/;

function normalizePaymentMethod(method) {
  const upper = String(method || '').trim().toUpperCase();
  if (upper === 'COD' || upper === 'BKASH') return upper;
  return null;
}

// POST /api/orders - Create a new customer order (COD or Manual bKash)
export async function POST(req) {
  try {
    await connectDB();

    const session = await getServerSession(authOptions);
    const data = await req.json();

    if (!Array.isArray(data.items) || data.items.length === 0) {
      return NextResponse.json(
        { message: 'Your cart is empty. Please add at least one item.' },
        { status: 400 }
      );
    }

    const addr = data.shippingAddress || {};
    if (
      !addr.firstName?.trim() ||
      !addr.lastName?.trim() ||
      !addr.mobile?.trim() ||
      !addr.streetAddress1?.trim() ||
      !addr.district?.trim() ||
      !addr.city?.trim() ||
      !addr.zipCode?.trim()
    ) {
      return NextResponse.json(
        { message: 'Please complete all required shipping address fields.' },
        { status: 400 }
      );
    }

    const paymentMethod = normalizePaymentMethod(data.paymentMethod);
    if (!paymentMethod) {
      return NextResponse.json(
        { message: 'Invalid payment method. Please select Cash on Delivery or bKash.' },
        { status: 400 }
      );
    }

    let paymentDetails = {
      bkashNumber: '',
      trxId: '',
      verifiedAt: null,
    };

    if (paymentMethod === 'BKASH') {
      const bkashNumber = String(data.paymentDetails?.bkashNumber || '')
        .replace(/[\s-]/g, '')
        .trim();
      const trxId = String(data.paymentDetails?.trxId || '')
        .trim()
        .toUpperCase();

      if (!BD_MOBILE_REGEX.test(bkashNumber)) {
        return NextResponse.json(
          { message: 'Please enter a valid 11-digit Bangladeshi bKash mobile number (e.g., 017XXXXXXXX).' },
          { status: 400 }
        );
      }

      if (!TRX_ID_REGEX.test(trxId)) {
        return NextResponse.json(
          { message: 'Please enter a valid bKash Transaction ID (TrxID) with at least 6 alphanumeric characters.' },
          { status: 400 }
        );
      }

      // Prevent duplicate TrxID submissions on non-cancelled / non-failed orders
      const duplicateOrder = await Order.findOne({
        'paymentDetails.trxId': trxId,
        status: { $ne: 'cancelled' },
        paymentStatus: { $nin: ['Failed', 'failed', 'Refunded', 'refunded'] },
      }).lean();

      if (duplicateOrder) {
        return NextResponse.json(
          { message: 'This bKash Transaction ID (TrxID) has already been used for another order.' },
          { status: 409 }
        );
      }

      paymentDetails = {
        bkashNumber,
        trxId,
        verifiedAt: null,
      };
    }

    // Validate stock availability and build normalized items
    const normalizedItems = [];
    for (const item of data.items) {
      const productId = item.product || item._id;
      if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
        return NextResponse.json(
          { message: `Invalid product reference for ${item.name || 'item'}` },
          { status: 400 }
        );
      }

      const product = await Product.findById(productId);
      if (!product) {
        return NextResponse.json(
          { message: `Product ${item.name || ''} not found` },
          { status: 404 }
        );
      }

      const currentStock = product.inventory?.totalStock || 0;
      const requestedQuantity = Math.max(1, Number(item.quantity) || 1);

      if (currentStock < requestedQuantity) {
        return NextResponse.json(
          {
            message: `Insufficient stock for ${product.name}. Available: ${currentStock}, Requested: ${requestedQuantity}`,
          },
          { status: 400 }
        );
      }

      normalizedItems.push({
        product: product._id,
        name: product.name,
        slug: product.slug || item.slug || '',
        price: {
          regularPrice: Number(item.price?.regularPrice ?? product.price?.regularPrice ?? 0),
          salePrice:
            item.price?.salePrice != null
              ? Number(item.price.salePrice)
              : product.price?.salePrice ?? null,
        },
        quantity: requestedQuantity,
        selectedVariation: item.selectedVariation || undefined,
        images: {
          thumbnail: item.images?.thumbnail || product.images?.thumbnail || '',
        },
      });
    }

    // Resolve customer ObjectId safely
    const sessionUserId = session?.user?.id;
    const customerId =
      sessionUserId && mongoose.Types.ObjectId.isValid(sessionUserId)
        ? sessionUserId
        : null;

    const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const shippingAddress = {
      firstName: addr.firstName.trim(),
      lastName: addr.lastName.trim(),
      mobile: addr.mobile.trim(),
      email: addr.email?.trim() || session?.user?.email || '',
      streetAddress1: addr.streetAddress1.trim(),
      streetAddress2: addr.streetAddress2?.trim() || '',
      country: addr.country || 'Bangladesh',
      district: addr.district.trim(),
      city: addr.city.trim(),
      zipCode: addr.zipCode.trim(),
    };

    const order = new Order({
      orderNumber,
      customer: customerId,
      items: normalizedItems,
      shippingAddress,
      billingAddress: data.billingAddress ? shippingAddress : null,
      subtotal: Math.max(0, Number(data.subtotal) || 0),
      shippingCost: Math.max(0, Number(data.shippingCost) || 0),
      vat: Math.max(0, Number(data.vat) || 0),
      discount: Math.max(0, Number(data.discount) || 0),
      couponCode: data.couponCode || null,
      total: Math.max(0, Number(data.total) || 0),
      shippingMethod: data.shippingMethod || 'standard',
      paymentMethod,
      paymentStatus: 'Pending',
      paymentDetails,
      status: 'pending',
      deliveryInstructions: data.deliveryInstructions?.trim() || '',
      trackingHistory: [
        {
          status: 'pending',
          message:
            paymentMethod === 'BKASH'
              ? `Order placed via bKash (TrxID: ${paymentDetails.trxId}). Awaiting payment verification.`
              : 'Order placed with Cash on Delivery.',
          timestamp: new Date(),
        },
      ],
    });

    await order.save();

    // Update coupon usage if coupon code is provided
    if (data.couponCode) {
      try {
        const coupon = await Coupon.findOne({ code: data.couponCode });
        if (coupon) {
          coupon.usedCount = (coupon.usedCount || 0) + 1;
          await coupon.save();
        }
      } catch (couponError) {
        console.error('Error updating coupon usage:', couponError);
      }
    }

    // Decrease stock for each item
    for (const item of normalizedItems) {
      const product = await Product.findById(item.product);
      if (product) {
        const currentStock = product.inventory?.totalStock || 0;
        const newStock = Math.max(0, currentStock - item.quantity);

        await Product.findByIdAndUpdate(item.product, {
          $set: {
            'inventory.totalStock': newStock,
            'inventory.availability': newStock === 0 ? 'out_of_stock' : 'in_stock',
          },
        });
      }
    }

    const populatedOrder = await Order.findById(order._id)
      .populate('customer', 'name email')
      .populate('items.product', 'name images slug')
      .lean();

    return NextResponse.json(
      { message: 'Order placed successfully', order: populatedOrder },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating order:', error);
    return NextResponse.json(
      { message: error.message || 'Failed to place order' },
      { status: 500 }
    );
  }
}
