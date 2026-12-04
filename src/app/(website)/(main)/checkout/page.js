"use client";

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  Wallet,
  Smartphone,
  ChevronDown,
  Tag,
  X,
  Copy,
  Check,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import Swal from 'sweetalert2';
import { getCart, clearCart } from '@/lib/cart';

const BKASH_MERCHANT_NUMBER = process.env.NEXT_PUBLIC_BKASH_NUMBER || '01XXXXXXXXX';
const BKASH_PAYMENT_TYPE = process.env.NEXT_PUBLIC_BKASH_TYPE || 'Send Money';
const BKASH_ACCOUNT_LABEL =
  BKASH_PAYMENT_TYPE.toLowerCase() === 'payment' ? 'Merchant Number' : 'Personal Number';
const BD_MOBILE_REGEX = /^01[3-9]\d{8}$/;
const TRX_ID_REGEX = /^[A-Z0-9]{6,30}$/;

const BANGLADESH_DISTRICTS = [
  'Dhaka',
  'Bagerhat',
  'Bandarban',
  'Barguna',
  'Barishal',
  'Bhola',
  'Bogura',
  'Brahmanbaria',
  'Chandpur',
  'Chapainawabganj',
  'Chattogram',
  'Chuadanga',
  "Cox's Bazar",
  'Cumilla',
  'Dinajpur',
  'Faridpur',
  'Feni',
  'Gaibandha',
  'Gazipur',
  'Gopalganj',
  'Habiganj',
  'Jamalpur',
  'Jashore',
  'Jhalokathi',
  'Jhenaidah',
  'Joypurhat',
  'Khagrachari',
  'Khulna',
  'Kishoreganj',
  'Kurigram',
  'Kushtia',
  'Lakshmipur',
  'Lalmonirhat',
  'Madaripur',
  'Magura',
  'Manikganj',
  'Meherpur',
  'Moulvibazar',
  'Munshiganj',
  'Mymensingh',
  'Naogaon',
  'Narail',
  'Narayanganj',
  'Narsingdi',
  'Natore',
  'Netrokona',
  'Nilphamari',
  'Noakhali',
  'Pabna',
  'Panchagarh',
  'Patuakhali',
  'Pirojpur',
  'Rajbari',
  'Rajshahi',
  'Rangamati',
  'Rangpur',
  'Satkhira',
  'Shariatpur',
  'Sherpur',
  'Sirajganj',
  'Sunamganj',
  'Sylhet',
  'Tangail',
  'Thakurgaon',
];

export default function CheckoutPage() {
  const { data: session, status: sessionStatus } = useSession();
  const router = useRouter();
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);

  // Form states
  const [shippingAddress, setShippingAddress] = useState({
    firstName: '',
    lastName: '',
    mobile: '',
    streetAddress1: '',
    streetAddress2: '',
    country: 'Bangladesh',
    district: '',
    city: '',
    zipCode: '',
  });

  const [saveToAddressBook, setSaveToAddressBook] = useState(true);
  const [sameAsShipping, setSameAsShipping] = useState(true);
  const [shippingMethod, setShippingMethod] = useState('inside_dhaka');
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [bkashNumber, setBkashNumber] = useState('');
  const [bkashTrxId, setBkashTrxId] = useState('');
  const [bkashErrors, setBkashErrors] = useState({ bkashNumber: '', trxId: '' });
  const [copiedBkash, setCopiedBkash] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const bkashNumberInputRef = useRef(null);
  const bkashTrxIdInputRef = useRef(null);

  // Coupon states
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  useEffect(() => {
    if (sessionStatus === 'loading') return;
    if (sessionStatus === 'unauthenticated') {
      router.push('/login?redirect=/checkout');
      return;
    }

    let active = true;
    const initCheckout = async () => {
      await Promise.resolve();
      if (!active) return;

      if (session?.user?.name) {
        const parts = session.user.name.trim().split(/\s+/);
        setShippingAddress((prev) => ({
          ...prev,
          firstName: prev.firstName || parts[0] || '',
          lastName: prev.lastName || parts.slice(1).join(' ') || '',
        }));
      }

      try {
        const cart = getCart();
        const items = cart.items || [];
        setCartItems(items);

        if (items.length === 0) {
          Swal.fire('Cart Empty', 'Your cart is empty. Please add items to proceed.', 'warning').then(() => {
            router.push('/cart');
          });
        }
      } catch (error) {
        console.error('Error fetching cart:', error);
      } finally {
        if (active) setLoading(false);
      }
    };

    initCheckout();
    return () => {
      active = false;
    };
  }, [sessionStatus, session?.user?.name, router]);

  const calculateSubtotal = () => {
    return cartItems.reduce((sum, item) => {
      const price = item.price?.salePrice || item.price?.regularPrice || 0;
      return sum + price * (item.quantity || 1);
    }, 0);
  };

  const calculateDiscount = () => {
    if (!appliedCoupon) return 0;

    if (appliedCoupon.discountAmount !== undefined) {
      return appliedCoupon.discountAmount;
    }

    const subtotal = calculateSubtotal();
    if (appliedCoupon.discountType === 'percent') {
      let discount = (subtotal * appliedCoupon.discountValue) / 100;
      if (appliedCoupon.maxDiscountAmount && discount > appliedCoupon.maxDiscountAmount) {
        discount = appliedCoupon.maxDiscountAmount;
      }
      return discount;
    }
    return Math.min(appliedCoupon.discountValue, subtotal);
  };

  const getShippingCost = () => {
    return shippingMethod === 'outside_dhaka' ? 120 : 80;
  };

  const calculateVAT = () => {
    const subtotal = calculateSubtotal();
    const discount = calculateDiscount();
    const vatRate = 10; // 10% VAT
    return ((subtotal - discount) * vatRate) / 100;
  };

  const calculateTotal = () => {
    const subtotal = calculateSubtotal();
    const discount = calculateDiscount();
    const shipping = getShippingCost();
    const vat = calculateVAT();
    return subtotal - discount + shipping + vat;
  };

  const handleCopyBkashNumber = async () => {
    try {
      await navigator.clipboard.writeText(BKASH_MERCHANT_NUMBER);
      setCopiedBkash(true);
      window.setTimeout(() => setCopiedBkash(false), 2000);
    } catch {
      Swal.fire({
        icon: 'info',
        title: 'bKash Number',
        text: BKASH_MERCHANT_NUMBER,
        confirmButtonColor: '#000',
      });
    }
  };

  const validateBkashFields = () => {
    const cleanedNumber = bkashNumber.replace(/[\s-]/g, '').trim();
    const cleanedTrxId = bkashTrxId.trim().toUpperCase();
    const nextErrors = { bkashNumber: '', trxId: '' };

    if (!cleanedNumber) {
      nextErrors.bkashNumber = 'Sender bKash number is required.';
    } else if (!BD_MOBILE_REGEX.test(cleanedNumber)) {
      nextErrors.bkashNumber = 'Enter a valid 11-digit BD mobile number (e.g., 017XXXXXXXX).';
    }

    if (!cleanedTrxId) {
      nextErrors.trxId = 'Transaction ID (TrxID) is required.';
    } else if (!TRX_ID_REGEX.test(cleanedTrxId)) {
      nextErrors.trxId = 'Enter a valid TrxID (at least 6 letters/numbers, e.g., 8N7A6D5C4B).';
    }

    setBkashErrors(nextErrors);

    if (nextErrors.bkashNumber) {
      bkashNumberInputRef.current?.focus();
      bkashNumberInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (nextErrors.trxId) {
      bkashTrxIdInputRef.current?.focus();
      bkashTrxIdInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    return !nextErrors.bkashNumber && !nextErrors.trxId;
  };

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) {
      Swal.fire('Error', 'Please enter a coupon code', 'error');
      return;
    }

    setApplyingCoupon(true);
    try {
      const subtotal = calculateSubtotal();
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: couponCode.trim(),
          subtotal,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Failed to validate coupon');
      }

      if (data.valid && data.coupon) {
        setAppliedCoupon(data.coupon);
        setCouponCode('');
        Swal.fire({
          icon: 'success',
          title: 'Coupon Applied!',
          text: `${data.coupon.name || 'Coupon'} has been applied successfully`,
          timer: 2000,
          showConfirmButton: false,
        });
      } else {
        throw new Error('Invalid coupon code');
      }
    } catch (error) {
      Swal.fire({
        icon: 'error',
        title: 'Coupon Error',
        text: error.message || 'Failed to apply coupon. Please check the code and try again.',
      });
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
  };

  const handlePlaceOrder = async () => {
    if (placingOrder) return;

    if (!shippingAddress.firstName.trim() || !shippingAddress.lastName.trim() || !shippingAddress.mobile.trim()) {
      Swal.fire('Required Fields', 'Please fill in your name and mobile number.', 'warning');
      return;
    }

    if (
      !shippingAddress.streetAddress1.trim() ||
      !shippingAddress.district.trim() ||
      !shippingAddress.city.trim() ||
      !shippingAddress.zipCode.trim()
    ) {
      Swal.fire('Required Fields', 'Please complete your shipping address including zip/postal code.', 'warning');
      return;
    }

    if (!paymentMethod) {
      Swal.fire('Payment Method', 'Please select a payment method.', 'warning');
      return;
    }

    if (paymentMethod === 'BKASH' && !validateBkashFields()) {
      return;
    }

    setPlacingOrder(true);

    try {
      const subtotal = calculateSubtotal();
      const discount = calculateDiscount();
      const shipping = getShippingCost();
      const vat = calculateVAT();
      const total = calculateTotal();

      const payload = {
        items: cartItems.map((item) => ({
          product: item._id,
          _id: item._id,
          name: item.name,
          slug: item.slug,
          price: item.price,
          quantity: item.quantity || 1,
          selectedVariation: item.selectedVariation,
          images: item.images,
        })),
        shippingAddress: {
          ...shippingAddress,
          email: session?.user?.email || '',
        },
        billingAddress: sameAsShipping
          ? {
              ...shippingAddress,
              email: session?.user?.email || '',
            }
          : null,
        subtotal,
        shippingCost: shipping,
        vat,
        discount,
        total,
        couponCode: appliedCoupon?.code || null,
        shippingMethod,
        paymentMethod,
        paymentDetails:
          paymentMethod === 'BKASH'
            ? {
                bkashNumber: bkashNumber.replace(/[\s-]/g, '').trim(),
                trxId: bkashTrxId.trim().toUpperCase(),
              }
            : undefined,
        deliveryInstructions,
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.message || 'Failed to place order');
      }

      const createdOrder = result.order;

      // Save lightweight confirmation snapshot for instant success view render
      try {
        sessionStorage.setItem('lastPlacedOrder', JSON.stringify(createdOrder));
      } catch {
        // Ignore storage quota errors
      }

      // Clear cart and notify listeners
      clearCart();
      window.dispatchEvent(new CustomEvent('orderUpdated'));

      const targetId = createdOrder?._id || createdOrder?.orderNumber || '';
      router.push(`/checkout/success?orderId=${encodeURIComponent(targetId)}`);
    } catch (error) {
      Swal.fire({
        icon: 'error',
        title: 'Unable to Place Order',
        text: error.message || 'Failed to place order. Please try again.',
        confirmButtonColor: '#000',
      });
    } finally {
      setPlacingOrder(false);
    }
  };

  if (loading || sessionStatus === 'loading') {
    return (
      <div className="min-h-screen bg-white py-12">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center text-gray-400 py-20 text-xs uppercase tracking-[0.15em]">
            Loading checkout...
          </div>
        </div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return null;
  }

  const subtotal = calculateSubtotal();
  const discount = calculateDiscount();
  const shipping = getShippingCost();
  const vat = calculateVAT();
  const total = calculateTotal();

  return (
    <div className="min-h-screen bg-white">
      {/* Breadcrumb */}
      <div className="bg-white border-b border-gray-200 py-4">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="text-xs text-gray-500 tracking-wide">
            <Link href="/" className="hover:text-black transition-colors">
              Home
            </Link>
            <span className="mx-2">/</span>
            <Link href="/cart" className="hover:text-black transition-colors">
              Shopping Bag
            </Link>
            <span className="mx-2">/</span>
            <span className="text-black font-medium">Checkout</span>
          </nav>
        </div>
      </div>

      {/* Main Content */}
      <div className="py-8 md:py-12">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-2xl md:text-3xl font-bold uppercase tracking-[0.12em] text-gray-900 mb-2">
              Checkout
            </h1>
            <p className="text-sm text-gray-600">
              Complete your shipping details and choose your preferred payment method.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
            {/* Left Column - Forms */}
            <div className="lg:col-span-2 space-y-6">
              {/* 1. SHIPPING ADDRESS */}
              <div className="border border-[#e5e7eb] bg-white">
                <div className="bg-gray-900 text-white px-6 py-3.5">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.15em]">
                    1. Shipping Address
                  </h2>
                </div>
                <div className="p-6 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.1em] text-gray-700 mb-1.5">
                        First Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={shippingAddress.firstName}
                        onChange={(e) =>
                          setShippingAddress({ ...shippingAddress, firstName: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 border border-[#e5e7eb] text-sm outline-none focus:border-black transition-colors"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.1em] text-gray-700 mb-1.5">
                        Last Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={shippingAddress.lastName}
                        onChange={(e) =>
                          setShippingAddress({ ...shippingAddress, lastName: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 border border-[#e5e7eb] text-sm outline-none focus:border-black transition-colors"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.1em] text-gray-700 mb-1.5">
                      Mobile Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={shippingAddress.mobile}
                      onChange={(e) =>
                        setShippingAddress({ ...shippingAddress, mobile: e.target.value })
                      }
                      placeholder="01XXXXXXXXX"
                      className="w-full px-3.5 py-2.5 border border-[#e5e7eb] text-sm outline-none focus:border-black transition-colors"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.1em] text-gray-700 mb-1.5">
                      Street Address <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={shippingAddress.streetAddress1}
                      onChange={(e) =>
                        setShippingAddress({ ...shippingAddress, streetAddress1: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 border border-[#e5e7eb] text-sm outline-none focus:border-black transition-colors mb-2.5"
                      placeholder="House, Road, Block / Area"
                      required
                    />
                    <input
                      type="text"
                      value={shippingAddress.streetAddress2}
                      onChange={(e) =>
                        setShippingAddress({ ...shippingAddress, streetAddress2: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 border border-[#e5e7eb] text-sm outline-none focus:border-black transition-colors"
                      placeholder="Apartment, Suite, Floor (Optional)"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.1em] text-gray-700 mb-1.5">
                        Country <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={shippingAddress.country}
                        onChange={(e) =>
                          setShippingAddress({ ...shippingAddress, country: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 border border-[#e5e7eb] text-sm outline-none focus:border-black transition-colors bg-white"
                      >
                        <option value="Bangladesh">Bangladesh</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.1em] text-gray-700 mb-1.5">
                        District / Division <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={shippingAddress.district}
                          onChange={(e) => {
                            const selectedDistrict = e.target.value;
                            setShippingAddress({ ...shippingAddress, district: selectedDistrict });
                            if (selectedDistrict) {
                              setShippingMethod(
                                selectedDistrict === 'Dhaka' ? 'inside_dhaka' : 'outside_dhaka'
                              );
                            }
                          }}
                          className="w-full px-3.5 py-2.5 pr-8 border border-[#e5e7eb] text-sm outline-none focus:border-black transition-colors bg-white appearance-none"
                          required
                        >
                          <option value="">Select district</option>
                          {BANGLADESH_DISTRICTS.map((district) => (
                            <option key={district} value={district}>
                              {district}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.1em] text-gray-700 mb-1.5">
                        City / Area <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={shippingAddress.city}
                        onChange={(e) =>
                          setShippingAddress({ ...shippingAddress, city: e.target.value })
                        }
                        placeholder="e.g., Gulshan, Dhanmondi, Uttara"
                        className="w-full px-3.5 py-2.5 border border-[#e5e7eb] text-sm outline-none focus:border-black transition-colors"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.1em] text-gray-700 mb-1.5">
                        Zip / Postal Code <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={shippingAddress.zipCode}
                        onChange={(e) =>
                          setShippingAddress({ ...shippingAddress, zipCode: e.target.value })
                        }
                        placeholder="e.g., 1212"
                        className="w-full px-3.5 py-2.5 border border-[#e5e7eb] text-sm outline-none focus:border-black transition-colors"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2 pt-2">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveToAddressBook}
                        onChange={(e) => setSaveToAddressBook(e.target.checked)}
                        className="w-4 h-4 accent-black border-gray-300"
                      />
                      <span className="text-xs text-gray-700">Save in address book</span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sameAsShipping}
                        onChange={(e) => setSameAsShipping(e.target.checked)}
                        className="w-4 h-4 accent-black border-gray-300"
                      />
                      <span className="text-xs text-gray-700">
                        My billing and shipping address are the same
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              {/* 2. SHIPPING METHOD */}
              <div className="border border-[#e5e7eb] bg-white">
                <div className="bg-gray-900 text-white px-6 py-3.5">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.15em]">
                    2. Shipping Method
                  </h2>
                </div>
                <div className="p-6 space-y-3">
                  {/* Option 1: Inside Dhaka */}
                  <label
                    className={`flex items-center justify-between gap-4 p-4 border cursor-pointer transition-colors duration-200 ${
                      shippingMethod === 'inside_dhaka'
                        ? 'border-black bg-neutral-50/70'
                        : 'border-[#e5e7eb] bg-white hover:border-gray-400'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex items-center justify-center w-4 h-4 rounded-full border border-black shrink-0">
                        {shippingMethod === 'inside_dhaka' && (
                          <span className="w-2 h-2 rounded-full bg-black" />
                        )}
                      </span>
                      <input
                        type="radio"
                        name="shipping"
                        value="inside_dhaka"
                        checked={shippingMethod === 'inside_dhaka'}
                        onChange={() => setShippingMethod('inside_dhaka')}
                        className="sr-only"
                      />
                      <div>
                        <span className="text-xs sm:text-sm font-semibold uppercase tracking-[0.08em] text-gray-900 block">
                          Inside Dhaka
                        </span>
                        <span className="text-xs text-gray-500">
                          Estimated delivery: 2–3 business days
                        </span>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-gray-900 whitespace-nowrap tabular-nums">
                      ৳ 80.00
                    </span>
                  </label>

                  {/* Option 2: Outside Dhaka */}
                  <label
                    className={`flex items-center justify-between gap-4 p-4 border cursor-pointer transition-colors duration-200 ${
                      shippingMethod === 'outside_dhaka'
                        ? 'border-black bg-neutral-50/70'
                        : 'border-[#e5e7eb] bg-white hover:border-gray-400'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex items-center justify-center w-4 h-4 rounded-full border border-black shrink-0">
                        {shippingMethod === 'outside_dhaka' && (
                          <span className="w-2 h-2 rounded-full bg-black" />
                        )}
                      </span>
                      <input
                        type="radio"
                        name="shipping"
                        value="outside_dhaka"
                        checked={shippingMethod === 'outside_dhaka'}
                        onChange={() => setShippingMethod('outside_dhaka')}
                        className="sr-only"
                      />
                      <div>
                        <span className="text-xs sm:text-sm font-semibold uppercase tracking-[0.08em] text-gray-900 block">
                          Outside Dhaka
                        </span>
                        <span className="text-xs text-gray-500">
                          Estimated delivery: 4–5 business days
                        </span>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-gray-900 whitespace-nowrap tabular-nums">
                      ৳ 120.00
                    </span>
                  </label>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowInstructions((prev) => !prev)}
                      className="text-xs text-gray-600 hover:text-black underline underline-offset-4 inline-block cursor-pointer"
                    >
                      {showInstructions ? 'Hide delivery instructions' : 'Add delivery instructions (optional)'}
                    </button>
                    {showInstructions && (
                      <textarea
                        rows={2}
                        value={deliveryInstructions}
                        onChange={(e) => setDeliveryInstructions(e.target.value)}
                        placeholder="Any special notes for the delivery rider..."
                        className="mt-3 w-full px-3.5 py-2.5 border border-[#e5e7eb] text-sm outline-none focus:border-black transition-colors"
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* 3. PAYMENT METHOD */}
              <div className="border border-[#e5e7eb] bg-white">
                <div className="bg-gray-900 text-white px-6 py-3.5">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.15em]">
                    3. Payment Method
                  </h2>
                </div>
                <div className="p-6 space-y-4">
                  {/* Option 1: Cash on Delivery (COD) */}
                  <div
                    className={`border transition-colors duration-200 ${
                      paymentMethod === 'COD'
                        ? 'border-black bg-gray-50/60'
                        : 'border-gray-200 bg-white hover:border-gray-400'
                    }`}
                  >
                    <label className="flex items-center justify-between gap-4 p-4 sm:p-5 cursor-pointer">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <span className="mt-0.5 flex items-center justify-center w-4 h-4 rounded-full border border-black shrink-0">
                          {paymentMethod === 'COD' && (
                            <span className="w-2 h-2 rounded-full bg-black" />
                          )}
                        </span>
                        <input
                          type="radio"
                          name="paymentMethod"
                          value="COD"
                          checked={paymentMethod === 'COD'}
                          onChange={() => {
                            setPaymentMethod('COD');
                            setBkashErrors({ bkashNumber: '', trxId: '' });
                          }}
                          className="sr-only"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Wallet className="w-4 h-4 text-gray-800 stroke-[1.75] shrink-0" />
                            <span className="text-xs sm:text-sm font-semibold uppercase tracking-[0.1em] text-gray-900">
                              Cash on Delivery (COD)
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-gray-600 leading-relaxed">
                            Pay with cash upon delivery at your doorstep.
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center rounded px-2 py-0.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/logo/cod_logo.jpg"
                          alt="Cash on Delivery"
                          className="h-8 w-auto object-contain mix-blend-multiply"
                        />
                      </div>
                    </label>
                  </div>

                  {/* Option 2: bKash Manual Payment */}
                  <div
                    className={`border transition-colors duration-200 ${
                      paymentMethod === 'BKASH'
                        ? 'border-black bg-gray-50/60'
                        : 'border-gray-200 bg-white hover:border-gray-400'
                    }`}
                  >
                    <label className="flex items-center justify-between gap-4 p-4 sm:p-5 cursor-pointer">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <span className="mt-0.5 flex items-center justify-center w-4 h-4 rounded-full border border-black shrink-0">
                          {paymentMethod === 'BKASH' && (
                            <span className="w-2 h-2 rounded-full bg-black" />
                          )}
                        </span>
                        <input
                          type="radio"
                          name="paymentMethod"
                          value="BKASH"
                          checked={paymentMethod === 'BKASH'}
                          onChange={() => setPaymentMethod('BKASH')}
                          className="sr-only"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Smartphone className="w-4 h-4 text-[#E2136E] stroke-[1.75] shrink-0" />
                            <span className="text-xs sm:text-sm font-semibold uppercase tracking-[0.1em] text-gray-900">
                              bKash Payment
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-gray-600 leading-relaxed">
                            Pay securely via bKash {BKASH_PAYMENT_TYPE} and enter your Transaction ID below.
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center rounded bg-white px-2 py-0.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/logo/bkash_logo.png"
                          alt="bKash"
                          className="h-8 w-auto object-contain"
                        />
                      </div>
                    </label>

                    {/* Expanded bKash Instruction & Verification Box */}
                    {paymentMethod === 'BKASH' && (
                      <div className="border-t border-[#e5e7eb] bg-white px-4 sm:px-6 py-5 space-y-5">
                        {/* Merchant / Personal Number Box */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border border-[#e5e7eb] bg-neutral-50">
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.16em] text-gray-500 font-medium">
                              Shilpalay bKash {BKASH_ACCOUNT_LABEL} ({BKASH_PAYMENT_TYPE})
                            </p>
                            <p className="mt-1 text-base sm:text-lg font-mono font-semibold tracking-wider text-gray-900">
                              {BKASH_MERCHANT_NUMBER}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyBkashNumber}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-black text-black hover:bg-black hover:text-white text-[11px] uppercase tracking-[0.15em] font-medium transition-colors cursor-pointer self-start sm:self-center"
                          >
                            {copiedBkash ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Copied!
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy Number
                              </>
                            )}
                          </button>
                        </div>

                        {/* 3-Step Instructions */}
                        <div className="space-y-2">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-900">
                            How to Complete bKash Payment
                          </p>
                          <ol className="space-y-1.5 text-xs text-gray-700 list-decimal list-inside leading-relaxed">
                            <li>
                              Open your <span className="font-semibold text-gray-900">bKash App</span> and select{' '}
                              <span className="font-semibold text-gray-900">{BKASH_PAYMENT_TYPE}</span>.
                            </li>
                            <li>
                              Send the exact Total Payable amount of{' '}
                              <span className="font-semibold text-gray-900">
                                ৳ {total.toFixed(2)}
                              </span>{' '}
                              to <span className="font-mono font-semibold text-gray-900">{BKASH_MERCHANT_NUMBER}</span>.
                            </li>
                            <li>
                              Enter your <span className="font-semibold text-gray-900">Sender bKash Number</span> and{' '}
                              <span className="font-semibold text-gray-900">Transaction ID (TrxID)</span> below to confirm.
                            </li>
                          </ol>
                        </div>

                        {/* Verification Inputs */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                          <div>
                            <label className="block text-[11px] font-medium uppercase tracking-[0.1em] text-gray-700 mb-1.5">
                              Sender bKash Number <span className="text-red-500">*</span>
                            </label>
                            <input
                              ref={bkashNumberInputRef}
                              type="tel"
                              inputMode="numeric"
                              maxLength={11}
                              value={bkashNumber}
                              onChange={(e) => {
                                const cleaned = e.target.value.replace(/[^\d]/g, '').slice(0, 11);
                                setBkashNumber(cleaned);
                                if (bkashErrors.bkashNumber) {
                                  setBkashErrors((prev) => ({ ...prev, bkashNumber: '' }));
                                }
                              }}
                              placeholder="017XXXXXXXX"
                              aria-invalid={Boolean(bkashErrors.bkashNumber)}
                              className={`w-full px-3.5 py-2.5 border text-sm font-mono outline-none transition-colors ${
                                bkashErrors.bkashNumber
                                  ? 'border-red-500 ring-1 ring-red-500/25 bg-red-50/30 focus:border-red-600'
                                  : 'border-[#e5e7eb] focus:border-black'
                              }`}
                              required
                            />
                            {bkashErrors.bkashNumber ? (
                              <p className="mt-1.5 text-[11px] font-medium text-red-600" role="alert">
                                {bkashErrors.bkashNumber}
                              </p>
                            ) : (
                              <p className="mt-1 text-[10px] text-gray-500">
                                11-digit BD mobile number used to send payment
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium uppercase tracking-[0.1em] text-gray-700 mb-1.5">
                              Transaction ID (TrxID) <span className="text-red-500">*</span>
                            </label>
                            <input
                              ref={bkashTrxIdInputRef}
                              type="text"
                              value={bkashTrxId}
                              onChange={(e) => {
                                setBkashTrxId(e.target.value.toUpperCase().replace(/\s+/g, ''));
                                if (bkashErrors.trxId) {
                                  setBkashErrors((prev) => ({ ...prev, trxId: '' }));
                                }
                              }}
                              placeholder="e.g., 8N7A6D5C4B"
                              aria-invalid={Boolean(bkashErrors.trxId)}
                              className={`w-full px-3.5 py-2.5 border text-sm font-mono uppercase outline-none transition-colors ${
                                bkashErrors.trxId
                                  ? 'border-red-500 ring-1 ring-red-500/25 bg-red-50/30 focus:border-red-600'
                                  : 'border-[#e5e7eb] focus:border-black'
                              }`}
                              required
                            />
                            {bkashErrors.trxId ? (
                              <p className="mt-1.5 text-[11px] font-medium text-red-600" role="alert">
                                {bkashErrors.trxId}
                              </p>
                            ) : (
                              <p className="mt-1 text-[10px] text-gray-500">
                                Found in your bKash SMS / receipt (min 6 characters)
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-gray-500 pt-1">
                          <ShieldCheck className="w-4 h-4 text-gray-700 shrink-0" />
                          <span>
                            Your order will be confirmed immediately and our team will verify your TrxID shortly.
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column - Order Summary */}
            <div className="lg:col-span-1">
              <div className="sticky top-8">
                <div className="border border-[#e5e7eb] bg-white">
                  <div className="bg-gray-900 text-white px-6 py-3.5">
                    <h2 className="text-xs font-semibold uppercase tracking-[0.15em]">
                      4. Order Summary
                    </h2>
                  </div>
                  <div className="p-6 bg-white">
                    {/* Products */}
                    <div className="space-y-4 mb-6">
                      {cartItems.map((item) => {
                        const displayPrice = item.price?.salePrice || item.price?.regularPrice || 0;
                        const itemTotal = displayPrice * (item.quantity || 1);

                        return (
                          <div
                            key={`${item._id}-${JSON.stringify(item.selectedVariation || {})}`}
                            className="flex gap-3 pb-4 border-b border-gray-200 last:border-b-0"
                          >
                            <Link
                              href={`/product/${item.slug || item._id}`}
                              className="shrink-0 w-20 h-24 relative bg-gray-100 overflow-hidden border border-gray-100"
                            >
                              {item.images?.thumbnail ? (
                                <Image
                                  src={item.images.thumbnail}
                                  alt={item.name}
                                  fill
                                  className="object-cover"
                                />
                              ) : (
                                <div className="w-full h-full bg-gray-200 flex items-center justify-center">
                                  <span className="text-gray-400 text-xs">No Image</span>
                                </div>
                              )}
                            </Link>
                            <div className="flex-1 min-w-0">
                              <Link href={`/product/${item.slug || item._id}`} className="block">
                                <h3 className="text-xs font-medium text-gray-900 mb-1 line-clamp-2 hover:underline underline-offset-4">
                                  {item.name}
                                </h3>
                              </Link>
                              {item.selectedVariation && (
                                <p className="text-xs text-gray-500 mb-1">
                                  Size: {item.selectedVariation.name || item.selectedVariation.size || 'N/A'}
                                </p>
                              )}
                              <p className="text-xs text-gray-500 mb-1">Qty: {item.quantity || 1}</p>
                              <p className="text-xs font-semibold text-gray-900 tabular-nums">
                                ৳ {itemTotal.toFixed(2)}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Coupon Section */}
                    <div className="mb-6 border-b border-gray-200 pb-4">
                      {!appliedCoupon ? (
                        <div className="space-y-2">
                          <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-gray-700">
                            Promo / Coupon Code
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={couponCode}
                              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleApplyCoupon();
                                }
                              }}
                              placeholder="Enter code"
                              className="flex-1 px-3 py-2 border border-[#e5e7eb] text-xs uppercase tracking-wider outline-none focus:border-black transition-colors"
                            />
                            <button
                              type="button"
                              onClick={handleApplyCoupon}
                              disabled={applyingCoupon || !couponCode.trim()}
                              className="px-4 py-2 bg-black text-white text-[11px] uppercase tracking-[0.15em] font-medium hover:bg-gray-800 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed cursor-pointer"
                            >
                              {applyingCoupon ? '...' : 'Apply'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3 bg-green-50 border border-green-200">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Tag className="w-4 h-4 text-green-700" />
                              <div>
                                <p className="text-xs font-semibold text-green-900">
                                  {appliedCoupon.code} — {appliedCoupon.name || 'Applied'}
                                </p>
                                <p className="text-xs text-green-700">
                                  Discount: ৳ {discount.toFixed(2)}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={handleRemoveCoupon}
                              className="p-1 text-green-700 hover:text-green-900 transition-colors cursor-pointer"
                              title="Remove coupon"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Price Breakdown */}
                    <div className="space-y-2.5 mb-6 border-t border-gray-200 pt-4">
                      <div className="flex justify-between text-xs">
                        <span className="uppercase tracking-[0.1em] text-gray-600">Subtotal</span>
                        <span className="font-medium text-gray-900 tabular-nums">
                          ৳ {subtotal.toFixed(2)}
                        </span>
                      </div>
                      {discount > 0 && (
                        <div className="flex justify-between text-xs text-green-700">
                          <span className="uppercase tracking-[0.1em]">
                            Discount ({appliedCoupon?.code})
                          </span>
                          <span className="font-medium tabular-nums">-৳ {discount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-xs">
                        <span className="uppercase tracking-[0.1em] text-gray-600">Shipping</span>
                        <span className="font-medium text-gray-900 tabular-nums">
                          ৳ {shipping.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="uppercase tracking-[0.1em] text-gray-600">VAT (10%)</span>
                        <span className="font-medium text-gray-900 tabular-nums">
                          ৳ {vat.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm pt-3 border-t border-gray-200 mt-3">
                        <span className="font-bold uppercase tracking-[0.12em] text-gray-900">
                          Total Payable
                        </span>
                        <span className="font-bold text-gray-900 tabular-nums">
                          ৳ {total.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Agreement */}
                    <div className="mb-5 text-[11px] text-gray-600 leading-relaxed">
                      By clicking &quot;Place Order&quot;, you agree to Shilpalay&apos;s{' '}
                      <Link href="/terms" className="text-black underline underline-offset-2">
                        Terms &amp; Conditions
                      </Link>{' '}
                      and{' '}
                      <Link href="/returns" className="text-black underline underline-offset-2">
                        Return &amp; Exchange Policy
                      </Link>
                      .
                    </div>

                    {/* Place Order Button */}
                    <button
                      type="button"
                      onClick={handlePlaceOrder}
                      disabled={placingOrder}
                      className="w-full bg-black text-white px-6 py-3.5 text-xs uppercase tracking-[0.18em] font-medium hover:bg-gray-800 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {placingOrder ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Placing Order...
                        </>
                      ) : (
                        'Place Order'
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
