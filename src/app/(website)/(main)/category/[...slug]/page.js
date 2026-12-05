import PageLayout from '@/app/components/PageLayout';
import NotFoundPage from '@/app/components/NotFoundPage';
import CategoryListingClient from './CategoryListingClient';
import { getCategoryListingData, getMainCategoryPageData } from '@/lib/storefrontData';

export const revalidate = 300;

export default async function DynamicCategoryPage({ params }) {
  const { slug } = await params;
  const slugSegments = Array.isArray(slug) ? slug : slug ? [slug] : [];

  if (slugSegments.length === 0) {
    return <NotFoundPage />;
  }

  // 1-segment route (/category/women): render category landing PageLayout
  if (slugSegments.length === 1) {
    const {
      category,
      pageContent,
      subCategories,
      categoryBanners,
      recommendedProducts,
      trendingProducts,
    } = await getMainCategoryPageData(slugSegments[0]);
    if (!category) {
      return <NotFoundPage />;
    }

    return (
      <PageLayout
        pageContent={pageContent}
        categoryId={category._id?.toString() || category._id}
        categorySlug={category.slug}
        initialSubCategories={subCategories}
        initialCategoryBanners={categoryBanners}
        initialRecommendedProducts={recommendedProducts}
        initialTrendingProducts={trendingProducts}
      />
    );
  }

  // 2-segment or 3-segment nested route (/category/women/saree or /category/women/saree/cotton)
  const { category, subCategory, childCategory, products } = await getCategoryListingData({
    categorySlug: slugSegments[0],
    subCategorySlug: slugSegments[1] || '',
    childCategorySlug: slugSegments[2] || '',
    status: 'published',
  });

  if (!category && !subCategory) {
    return <NotFoundPage />;
  }

  return (
    <CategoryListingClient
      key={slugSegments.join('/')}
      initialProducts={products}
      category={category}
      subCategory={subCategory}
      childCategory={childCategory}
      fallbackCategorySlug={slugSegments[0]}
    />
  );
}
