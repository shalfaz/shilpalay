"use client";

import { useState, useMemo } from 'react';
import Link from 'next/link';
import ProductCard from '@/app/components/ProductCard';
import { ChevronDown, X, Filter } from 'lucide-react';

export default function CategoryListingClient({
  initialProducts = [],
  category = null,
  subCategory = null,
  childCategory = null,
  fallbackCategorySlug = '',
}) {
  const [showFilters, setShowFilters] = useState(false);
  const [selectedFabric, setSelectedFabric] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [priceRange, setPriceRange] = useState({ min: 0, max: null });
  const [sortBy, setSortBy] = useState('newest');

  const filteredProducts = useMemo(() => {
    let filtered = [...initialProducts];

    if (selectedFabric) {
      filtered = filtered.filter((p) =>
        p.description?.fabric?.toLowerCase().includes(selectedFabric.toLowerCase())
      );
    }

    if (selectedColor) {
      filtered = filtered.filter((p) =>
        p.variations?.some((v) =>
          v.color?.toLowerCase().includes(selectedColor.toLowerCase())
        )
      );
    }

    filtered = filtered.filter((p) => {
      const price = p.price?.salePrice || p.price?.regularPrice || 0;
      const meetsMin = price >= (priceRange.min || 0);
      const meetsMax = priceRange.max == null ? true : price <= priceRange.max;
      return meetsMin && meetsMax;
    });

    filtered.sort((a, b) => {
      const priceA = a.price?.salePrice || a.price?.regularPrice || 0;
      const priceB = b.price?.salePrice || b.price?.regularPrice || 0;

      switch (sortBy) {
        case 'newest':
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        case 'oldest':
          return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
        case 'price-low':
          return priceA - priceB;
        case 'price-high':
          return priceB - priceA;
        case 'name-asc':
          return (a.name || '').localeCompare(b.name || '');
        case 'name-desc':
          return (b.name || '').localeCompare(a.name || '');
        default:
          return 0;
      }
    });

    return filtered;
  }, [initialProducts, selectedFabric, selectedColor, priceRange, sortBy]);

  const activeFilters = useMemo(() => {
    const list = [];
    if (selectedFabric) list.push({ type: 'Fabric', value: selectedFabric });
    if (selectedColor) list.push({ type: 'Colour', value: selectedColor });
    return list;
  }, [selectedFabric, selectedColor]);

  const uniqueFabrics = useMemo(
    () =>
      [...new Set(initialProducts.map((p) => p.description?.fabric).filter(Boolean))].sort(),
    [initialProducts]
  );

  const uniqueColors = useMemo(
    () =>
      [
        ...new Set(
          initialProducts
            .flatMap((p) => p.variations?.map((v) => v.color) || [])
            .filter(Boolean)
        ),
      ].sort(),
    [initialProducts]
  );

  return (
    <div className="min-h-screen bg-white">
      {/* Breadcrumb */}
      <div className="bg-white border-b border-gray-200 py-4">
        <div className="max-w-[1920px] mx-auto px-4 lg:px-8">
          <nav className="text-sm text-gray-600">
            <Link href="/" prefetch={true} className="hover:text-gray-900 transition-colors">
              Home
            </Link>
            {category && (
              <>
                <span className="mx-2">/</span>
                <Link
                  href={`/${category.slug}`}
                  prefetch={true}
                  className="hover:text-gray-900 transition-colors"
                >
                  {category.name}
                </Link>
              </>
            )}
            {subCategory && (
              <>
                <span className="mx-2">/</span>
                <Link
                  href={`/category/${category?.slug || fallbackCategorySlug}/${subCategory.slug}`}
                  prefetch={true}
                  className="hover:text-gray-900 transition-colors"
                >
                  {subCategory.name}
                </Link>
              </>
            )}
            {childCategory && (
              <>
                <span className="mx-2">/</span>
                <span className="text-gray-900">{childCategory.name}</span>
              </>
            )}
          </nav>
        </div>
      </div>

      {/* Filters Section */}
      <div className="bg-white border-b border-gray-200 py-3.5 md:py-4">
        <div className="max-w-[1920px] mx-auto px-4 lg:px-8">
          {/* Mobile Result Count */}
          <div className="md:hidden mb-2.5">
            <span className="text-xs font-medium text-gray-600 uppercase tracking-wider whitespace-nowrap">
              {filteredProducts.length} RESULTS
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 md:gap-4 min-w-0">
              <span className="hidden md:inline text-sm font-medium text-gray-900 whitespace-nowrap">
                Filters:
              </span>
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-1.5 md:gap-2 px-3 py-1.5 border border-gray-300 rounded text-xs font-medium text-gray-900 bg-white opacity-100 appearance-none hover:bg-gray-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Filter className="w-3.5 h-3.5 md:w-4 md:h-4 text-gray-900" />
                Filters
              </button>

              <div className="hidden md:flex items-center gap-2 flex-wrap">
                {activeFilters.map((filter, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (filter.type === 'Fabric') setSelectedFabric('');
                      if (filter.type === 'Colour') setSelectedColor('');
                    }}
                    className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 text-gray-900 rounded-full text-xs hover:bg-gray-200 transition-colors"
                  >
                    {filter.type}: {filter.value}
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <span className="hidden md:inline text-sm text-gray-700 whitespace-nowrap">
                {filteredProducts.length} RESULTS
              </span>
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort products"
                  className="text-gray-900 bg-white opacity-100 appearance-none pl-3 md:pl-4 pr-7 md:pr-8 py-1.5 border border-gray-300 rounded text-xs font-medium focus:outline-none focus:border-black max-w-[165px] sm:max-w-none"
                >
                  <option value="newest">Sort By: Newest</option>
                  <option value="oldest">Sort By: Oldest</option>
                  <option value="price-low">Sort By: Price (Low to High)</option>
                  <option value="price-high">Sort By: Price (High to Low)</option>
                  <option value="name-asc">Sort By: Name (A-Z)</option>
                  <option value="name-desc">Sort By: Name (Z-A)</option>
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 md:w-4 md:h-4 text-gray-700 pointer-events-none" />
              </div>
            </div>
          </div>

          {activeFilters.length > 0 && (
            <div className="flex md:hidden items-center gap-2 flex-wrap mt-2.5">
              {activeFilters.map((filter, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    if (filter.type === 'Fabric') setSelectedFabric('');
                    if (filter.type === 'Colour') setSelectedColor('');
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1 bg-gray-100 text-gray-900 rounded-full text-xs hover:bg-gray-200 transition-colors"
                >
                  {filter.type}: {filter.value}
                  <X className="w-3 h-3" />
                </button>
              ))}
            </div>
          )}

          {showFilters && (
            <div className="mt-4 p-4 bg-gray-50 rounded-lg grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-2">Colour</label>
                <select
                  value={selectedColor}
                  onChange={(e) => setSelectedColor(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm text-gray-900 bg-white opacity-100 appearance-none focus:outline-none focus:border-black"
                >
                  <option value="">All Colours</option>
                  {uniqueColors.map((color) => (
                    <option key={color} value={color}>
                      {color}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-2">Fabric</label>
                <select
                  value={selectedFabric}
                  onChange={(e) => setSelectedFabric(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm text-gray-900 bg-white opacity-100 appearance-none focus:outline-none focus:border-black"
                >
                  <option value="">All Fabrics</option>
                  {uniqueFabrics.map((fabric) => (
                    <option key={fabric} value={fabric}>
                      {fabric}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-2">Price</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    placeholder="Min"
                    value={priceRange.min || ''}
                    onChange={(e) =>
                      setPriceRange({ ...priceRange, min: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm text-gray-900 bg-white focus:outline-none focus:border-black"
                  />
                  <input
                    type="number"
                    placeholder="Max"
                    value={priceRange.max ?? ''}
                    onChange={(e) =>
                      setPriceRange({
                        ...priceRange,
                        max: e.target.value ? parseInt(e.target.value, 10) : null,
                      })
                    }
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm text-gray-900 bg-white focus:outline-none focus:border-black"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Products Grid */}
      <div className="max-w-[1920px] mx-auto px-4 lg:px-8 py-6 md:py-8">
        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-6">
            {filteredProducts.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg mb-2">No products found</p>
            <p className="text-sm text-gray-400">Try adjusting your filters</p>
          </div>
        )}
      </div>
    </div>
  );
}
