"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import SimpleProductCard from './SimpleProductCard';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';

const AUTOPLAY_INTERVAL_MS = 3000;
const TRANSITION_MS = 350;
const GLIDE_EASING = 'cubic-bezier(0.25, 1, 0.5, 1)';

const WhatsNewProducts = ({ categoryId = null, products: initialProducts = null }) => {
  const [fetchedProducts, setFetchedProducts] = useState(null);
  const [loading, setLoading] = useState(!initialProducts || Boolean(categoryId));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [desktopSlideDir, setDesktopSlideDir] = useState(null); // null | 'next' | 'prev'
  const [isTouching, setIsTouching] = useState(false);
  const [openInfoCount, setOpenInfoCount] = useState(0);
  const touchStartXRef = useRef(0);
  const touchDeltaXRef = useRef(0);
  const isTransitioningRef = useRef(false);
  const activeDirectionRef = useRef(null);
  const transitionFallbackRef = useRef(null);

  const products =
    initialProducts && !categoryId ? initialProducts : fetchedProducts || [];
  const count = products.length;
  const activeIndex = count > 0 ? ((currentIndex % count) + count) % count : 0;

  useEffect(() => {
    if (initialProducts && !categoryId) {
      return;
    }

    let cancelled = false;
    const loadProducts = async () => {
      try {
        let url = '/api/admin/products?status=published&whatsNew=true';
        if (categoryId) {
          url += `&category=${encodeURIComponent(categoryId)}`;
        }
        const res = await fetch(url, {
          next: { tags: ['storefront'], revalidate: 300 },
        });
        if (res.ok && !cancelled) {
          const data = await res.json();
          setFetchedProducts(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error("Error fetching what's new products:", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadProducts();
    return () => {
      cancelled = true;
    };
  }, [categoryId, initialProducts]);

  const commitDesktopSlide = useCallback(
    (direction) => {
      if (transitionFallbackRef.current) {
        window.clearTimeout(transitionFallbackRef.current);
        transitionFallbackRef.current = null;
      }
      if (!isTransitioningRef.current) return;
      isTransitioningRef.current = false;
      const dir = direction || activeDirectionRef.current;
      activeDirectionRef.current = null;

      if (dir && count > 1) {
        setCurrentIndex((prev) =>
          dir === 'next' ? (prev + 1) % count : (prev - 1 + count) % count
        );
      }
      setDesktopSlideDir(null);
    },
    [count]
  );

  // Mobile slide step (1-card track)
  const nextMobileSlide = useCallback(() => {
    if (count <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % count);
  }, [count]);

  const prevMobileSlide = useCallback(() => {
    if (count <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  // Desktop smooth glide trigger (ignores rapid duplicate clicks while animating)
  const triggerDesktopSlide = useCallback(
    (direction) => {
      if (count <= 1 || isTransitioningRef.current) return;
      isTransitioningRef.current = true;
      activeDirectionRef.current = direction;
      setDesktopSlideDir(direction);

      if (transitionFallbackRef.current) {
        window.clearTimeout(transitionFallbackRef.current);
      }
      transitionFallbackRef.current = window.setTimeout(() => {
        commitDesktopSlide(direction);
      }, TRANSITION_MS + 50);
    },
    [count, commitDesktopSlide]
  );

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && isTransitioningRef.current) {
        commitDesktopSlide(activeDirectionRef.current);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (transitionFallbackRef.current) {
        window.clearTimeout(transitionFallbackRef.current);
      }
    };
  }, [commitDesktopSlide]);

  // Autoplay every 3 seconds; pauses only during active mobile touch or when a card's + info overlay is open
  useEffect(() => {
    if (count <= 1 || isTouching || openInfoCount > 0) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const isDesktopViewport = window.matchMedia('(min-width: 768px)').matches;
      if (isDesktopViewport) {
        triggerDesktopSlide('next');
      } else {
        nextMobileSlide();
      }
    }, AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [count, isTouching, openInfoCount, triggerDesktopSlide, nextMobileSlide]);

  const handleInfoToggle = useCallback((_productId, isOpen) => {
    setOpenInfoCount((prev) => Math.max(0, prev + (isOpen ? 1 : -1)));
  }, []);

  const handleTouchStart = (e) => {
    if (count <= 1) return;
    setIsTouching(true);
    touchStartXRef.current = e.touches[0].clientX;
    touchDeltaXRef.current = 0;
  };

  const handleTouchMove = (e) => {
    if (count <= 1) return;
    touchDeltaXRef.current = e.touches[0].clientX - touchStartXRef.current;
  };

  const handleTouchEnd = () => {
    if (count > 1 && Math.abs(touchDeltaXRef.current) > 40) {
      if (touchDeltaXRef.current < 0) {
        nextMobileSlide();
      } else {
        prevMobileSlide();
      }
    }
    touchDeltaXRef.current = 0;
    setIsTouching(false);
  };

  if (loading && count === 0) {
    return (
      <section className="py-10 sm:py-12 bg-white">
        <div className="max-w-[1920px] mx-auto px-4 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className={`aspect-[3/4] bg-gray-100 animate-pulse ${i > 0 ? 'hidden md:block' : ''}`}
              />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (count === 0) {
    return null;
  }

  // Desktop 6-slot continuous track: [-1 (left buffer), 0, 1, 2, 3 (4 visible), 4 (right buffer)]
  // Resting translateX is -25% (showing 0..3). Forward glides to -50%; backward glides to 0%.
  const desktopOffsets = [-1, 0, 1, 2, 3, 4];
  const seenKeyCounts = {};
  const desktopTrackItems = desktopOffsets.map((offset) => {
    const idx = (((activeIndex + offset) % count) + count) % count;
    const product = products[idx];
    const baseId = product._id || String(idx);
    seenKeyCounts[baseId] = (seenKeyCounts[baseId] || 0) + 1;
    return {
      product,
      key: seenKeyCounts[baseId] === 1 ? baseId : `${baseId}-dup-${seenKeyCounts[baseId]}`,
    };
  });

  const desktopTranslatePercent =
    desktopSlideDir === 'next' ? -50 : desktopSlideDir === 'prev' ? 0 : -25;

  return (
    <section className="py-8 sm:py-12 bg-white">
      <div className="max-w-[1920px] mx-auto px-4 lg:px-8">
        <div className="mb-6 sm:mb-10 text-center">
          <h2 className="text-xl md:text-2xl font-bold tracking-wider uppercase text-gray-900 antialiased">
            WHAT&apos;S NEW
          </h2>
        </div>

        {/* Mobile Slideshow (< md): 1 full-width centered card per slide with arrows, swipe & dots */}
        <div className="md:hidden isolate">
          <div
            className="relative overflow-hidden"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <div
              className="flex"
              style={{
                transform: `translate3d(-${activeIndex * 100}%, 0, 0)`,
                transition: `transform ${TRANSITION_MS}ms ${GLIDE_EASING}`,
              }}
            >
              {products.map((product) => (
                <div key={product._id} className="w-full shrink-0 px-1">
                  <SimpleProductCard
                    product={product}
                    editorialOverlay
                    onInfoToggle={handleInfoToggle}
                  />
                </div>
              ))}
            </div>

            {count > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    prevMobileSlide();
                  }}
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-gray-800 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Previous product"
                >
                  <ChevronLeft className="w-5 h-5 stroke-[1.75]" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    nextMobileSlide();
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-gray-800 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Next product"
                >
                  <ChevronRight className="w-5 h-5 stroke-[1.75]" />
                </button>
              </>
            )}
          </div>

          {/* Mobile Pagination Dots */}
          {count > 1 && (
            <div className="flex items-center justify-center gap-2 mt-4">
              {products.map((product, index) => {
                const isActive = index === activeIndex;
                return (
                  <button
                    key={product._id || index}
                    type="button"
                    onClick={() => setCurrentIndex(index)}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      isActive
                        ? 'w-6 bg-[#E85D2A]'
                        : 'w-2 bg-gray-300 hover:bg-gray-400'
                    }`}
                    aria-label={`Go to slide ${index + 1}`}
                    aria-current={isActive ? 'true' : undefined}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop Continuous Horizontal Gliding Track (md+ / lg+): 4 cards per view */}
        <div className="hidden md:block relative px-10">
          {count === 1 ? (
            <div className="w-1/4">
              <SimpleProductCard
                product={products[0]}
                editorialOverlay
                onInfoToggle={handleInfoToggle}
              />
            </div>
          ) : (
            <div className="overflow-hidden">
              <div
                onTransitionEnd={(e) => {
                  if (e.target !== e.currentTarget || e.propertyName !== 'transform') return;
                  if (isTransitioningRef.current) {
                    commitDesktopSlide(activeDirectionRef.current);
                  }
                }}
                className="flex -mx-2.5"
                style={{
                  transform: `translate3d(${desktopTranslatePercent}%, 0, 0)`,
                  transition: desktopSlideDir
                    ? `transform ${TRANSITION_MS}ms ${GLIDE_EASING}`
                    : 'none',
                }}
              >
                {desktopTrackItems.map(({ product, key }) => (
                  <div key={key} className="w-1/4 shrink-0 px-2.5">
                    <SimpleProductCard
                      product={product}
                      editorialOverlay
                      onInfoToggle={handleInfoToggle}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {count > 1 && (
            <>
              <button
                type="button"
                onClick={() => triggerDesktopSlide('prev')}
                className="absolute left-0 top-1/2 -translate-y-1/2 z-20 min-w-10 min-h-10 flex items-center justify-center text-gray-500 hover:text-black transition-colors cursor-pointer"
                aria-label="Previous products"
              >
                <ChevronLeft className="w-7 h-7 stroke-[1.5]" />
              </button>
              <button
                type="button"
                onClick={() => triggerDesktopSlide('next')}
                className="absolute right-0 top-1/2 -translate-y-1/2 z-20 min-w-10 min-h-10 flex items-center justify-center text-gray-500 hover:text-black transition-colors cursor-pointer"
                aria-label="Next products"
              >
                <ChevronRight className="w-7 h-7 stroke-[1.5]" />
              </button>
            </>
          )}
        </div>

        <div className="flex justify-center mt-7 sm:mt-10">
          <Link
            href="/whats-new"
            prefetch={true}
            className="inline-flex min-h-11 items-center bg-black text-white px-8 py-3 text-xs tracking-widest uppercase font-medium hover:bg-gray-800 transition-colors"
          >
            View More
          </Link>
        </div>
      </div>
    </section>
  );
};

export default WhatsNewProducts;
