"use client";

import { useState, useEffect, useMemo, use } from 'react';
import ProductCard from '@/app/components/ProductCard';
import { ChevronDown, X, Filter } from 'lucide-react';
import Link from 'next/link';

export default function CategoryProductsPage({ params: routeParams }) {
  const params = use(routeParams);
  const slug = params.slug;

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState(null);
  const [subCategory, setSubCategory] = useState(null);

  // Filter states
  const [showFilters, setShowFilters] = useState(false);
  const [selectedFabric, setSelectedFabric] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [priceRange, setPriceRange] = useState({ min: 0, max: null });

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    const controller = new AbortController();
    const { signal } = controller;

    const loadCategoryAndProducts = async () => {
      setLoading(true);
      setProducts([]);
      setCategory(null);
      setSubCategory(null);
      setSelectedFabric('');
      setSelectedColor('');
      setPriceRange({ min: 0, max: null });

      try {
        const categoryRes = await fetch('/api/categories', { cache: 'no-store', signal });
        if (categoryRes.ok) {
          const categories = await categoryRes.json();
          const foundCategory = Array.isArray(categories)
            ? categories.find((cat) => cat.slug === slug)
            : null;

          if (foundCategory) {
            if (!cancelled) setCategory(foundCategory);

            const productsRes = await fetch(
              `/api/admin/products?category=${encodeURIComponent(foundCategory._id)}&status=published`,
              { cache: 'no-store', signal }
            );
            if (productsRes.ok && !cancelled) {
              const data = await productsRes.json();
              if (!cancelled) setProducts(Array.isArray(data) ? data : []);
            }
          } else {
            const subCategoryRes = await fetch('/api/sub-categories', { cache: 'no-store', signal });
            if (subCategoryRes.ok) {
              const subCategories = await subCategoryRes.json();
              const foundSubCategory = Array.isArray(subCategories)
                ? subCategories.find((sub) => sub.slug === slug)
                : null;

              if (foundSubCategory && !cancelled) {
                setSubCategory(foundSubCategory);
                if (foundSubCategory.category && Array.isArray(categories)) {
                  const parentCategory = categories.find(
                    (cat) =>
                      cat._id === foundSubCategory.category._id ||
                      cat._id === foundSubCategory.category
                  );
                  if (parentCategory) {
                    setCategory(parentCategory);
                  }
                }

                const productsRes = await fetch(
                  `/api/admin/products?subCategory=${encodeURIComponent(foundSubCategory._id)}&status=published`,
                  { cache: 'no-store', signal }
                );
                if (productsRes.ok && !cancelled) {
                  const data = await productsRes.json();
                  if (!cancelled) setProducts(Array.isArray(data) ? data : []);
                }
              }
            }
          }
        }
      } catch (error) {
        if (error?.name === 'AbortError' || cancelled) return;
        console.error('Error fetching data:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadCategoryAndProducts();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [slug]);

  const filteredProducts = useMemo(() => {
    let filtered = [...products];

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

    return filtered;
  }, [products, selectedFabric, selectedColor, priceRange]);

  const activeFilters = useMemo(() => {
    const filters = [];
    if (selectedFabric)
      filters.push({ type: 'Fabric', value: selectedFabric, onRemove: () => setSelectedFabric('') });
    if (selectedColor)
      filters.push({ type: 'Colour', value: selectedColor, onRemove: () => setSelectedColor('') });
    return filters;
  }, [selectedFabric, selectedColor]);

  // Get unique values for filters
  const uniqueFabrics = useMemo(
    () => [...new Set(products.map((p) => p.description?.fabric).filter(Boolean))].sort(),
    [products]
  );

  const uniqueColors = useMemo(
    () =>
      [...new Set(products.flatMap((p) => p.variations?.map((v) => v.color) || []).filter(Boolean))].sort(),
    [products]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-white py-10">
        <div className="max-w-[1920px] mx-auto px-4 lg:px-8">
          <div className="h-4 w-48 bg-gray-100 animate-pulse mb-8" />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-6">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <div className="aspect-[3/4] bg-gray-100 animate-pulse" />
                <div className="h-3.5 w-3/4 bg-gray-100 animate-pulse" />
                <div className="h-3 w-1/3 bg-gray-100 animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Breadcrumb */}
      <div className="bg-white border-b border-gray-200 py-4">
        <div className="max-w-[1920px] mx-auto px-4 lg:px-8">
          <nav className="text-sm text-gray-600">
            <Link href="/" className="hover:text-gray-900">Home</Link>
            {category && (
              <>
                <span className="mx-2">/</span>
                <Link href={`/category/${category.slug}`} className="hover:text-gray-900">{category.name}</Link>
                {subCategory && (
                  <>
                    <span className="mx-2">/</span>
                    <span className="text-gray-900">{subCategory.name}</span>
                  </>
                )}
                <span className="mx-2">/</span>
                <span className="text-gray-900">Products</span>
              </>
            )}
          </nav>
        </div>
      </div>

      {/* Filters Section */}
      <div className="bg-white border-b border-gray-200 py-4">
        <div className="max-w-[1920px] mx-auto px-4 lg:px-8">
          <div className="flex items-center justify-between flex-wrap gap-2 md:gap-4">
            <div className="flex items-center gap-2 md:gap-4 flex-wrap">
              <span className="hidden md:inline text-sm font-medium text-gray-700">Filters:</span>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50"
              >
                <Filter className="w-4 h-4" />
                All Filters
                <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
              </button>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50"
              >
                Categories
              </button>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50"
              >
                Colour
              </button>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50"
              >
                Fabric
              </button>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50"
              >
                Price
              </button>
            </div>
            {activeFilters.length > 0 && (
              <button
                onClick={() => {
                  setSelectedFabric('');
                  setSelectedColor('');
                  setPriceRange({ min: 0, max: null });
                }}
                className="text-sm text-gray-600 hover:text-gray-900 underline"
              >
                View All
              </button>
            )}
          </div>

          {/* Active Filters */}
          {activeFilters.length > 0 && (
            <div className="mt-4 flex items-center gap-2 flex-wrap">
              {activeFilters.map((filter, index) => (
                <button
                  key={index}
                  onClick={filter.onRemove}
                  className="flex items-center gap-2 px-3 py-1 bg-gray-100 rounded-full text-xs hover:bg-gray-200"
                >
                  {filter.type}: {filter.value}
                  <X className="w-3 h-3" />
                </button>
              ))}
            </div>
          )}

          {/* Selected Fabric Display (Large) */}
          {selectedFabric && (
            <div className="mt-4">
              <h2 className="text-3xl md:text-4xl font-bold uppercase tracking-wide">
                {selectedFabric}
              </h2>
            </div>
          )}

          {/* Category/SubCategory Name Display (when no fabric filter) */}
          {!selectedFabric && (subCategory || category) && (
            <div className="mt-4">
              <h2 className="text-3xl md:text-4xl font-bold uppercase tracking-wide">
                {subCategory ? subCategory.name : category?.name}
              </h2>
            </div>
          )}

          {/* Filter Dropdown */}
          {showFilters && (
            <div className="mt-4 p-4 bg-gray-50 rounded-lg grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-2">Fabric</label>
                <select
                  value={selectedFabric}
                  onChange={(e) => setSelectedFabric(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-black"
                >
                  <option value="">All Fabrics</option>
                  {uniqueFabrics.map(fabric => (
                    <option key={fabric} value={fabric}>{fabric}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-2">Colour</label>
                <select
                  value={selectedColor}
                  onChange={(e) => setSelectedColor(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-black"
                >
                  <option value="">All Colours</option>
                  {uniqueColors.map(color => (
                    <option key={color} value={color}>{color}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-2">Min Price (৳)</label>
                <input
                  type="number"
                  value={priceRange.min}
                  onChange={(e) => setPriceRange({ ...priceRange, min: parseInt(e.target.value) || 0 })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-2">Max Price (৳)</label>
                <input
                  type="number"
                  value={priceRange.max ?? ''}
                  onChange={(e) =>
                    setPriceRange({
                      ...priceRange,
                      max: e.target.value ? parseInt(e.target.value, 10) : null,
                    })
                  }
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-black"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Products Grid */}
      <div className="py-8">
        <div className="max-w-[1920px] mx-auto px-4 lg:px-8">
          {filteredProducts.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-gray-500">No products found</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
              {filteredProducts.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
