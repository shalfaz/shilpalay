import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { getNavigationTree, getSiteSettings } from "@/lib/storefrontData";

export default async function WebsiteLayout({ children }) {
  const [initialCategories, initialSettings] = await Promise.all([
    getNavigationTree(),
    getSiteSettings(),
  ]);

  return (
    <div className="w-full overflow-x-clip">
      <Navbar
        initialCategories={initialCategories}
        logoUrl={initialSettings.logoUrl}
        siteName={initialSettings.siteName}
      />
      {children}
      <Footer initialSettings={initialSettings} />
    </div>
  );
}
