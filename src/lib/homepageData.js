import { unstable_cache } from 'next/cache';
import connectDB from '@/lib/db';
import Banner from '@/models/Banner';
import Category from '@/models/Category';
import Product from '@/models/Product';

function serialize(docs) {
  return JSON.parse(JSON.stringify(docs));
}

const fetchHomepageDataCached = unstable_cache(
  async () => {
    await connectDB();

    const [banners, categories, whatsNewProducts] = await Promise.all([
      Banner.find({ status: 'Active' })
        .select('title image link status sortOrder position')
        .sort({ sortOrder: 1, createdAt: -1 })
        .lean(),
      Category.find({
        status: 'Active',
        sortOrder: { $gte: 1, $lte: 8 },
      })
        .select('name slug image sortOrder status')
        .sort({ sortOrder: 1 })
        .lean(),
      Product.find({
        status: 'published',
        'flags.whatsNew': true,
      })
        .select('_id name slug price images.thumbnail inventory flags')
        .sort({ createdAt: -1 })
        .limit(16)
        .lean(),
    ]);

    return {
      banners: serialize(banners),
      categories: serialize(categories),
      whatsNewProducts: whatsNewProducts.map((product) => ({
        ...serialize(product),
        _id: product._id.toString(),
      })),
    };
  },
  ['homepage-data'],
  {
    tags: ['storefront'],
    revalidate: 300,
  }
);

/**
 * Fetch all homepage media/data on the server with tag-based Next.js caching.
 * Automatically invalidated via revalidateTag('storefront') on admin mutations.
 */
export async function getHomepageData() {
  try {
    return await fetchHomepageDataCached();
  } catch (error) {
    console.error('Failed to load homepage data:', error);
    return {
      banners: [],
      categories: [],
      whatsNewProducts: [],
    };
  }
}

export function filterBannersByPosition(banners, position, limit) {
  const filtered = (banners || [])
    .filter((b) => b.status === 'Active' && b.position === position)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  return typeof limit === 'number' ? filtered.slice(0, limit) : filtered;
}
