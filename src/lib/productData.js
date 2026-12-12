import mongoose from 'mongoose';
import { unstable_cache } from 'next/cache';
import connectDB from '@/lib/db';
import Product from '@/models/Product';

function serializeProduct(product) {
  if (!product) return null;

  return {
    ...JSON.parse(JSON.stringify(product)),
    _id: product._id.toString(),
  };
}

const fetchProductCached = unstable_cache(
  async (identifier) => {
    await connectDB();

    const lookup = mongoose.Types.ObjectId.isValid(identifier)
      ? { $or: [{ slug: identifier }, { _id: identifier }] }
      : { slug: identifier };
    const product = await Product.findOne({ ...lookup, status: 'published' })
      .populate('category', 'name slug')
      .populate('subCategory', 'name slug')
      .populate('childCategory', 'name slug')
      .lean();

    return serializeProduct(product);
  },
  ['storefront-product'],
  {
    tags: ['storefront'],
    revalidate: 300,
  }
);

export function getProductBySlugOrId(identifier) {
  return fetchProductCached(identifier);
}
