import { NextResponse } from 'next/server';
import { unstable_cache } from 'next/cache';
import connectDB from '@/lib/db';
import Category from '@/models/Category';
import SubCategory from '@/models/SubCategory';
import ChildCategory from '@/models/ChildCategory';

const getCachedNavigation = unstable_cache(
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
        _id: category._id.toString(),
        name: category.name,
        slug: category.slug,
        image: category.image || '',
        sections,
      };
    });
  },
  ['storefront-navigation'],
  {
    tags: ['storefront'],
    revalidate: 300,
  }
);

export async function GET() {
  try {
    const navigation = await getCachedNavigation();

    return NextResponse.json(navigation, {
      status: 200,
      headers: {
        'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch (error) {
    console.error('Navigation API Error:', error);
    return NextResponse.json([], { status: 200 });
  }
}
