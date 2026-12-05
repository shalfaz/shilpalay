"use client";

import { useState } from 'react';
import OptimizedImage from './ui/OptimizedImage';
import Link from 'next/link';
import { Plus, X } from 'lucide-react';
import { addToCart } from '@/lib/cart';
import Swal from 'sweetalert2';

const SimpleProductCard = ({
  product,
  priority = false,
  editorialOverlay = false,
  onInfoToggle,
}) => {
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const displayPrice = product.price?.salePrice || product.price?.regularPrice || 0;
  const formattedPrice = Number(displayPrice).toLocaleString('en-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const productHref = `/product/${product.slug || product._id}`;

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const stock = product.inventory?.totalStock || 0;
    const availability = product.inventory?.availability || 'in_stock';

    if (availability === 'out_of_stock' || stock === 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Product Not Available',
        text: 'This product is currently out of stock',
        confirmButtonText: 'OK',
      });
      return;
    }

    const result = addToCart(product, 1, null);

    if (result.success) {
      Swal.fire({
        icon: 'success',
        title: 'Added to Cart',
        text: `${product.name} added to cart`,
        timer: 1500,
        showConfirmButton: false,
        toast: true,
        position: 'top-end',
      });
    } else if (result.error === 'insufficient_stock') {
      Swal.fire({
        icon: 'warning',
        title: 'Insufficient Stock',
        text: result.message || 'Not enough stock available',
        confirmButtonText: 'OK',
      });
    } else {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: result.message || 'Failed to add product to cart',
        confirmButtonText: 'OK',
      });
    }
  };

  if (editorialOverlay) {
    return (
      <div className="group relative aspect-[3/4] overflow-hidden bg-gray-100">
        <Link href={productHref} className="block relative w-full h-full">
          {product.images?.thumbnail ? (
            <OptimizedImage
              src={product.images.thumbnail}
              alt={product.name}
              fill
              sizePreset="card"
              className="object-cover object-top group-hover:scale-[1.03] transition-transform duration-500 ease-out"
              quality={75}
              priority={priority}
            />
          ) : (
            <div className="w-full h-full bg-gray-200 flex items-center justify-center">
              <span className="text-gray-400 text-xs">No Image</span>
            </div>
          )}
        </Link>

        {!isInfoOpen ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsInfoOpen(true);
              onInfoToggle?.(product._id, true);
            }}
            className="absolute bottom-3 left-3 z-10 w-9 h-9 bg-white/90 hover:bg-white text-gray-900 rounded-full flex items-center justify-center shadow-sm transition-all cursor-pointer"
            aria-label={`Quick info for ${product.name}`}
            aria-expanded="false"
          >
            <Plus className="w-4 h-4 stroke-[2]" />
          </button>
        ) : (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-3 bottom-3 z-20 bg-white/95 backdrop-blur-[2px] border border-gray-100 shadow-md p-3.5 transition-all"
          >
            <Link href={productHref} className="block group/title">
              <h3 className="text-xs sm:text-sm font-bold text-gray-900 line-clamp-1 group-hover/title:underline underline-offset-4">
                {product.name}
              </h3>
              <p className="mt-1 text-xs sm:text-sm font-medium text-gray-700 tabular-nums">
                Tk {formattedPrice}
              </p>
            </Link>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsInfoOpen(false);
                onInfoToggle?.(product._id, false);
              }}
              className="mt-2.5 w-7 h-7 rounded-full border border-gray-200 bg-white hover:bg-gray-100 text-gray-800 flex items-center justify-center transition-colors cursor-pointer"
              aria-label={`Close info for ${product.name}`}
              aria-expanded="true"
            >
              <X className="w-3.5 h-3.5 stroke-[2]" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <Link href={productHref} className="group block relative">
      <div className="relative aspect-[3/4] overflow-hidden bg-gray-100">
        {product.images?.thumbnail ? (
          <OptimizedImage
            src={product.images.thumbnail}
            alt={product.name}
            fill
            sizePreset="card"
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            quality={70}
            priority={priority}
          />
        ) : (
          <div className="w-full h-full bg-gray-200 flex items-center justify-center">
            <span className="text-gray-400 text-xs">No Image</span>
          </div>
        )}

        <button
          className="absolute bottom-3 left-3 w-10 h-10 bg-black/75 hover:bg-black text-white rounded-full flex items-center justify-center transition-colors z-10 shadow-sm"
          aria-label="Add to cart"
          onClick={handleAddToCart}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
      <div className="pt-3">
        <h3 className="text-sm font-medium text-gray-900 line-clamp-1 group-hover:underline underline-offset-4">
          {product.name}
        </h3>
        <p className="mt-1 text-sm text-gray-600 tabular-nums">
          Tk {Number(displayPrice).toLocaleString('en-BD')}
        </p>
      </div>
    </Link>
  );
};

export default SimpleProductCard;
