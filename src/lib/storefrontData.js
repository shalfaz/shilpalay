import { unstable_cache } from 'next/cache';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import Banner from '@/models/Banner';
import Category from '@/models/Category';
import SubCategory from '@/models/SubCategory';
import ChildCategory from '@/models/ChildCategory';
import Product from '@/models/Product';
import PageContent from '@/models/PageContent';

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function exactCaseInsensitive(value) {
  return new RegExp(`^${escapeRegex(String(value).trim())}$`, 'i');
}

function serialize(doc) {
  return JSON.parse(JSON.stringify(doc));
}

const DEFAULT_CATEGORY_PAGE_CONTENT = {
  hero: { enabled: false },
  categoryGrid: { enabled: true, title: 'SHOP BY CATEGORY' },
  featuredCollections: { enabled: false },
  recommended: { enabled: true },
  trending: { enabled: true },
  promoBanner: { enabled: false },
  twoColumnBanners: { enabled: false },
  newsletter: { enabled: true },
};

const fetchNavigationTreeCached = unstable_cache(
  async () => {
    await connectDB();

    const [categories, subCategories, childCategories] = await Promise.all([
      Category.find({ status: 'Active' })
        .select('name slug image sortOrder')
        .sort({ sortOrder: 1, createdAt: 1 })
        .lean(),
      SubCategory.find({ status: 'Active' })
        .select('name slug category sortOrder')
        .sort({ sortOrder: 1, createdAt: 1 })
        .lean(),
      ChildCategory.find({ status: 'Active' })
        .select('name slug subCategory sortOrder')
        .sort({ sortOrder: 1, createdAt: 1 })
        .lean(),
    ]);

    return categories.map((category) => {
      const categoryId = category._id.toString();

      const categorySubs = subCategories
        .filter((sub) => {
          if (!sub.category) return false;
          const subCategoryId = sub.category.toString ? sub.category.toString() : sub.category;
          return subCategoryId === categoryId;
        })
        .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

      const sections = categorySubs.map((sub) => {
        const subId = sub._id.toString();

        const items = childCategories
          .filter((child) => {
            if (!child.subCategory) return false;
            const childSubId = child.subCategory.toString
              ? child.subCategory.toString()
              : child.subCategory;
            return childSubId === subId;
          })
          .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
          .map((child) => ({
            label: child.name,
            slug: child.slug || child.name.toLowerCase().replace(/\s+/g, '-'),
          }));

        return {
          title: sub.name,
          slug: sub.slug,
          items,
        };
      });

      return {
        _id: categoryId,
        name: category.name,
        slug: category.slug,
        image: category.image || '',
        sections,
      };
    });
  },
  ['storefront-navigation-tree'],
  {
    tags: ['storefront'],
    revalidate: 300,
  }
);

export async function getNavigationTree() {
  try {
    return await fetchNavigationTreeCached();
  } catch (error) {
    console.error('Failed to load navigation tree:', error);
    return [];
  }
}

export async function getSiteSettings() {
  return {
    siteName: 'Shilpalay',
    logoUrl: '/logo/logo.png',
  };
}

const fetchMainCategoryPageCached = unstable_cache(
  async (rawSlug) => {
    await connectDB();
    const slug = String(rawSlug || '').trim();
    if (!slug) {
      return {
        category: null,
        pageContent: null,
        subCategories: [],
        categoryBanners: [],
        recommendedProducts: [],
        trendingProducts: [],
      };
    }

    const rx = exactCaseInsensitive(slug);
    const foundCategory = await Category.findOne({
      $or: [{ slug: rx }, { name: rx }],
    })
      .select('name slug image status sortOrder')
      .lean();

    if (!foundCategory) {
      return {
        category: null,
        pageContent: null,
        subCategories: [],
        categoryBanners: [],
        recommendedProducts: [],
        trendingProducts: [],
      };
    }

    const categoryObjId = foundCategory._id;

    const [content, subCategories, categoryBanners, recommendedProducts, trendingProducts] =
      await Promise.all([
        PageContent.findOne({
          slug: exactCaseInsensitive(foundCategory.slug),
          pageType: 'category',
        }).lean(),
        SubCategory.find({ category: categoryObjId, status: 'Active' })
          .select('name slug image sortOrder status')
          .sort({ sortOrder: 1, createdAt: 1 })
          .lean(),
        Banner.find({
          status: 'Active',
          position: 'Category Banner',
          $or: [{ category: categoryObjId }, { category: categoryObjId.toString() }],
        })
          .select('title image link status sortOrder position')
          .sort({ sortOrder: 1, createdAt: -1 })
          .lean(),
        Product.find({
          category: categoryObjId,
          status: 'published',
          'flags.recommended': true,
        })
          .select('_id name slug price images.thumbnail inventory flags')
          .sort({ createdAt: -1 })
          .limit(12)
          .lean(),
        Product.find({
          category: categoryObjId,
          status: 'published',
          'flags.trending': true,
        })
          .select('_id name slug price images.thumbnail inventory flags')
          .sort({ createdAt: -1 })
          .limit(12)
          .lean(),
      ]);

    return {
      category: serialize({ ...foundCategory, _id: categoryObjId.toString() }),
      pageContent: content ? serialize(content) : DEFAULT_CATEGORY_PAGE_CONTENT,
      subCategories: serialize(subCategories),
      categoryBanners: serialize(categoryBanners),
      recommendedProducts: serialize(recommendedProducts),
      trendingProducts: serialize(trendingProducts),
    };
  },
  ['storefront-main-category-page'],
  {
    tags: ['storefront'],
    revalidate: 300,
  }
);

export async function getMainCategoryPageData(slug) {
  try {
    return await fetchMainCategoryPageCached(slug);
  } catch (error) {
    console.error('Failed to load main category page:', error);
    return {
      category: null,
      pageContent: null,
      subCategories: [],
      categoryBanners: [],
      recommendedProducts: [],
      trendingProducts: [],
    };
  }
}

function serializeProducts(products) {
  return products.map((product) => ({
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
    variations: serialize(product.variations || []),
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
    createdAt: product.createdAt ? new Date(product.createdAt).toISOString() : null,
  }));
}

const fetchCategoryListingCached = unstable_cache(
  async (categorySlug, subCategorySlug, childCategorySlug, status) => {
    await connectDB();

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
        foundCategory = await Category.findOne({ $or: [{ slug: rx }, { name: rx }] })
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

        if (!foundSubCategory && foundCategory?._id) {
          foundSubCategory = await SubCategory.findOne({ $or: [{ slug: rx }, { name: rx }] })
            .select('name slug category status')
            .lean();
        }
      }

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
          foundChildCategory = await ChildCategory.findOne({ $or: [{ slug: rx }, { name: rx }] })
            .select('name slug subCategory status')
            .lean();
        }
      }
    }

    const serializedCategory = foundCategory
      ? { ...foundCategory, _id: foundCategory._id.toString() }
      : null;
    const serializedSubCategory = foundSubCategory
      ? {
          ...foundSubCategory,
          _id: foundSubCategory._id.toString(),
          category: foundSubCategory.category?.toString?.() || foundSubCategory.category || null,
        }
      : null;
    const serializedChildCategory = foundChildCategory
      ? {
          ...foundChildCategory,
          _id: foundChildCategory._id.toString(),
          subCategory:
            foundChildCategory.subCategory?.toString?.() ||
            foundChildCategory.subCategory ||
            null,
        }
      : null;

    const productQuery = { status };

    if (childCategorySlug) {
      // 3rd-level nested leaf matching (e.g., WOMEN / SAREE / Cotton, Katan, Jamdani):
      // Match direct childCategory ObjectId OR parent-scoped keyword match on name/fabric/workType/collection/tags/material
      const leafLabel = (foundChildCategory?.name || childCategorySlug.replace(/-/g, ' ')).trim();
      const keywordRegex = new RegExp(`\\b${escapeRegex(leafLabel)}\\b`, 'i');

      const orConditions = [];
      if (foundChildCategory?._id) {
        orConditions.push({ childCategory: foundChildCategory._id });
      }

      const parentScope = foundSubCategory?._id
        ? { subCategory: foundSubCategory._id }
        : foundCategory?._id
          ? { category: foundCategory._id }
          : null;

      if (parentScope && leafLabel) {
        orConditions.push({
          ...parentScope,
          $or: [
            { name: keywordRegex },
            { 'description.fabric': keywordRegex },
            { 'description.workType': keywordRegex },
            { collection: keywordRegex },
            { tags: keywordRegex },
            { 'variations.material': keywordRegex },
          ],
        });
      }

      if (orConditions.length === 0) {
        return {
          category: serializedCategory,
          subCategory: serializedSubCategory,
          childCategory: serializedChildCategory,
          products: [],
        };
      }

      productQuery.$or = orConditions;
    } else if (subCategorySlug) {
      if (!foundSubCategory) {
        return {
          category: serializedCategory,
          subCategory: null,
          childCategory: null,
          products: [],
        };
      }

      // Match direct subCategory ObjectId OR any childCategory belonging to this subCategory
      const siblingChildren = await ChildCategory.find({ subCategory: foundSubCategory._id })
        .select('_id')
        .lean();
      const childIds = siblingChildren.map((c) => c._id);

      if (childIds.length > 0) {
        productQuery.$or = [
          { subCategory: foundSubCategory._id },
          { childCategory: { $in: childIds } },
        ];
      } else {
        productQuery.subCategory = foundSubCategory._id;
      }
    } else if (categorySlug) {
      if (!foundCategory) {
        return {
          category: null,
          subCategory: null,
          childCategory: null,
          products: [],
        };
      }
      productQuery.category = foundCategory._id;
    }

    const products = await Product.find(productQuery)
      .select(
        '_id name slug sku category subCategory childCategory collection brand price variations inventory images.thumbnail description.fabric description.workType tags flags status createdAt'
      )
      .populate('category', 'name slug')
      .populate('subCategory', 'name slug')
      .populate('childCategory', 'name slug')
      .sort({ createdAt: -1 })
      .lean();

    return {
      category: serializedCategory,
      subCategory: serializedSubCategory,
      childCategory: serializedChildCategory,
      products: serializeProducts(products),
    };
  },
  ['storefront-category-listing'],
  {
    tags: ['storefront'],
    revalidate: 300,
  }
);

export async function getCategoryListingData({
  categorySlug = '',
  subCategorySlug = '',
  childCategorySlug = '',
  status = 'published',
} = {}) {
  try {
    return await fetchCategoryListingCached(
      categorySlug || '',
      subCategorySlug || '',
      childCategorySlug || '',
      status || 'published'
    );
  } catch (error) {
    console.error('Failed to load category listing data:', error);
    return {
      category: null,
      subCategory: null,
      childCategory: null,
      products: [],
    };
  }
}
