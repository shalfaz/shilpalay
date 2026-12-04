import { NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Category from '@/models/Category';
import SubCategory from '@/models/SubCategory';
import ChildCategory from '@/models/ChildCategory';
import { getCache, setCache } from '@/lib/cache';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // Check in-memory cache first (instantly cleared by revalidateStorefront() on any admin mutation)
    const cacheKey = 'navigation';
    const cached = getCache(cacheKey);
    
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          'Cache-Control': 'no-store, max-age=0',
          'X-Cache': 'HIT',
        },
      });
    }
    
    await connectDB();

    // Fetch active categories
    const categories = await Category.find({ status: 'Active' })
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean();
    
    // Fetch active subcategories
    const subCategories = await SubCategory.find({ status: 'Active' })
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean();
    
    // Fetch active child categories
    const childCategories = await ChildCategory.find({ status: 'Active' })
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean();

    // Build navigation structure
    const navigation = categories.map(category => {
      const categoryId = category._id.toString();
      
      // Find subcategories for this category
      const categorySubs = subCategories
        .filter(sub => {
          if (!sub.category) return false;
          const subCategoryId = sub.category.toString ? sub.category.toString() : sub.category;
          return subCategoryId === categoryId;
        })
        .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

      // Build sections with child categories
      const sections = categorySubs.map(sub => {
        const subId = sub._id.toString();
        
        const items = childCategories
          .filter(child => {
            if (!child.subCategory) return false;
            const childSubId = child.subCategory.toString ? child.subCategory.toString() : child.subCategory;
            return childSubId === subId;
          })
          .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
          .map(child => ({
            label: child.name,
            slug: child.slug || child.name.toLowerCase().replace(/\s+/g, '-')
          }));

        return {
          title: sub.name,
          slug: sub.slug,
          items: items
        };
      });

      return {
        _id: category._id.toString(),
        name: category.name,
        slug: category.slug,
        image: category.image || '',
        sections: sections
      };
    });

    // Cache for 10 minutes (navigation changes infrequently)
    setCache(cacheKey, navigation, 600);
    
    return NextResponse.json(navigation, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
        'X-Cache': 'MISS',
      },
    });
  } catch (error) {
    console.error('Navigation API Error:', error);
    
    // Return empty array instead of error to prevent UI breakage
    return NextResponse.json(
      [], 
      { status: 200 }
    );
  }
}
