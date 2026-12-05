import { NextResponse } from 'next/server';
import { getCategoryListingData } from '@/lib/storefrontData';

/**
 * GET /api/products
 * Resolves 1st, 2nd, and 3rd-level category slugs case-insensitively on the server
 * (with parent-scoped leaf keyword fallback for 3rd-level nodes like Cotton/Katan/Jamdani).
 */
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const categorySlug = searchParams.get('categorySlug') || searchParams.get('category') || '';
    const subCategorySlug =
      searchParams.get('subCategorySlug') || searchParams.get('subCategory') || '';
    const childCategorySlug =
      searchParams.get('childCategorySlug') || searchParams.get('childCategory') || '';
    const status = searchParams.get('status') || 'published';

    const data = await getCategoryListingData({
      categorySlug,
      subCategorySlug,
      childCategorySlug,
      status,
    });

    return NextResponse.json(data, {
      status: 200,
      headers: {
        'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
      },
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    return NextResponse.json(
      { message: 'Failed to fetch products', error: error.message },
      { status: 500 }
    );
  }
}
