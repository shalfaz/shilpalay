import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { getNavigationTree } from "@/lib/storefrontData";

export default async function WebsiteLayout({ children }) {
  const initialCategories = await getNavigationTree();

  return (
    <div className="w-full overflow-x-clip">
      <Navbar initialCategories={initialCategories} />
      {children}
      <Footer />
    </div>
  );
}
