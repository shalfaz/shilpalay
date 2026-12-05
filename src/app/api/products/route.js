import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import Category from '@/models/Category';
import SubCategory from '@/models/SubCategory';
import ChildCategory from '@/models/ChildCategory';
import Product from '@/models/Product';

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function exactCaseInsensitive(value) {
  return new RegExp(`^${escapeRegex(String(value).trim())}$`, 'i');
}

/**
 * GET /api/products
 * Resolves category / subCategory / childCategory slugs or names case-insensitively
 * on the server in a single round-trip and returns matching published products.
 */
export async function GET(req) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const categorySlug = searchParams.get('categorySlug') || searchParams.get('category');
    const subCategorySlug = searchParams.get('subCategorySlug') || searchParams.get('subCategory');
    const childCategorySlug =
      searchParams.get('childCategorySlug') || searchParams.get('childCategory');
    const status = searchParams.get('status') || 'published';

    let foundCategory = null;
    let foundSubCategory = null;
    let foundChildCategory = null;

    if (categorySlug) {
      if (mongoose.Types.ObjectId.isValid(categorySlug)) {
        foundCategory = await Category.findById(categorySlug)
          .select('name slug image status')
          .lean();
      } else {
        const rx = exactCaseInsensitive(categorySlug);
        foundCategory = await Category.findOne({
          $or: [{ slug: rx }, { name: rx }],
        })
          .select('name slug image status')
          .lean();
      }
    }

    if (subCategorySlug) {
      if (mongoose.Types.ObjectId.isValid(subCategorySlug)) {
        foundSubCategory = await SubCategory.findById(subCategorySlug)
          .select('name slug category status')
          .lean();
      } else {
        const rx = exactCaseInsensitive(subCategorySlug);
        const subQuery = { $or: [{ slug: rx }, { name: rx }] };
        if (foundCategory?._id) {
          subQuery.category = foundCategory._id;
        }
        foundSubCategory = await SubCategory.findOne(subQuery)
          .select('name slug category status')
          .lean();

        // Fallback without parent constraint if slug was passed directly
        if (!foundSubCategory && foundCategory?._id) {
          foundSubCategory = await SubCategory.findOne({
            $or: [{ slug: rx }, { name: rx }],
          })
            .select('name slug category status')
            .lean();
        }
      }

      // Backfill parent category if only subCategorySlug was provided
      if (foundSubCategory && !foundCategory && foundSubCategory.category) {
        foundCategory = await Category.findById(foundSubCategory.category)
          .select('name slug image status')
          .lean();
      }
    }

    if (childCategorySlug) {
      if (mongoose.Types.ObjectId.isValid(childCategorySlug)) {
        foundChildCategory = await ChildCategory.findById(childCategorySlug)
          .select('name slug subCategory status')
          .lean();
      } else {
        const rx = exactCaseInsensitive(childCategorySlug);
        const childQuery = { $or: [{ slug: rx }, { name: rx }] };
        if (foundSubCategory?._id) {
          childQuery.subCategory = foundSubCategory._id;
        }
        foundChildCategory = await ChildCategory.findOne(childQuery)
          .select('name slug subCategory status')
          .lean();

        if (!foundChildCategory && foundSubCategory?._id) {
          foundChildCategory = await ChildCategory.findOne({
            $or: [{ slug: rx }, { name: rx }],
          })
            .select('name slug subCategory status')
            .lean();
        }
      }
    }

    // If caller asked for a category/subcategory/childCategory slug that doesn't exist at all,
    // return empty products with resolved metadata instead of all store products.
    const productQuery = { status };
    if (childCategorySlug) {
      if (!foundChildCategory) {
        return NextResponse.json(
          {
            category: foundCategory ? { ...foundCategory, _id: foundCategory._id.toString() } : null,
            subCategory: foundSubCategory
              ? { ...foundSubCategory, _id: foundSubCategory._id.toString() }
              : null,
            childCategory: null,
            products: [],
          },
          { status: 200 }
        );
      }
      productQuery.childCategory = foundChildCategory._id;
    } else if (subCategorySlug) {
      if (!foundSubCategory) {
        return NextResponse.json(
          {
            category: foundCategory ? { ...foundCategory, _id: foundCategory._id.toString() } : null,
            subCategory: null,
            childCategory: null,
            products: [],
          },
          { status: 200 }
        );
      }
      productQuery.subCategory = foundSubCategory._id;
    } else if (categorySlug) {
      if (!foundCategory) {
        return NextResponse.json(
          {
            category: null,
            subCategory: null,
            childCategory: null,
            products: [],
          },
          { status: 200 }
        );
      }
      productQuery.category = foundCategory._id;
    }

    const products = await Product.find(productQuery)
      .select(
        'name slug sku category subCategory childCategory collection brand price variations inventory images.thumbnail description.fabric tags flags status createdAt'
      )
      .populate('category', 'name slug')
      .populate('subCategory', 'name slug')
      .populate('childCategory', 'name slug')
      .sort({ createdAt: -1 })
      .lean();

    const serializedProducts = products.map((product) => ({
      _id: product._id.toString(),
      name: product.name,
      slug: product.slug,
      sku: product.sku,
      category: product.category
        ? {
            _id: product.category._id?.toString(),
            name: product.category.name,
            slug: product.category.slug,
          }
        : null,
      subCategory: product.subCategory
        ? {
            _id: product.subCategory._id?.toString(),
            name: product.subCategory.name,
            slug: product.subCategory.slug,
          }
        : null,
      childCategory: product.childCategory
        ? {
            _id: product.childCategory._id?.toString(),
            name: product.childCategory.name,
            slug: product.childCategory.slug,
          }
        : null,
      collection: product.collection,
      brand: product.brand,
      price: {
        regularPrice: product.price?.regularPrice ?? 0,
        salePrice: product.price?.salePrice ?? null,
        discountType: product.price?.discountType || 'percent',
      },
      variations: product.variations || [],
      inventory: {
        totalStock: product.inventory?.totalStock ?? 0,
        lowStockAlert: product.inventory?.lowStockAlert ?? 10,
        availability: product.inventory?.availability || 'in_stock',
      },
      images: {
        thumbnail: product.images?.thumbnail || '',
      },
      description: product.description || {},
      tags: product.tags || [],
      flags: product.flags || {},
      status: product.status,
      createdAt: product.createdAt,
    }));

    return NextResponse.json(
      {
        category: foundCategory ? { ...foundCategory, _id: foundCategory._id.toString() } : null,
        subCategory: foundSubCategory
          ? { ...foundSubCategory, _id: foundSubCategory._id.toString() }
          : null,
        childCategory: foundChildCategory
          ? { ...foundChildCategory, _id: foundChildCategory._id.toString() }
          : null,
        products: serializedProducts,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
        },
      }
    );
  } catch (error) {
    console.error('Error fetching products by category:', error);
    return NextResponse.json(
      { message: 'Failed to fetch products', error: error.message },
      { status: 500 }
    );
  }
}
