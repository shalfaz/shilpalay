import PageLayout from '@/app/components/PageLayout';
import NotFoundPage from '@/app/components/NotFoundPage';
import { getMainCategoryPageData } from '@/lib/storefrontData';

export const revalidate = 300;

const RESERVED_ROUTES = new Set([
  'product',
  'cart',
  'checkout',
  'my-account',
  'login',
  'signup',
  'recommended',
  'trending',
  'whats-new',
  'dashboard',
  'api',
]);

export default async function MainCategoryPage({ params }) {
  const { slug } = await params;

  if (!slug || RESERVED_ROUTES.has(String(slug).toLowerCase())) {
    return <NotFoundPage />;
  }

  const {
    category,
    pageContent,
    subCategories,
    categoryBanners,
    recommendedProducts,
    trendingProducts,
  } = await getMainCategoryPageData(slug);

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
