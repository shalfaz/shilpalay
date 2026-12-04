import Hero from "../../components/Hero";
import CategoryGrid from "../../components/CategoryGrid";
import FeaturedCollections from "../../components/FeaturedCollections";
import WhatsNewProducts from "../../components/WhatsNewProducts";
import Newsletter from "../../components/Newsletter";
import HomepageBanner from "../../components/HomepageBanner";
import OfferBanner from "../../components/OfferBanner";
import FeaturedBanners from "../../components/FeaturedBanners";
import { getHomepageData, filterBannersByPosition } from "@/lib/homepageData";

// CMS-driven page: always fetch fresh Mongo data on Vercel (local next dev already does).
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function Home() {
  const { banners, categories, whatsNewProducts } = await getHomepageData();

  const heroBanners = filterBannersByPosition(banners, 'Homepage Hero');
  const featuredCollections = filterBannersByPosition(banners, 'Featured Collection', 2);
  const homepageBanners = filterBannersByPosition(banners, 'Homepage Banner');
  const offerBanners = filterBannersByPosition(banners, 'Offer Banner');
  const featuredBanners = filterBannersByPosition(banners, 'Featured Banner');
  const getBannerOrder = (banner) => Number(banner?.sortOrder ?? banner?.order);
  const topFeaturedBanners = featuredBanners
    .filter((banner) => {
      const order = getBannerOrder(banner);
      return order === 1 || order === 2;
    })
    .sort((a, b) => getBannerOrder(a) - getBannerOrder(b));
  const bottomFeaturedBanners = featuredBanners
    .filter((banner) => getBannerOrder(banner) >= 3)
    .sort((a, b) => getBannerOrder(a) - getBannerOrder(b));

  return (
    <main className="min-h-screen bg-white overflow-x-hidden">
      <Hero banners={heroBanners} />
      <CategoryGrid categories={categories} />
      <FeaturedCollections banners={featuredCollections} />
      <WhatsNewProducts products={whatsNewProducts} />
      {topFeaturedBanners.length > 0 && (
        <div className="pb-2 sm:pb-3">
          <FeaturedBanners banners={topFeaturedBanners} />
        </div>
      )}
      <HomepageBanner banners={homepageBanners} />
      <div className="py-2 sm:py-3">
        <OfferBanner banners={offerBanners} />
      </div>

      {bottomFeaturedBanners.length > 0 && (
        <FeaturedBanners banners={bottomFeaturedBanners} />
      )}

      <Newsletter />
    </main>
  );
}
