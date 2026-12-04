"use client";

import { useEffect, useState, useMemo, use } from 'react';
import Link from 'next/link';
import ProductCard from '@/app/components/ProductCard';
import PageLayout from '@/app/components/PageLayout';
import { ChevronDown, X, Filter } from 'lucide-react';

const DynamicCategoryPage = ({ params }) => {
  const { slug } = use(params);
  const slugKey = Array.isArray(slug) ? slug.join('/') : '';
  const slugSegments = useMemo(() => (slugKey ? slugKey.split('/') : []), [slugKey]);

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState(null);
  const [subCategory, setSubCategory] = useState(null);
  const [childCategory, setChildCategory] = useState(null);
  const [pageContent, setPageContent] = useState(null);
  const [error, setError] = useState(null);

  // Filter states (only for product listing)
  const [showFilters, setShowFilters] = useState(false);
  const [selectedFabric, setSelectedFabric] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [priceRange, setPriceRange] = useState({ min: 0, max: null });
  const [sortBy, setSortBy] = useState('newest');

  const isMainCategoryOnly = slugSegments.length === 1;

  useEffect(() => {
    if (slugSegments.length === 0) return;

    let cancelled = false;
    const controller = new AbortController();
    const { signal } = controller;

    const loadData = async () => {
      setLoading(true);
      setError(null);
      setProducts([]);
      setCategory(null);
      setSubCategory(null);
      setChildCategory(null);
      setPageContent(null);
      setSelectedFabric('');
      setSelectedColor('');
      setPriceRange({ min: 0, max: null });

      try {
        const categoryRes = await fetch('/api/categories', { cache: 'no-store', signal });
        if (!categoryRes.ok) throw new Error('Failed to fetch categories');
        const categories = await categoryRes.json();
        const foundCategory = Array.isArray(categories)
          ? categories.find((cat) => cat.slug === slugSegments[0])
          : null;

        if (!foundCategory) {
          throw new Error('Category not found');
        }

        if (cancelled) return;
        setCategory(foundCategory);

        if (slugSegments.length === 1) {
          const contentRes = await fetch(
            `/api/page-content/by-slug?slug=${encodeURIComponent(slugSegments[0])}&pageType=category`,
            { cache: 'no-store', signal }
          );
          if (cancelled) return;

          if (contentRes.ok) {
            const content = await contentRes.json();
            if (!cancelled) setPageContent(content);
          } else if (!cancelled) {
            setPageContent({
              hero: { enabled: false },
              categoryGrid: { enabled: true, title: 'SHOP BY CATEGORY' },
              featuredCollections: { enabled: false },
              recommended: { enabled: true },
              trending: { enabled: true },
              promoBanner: { enabled: false },
              twoColumnBanners: { enabled: false },
              newsletter: { enabled: true },
            });
          }
          return;
        }

        const categoryId = foundCategory._id;
        let subCategoryId = null;
        let childCategoryId = null;

        // Resolve sub-category slug first
        if (slugSegments.length > 1) {
          const subCategoryRes = await fetch(
            `/api/sub-categories?category=${encodeURIComponent(foundCategory._id)}`,
            { cache: 'no-store', signal }
          );
          if (subCategoryRes.ok) {
            const subCategories = await subCategoryRes.json();
            const foundSubCategory = Array.isArray(subCategories)
              ? subCategories.find((sub) => sub.slug === slugSegments[1])
              : null;

            if (foundSubCategory && !cancelled) {
              setSubCategory(foundSubCategory);
              subCategoryId = foundSubCategory._id;

              // Resolve child-category slug if present
              if (slugSegments.length > 2) {
                const childCategoryRes = await fetch(
                  `/api/child-categories?subCategory=${encodeURIComponent(foundSubCategory._id)}`,
                  { cache: 'no-store', signal }
                );
                if (childCategoryRes.ok) {
                  const childCategories = await childCategoryRes.json();
                  const foundChildCategory = Array.isArray(childCategories)
                    ? childCategories.find((child) => child.slug === slugSegments[2])
                    : null;
                  if (foundChildCategory && !cancelled) {
                    setChildCategory(foundChildCategory);
                    childCategoryId = foundChildCategory._id;
                  }
                }
              }
            }
          }
        }

        // Fetch products only AFTER category / subCategory / childCategory resolution completes
        const queryParams = new URLSearchParams();
        if (childCategoryId) {
          queryParams.append('childCategory', childCategoryId);
        } else if (subCategoryId) {
          queryParams.append('subCategory', subCategoryId);
        } else {
          queryParams.append('category', categoryId);
        }
        queryParams.append('status', 'published');

        const productsRes = await fetch(`/api/admin/products?${queryParams.toString()}`, {
          cache: 'no-store',
          signal,
        });

        if (productsRes.ok && !cancelled) {
          const data = await productsRes.json();
          if (!cancelled) {
            setProducts(Array.isArray(data) ? data : []);
          }
        }
      } catch (err) {
        if (err?.name === 'AbortError' || cancelled) return;
        setError(err.message || 'Failed to load category');
        console.error('Failed to fetch page data', err);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [slugKey, slugSegments]);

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
  }, [products, selectedFabric, selectedColor, priceRange, sortBy]);

  const activeFilters = useMemo(() => {
    const list = [];
    if (selectedFabric) list.push({ type: 'Fabric', value: selectedFabric });
    if (selectedColor) list.push({ type: 'Colour', value: selectedColor });
    return list;
  }, [selectedFabric, selectedColor]);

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
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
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

  if (error) {
    return (
      <div className="min-h-screen bg-white py-12">
        <div className="max-w-[1920px] mx-auto px-4 lg:px-8">
          <div className="text-center text-red-500">Error: {error}</div>
        </div>
      </div>
    );
  }

  if (!category) {
    return (
      <div className="min-h-screen bg-white py-12">
        <div className="max-w-[1920px] mx-auto px-4 lg:px-8">
          <div className="text-center text-gray-500">Category not found.</div>
        </div>
      </div>
    );
  }

  if (isMainCategoryOnly && pageContent) {
    return (
      <PageLayout
        pageContent={pageContent}
        categoryId={category._id?.toString() || category._id}
        categorySlug={category.slug}
      />
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Breadcrumb */}
      <div className="bg-white border-b border-gray-200 py-4">
        <div className="max-w-[1920px] mx-auto px-4 lg:px-8">
          <nav className="text-sm text-gray-600">
            <Link href="/" className="hover:text-gray-900 transition-colors">
              Home
            </Link>
            {category && (
              <>
                <span className="mx-2">/</span>
                <Link href={`/${category.slug}`} className="hover:text-gray-900 transition-colors">
                  {category.name}
                </Link>
              </>
            )}
            {subCategory && (
              <>
                <span className="mx-2">/</span>
                <Link
                  href={`/category/${category.slug}/${subCategory.slug}`}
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
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">
              {filteredProducts.length} RESULTS
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 md:gap-4 min-w-0">
              <span className="hidden md:inline text-sm font-medium text-gray-700 whitespace-nowrap">
                Filters:
              </span>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-1.5 md:gap-2 px-3 py-1.5 border border-gray-300 rounded text-xs font-medium hover:bg-gray-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Filter className="w-3.5 h-3.5 md:w-4 md:h-4" />
                Filters
              </button>

              <div className="hidden md:flex items-center gap-2 flex-wrap">
                {activeFilters.map((filter, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      if (filter.type === 'Fabric') setSelectedFabric('');
                      if (filter.type === 'Colour') setSelectedColor('');
                    }}
                    className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 rounded-full text-xs hover:bg-gray-200 transition-colors"
                  >
                    {filter.type}: {filter.value}
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <span className="hidden md:inline text-sm text-gray-600 whitespace-nowrap">
                {filteredProducts.length} RESULTS
              </span>
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="appearance-none pl-3 md:pl-4 pr-7 md:pr-8 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:border-black bg-white max-w-[165px] sm:max-w-none"
                >
                  <option value="newest">Sort By: Newest</option>
                  <option value="oldest">Sort By: Oldest</option>
                  <option value="price-low">Sort By: Price (Low to High)</option>
                  <option value="price-high">Sort By: Price (High to Low)</option>
                  <option value="name-asc">Sort By: Name (A-Z)</option>
                  <option value="name-desc">Sort By: Name (Z-A)</option>
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 md:w-4 md:h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>
          </div>

          {activeFilters.length > 0 && (
            <div className="flex md:hidden items-center gap-2 flex-wrap mt-2.5">
              {activeFilters.map((filter, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    if (filter.type === 'Fabric') setSelectedFabric('');
                    if (filter.type === 'Colour') setSelectedColor('');
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1 bg-gray-100 rounded-full text-xs hover:bg-gray-200 transition-colors"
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
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-black"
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
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-black"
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
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-black"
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
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-black"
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
};

export default DynamicCategoryPage;
