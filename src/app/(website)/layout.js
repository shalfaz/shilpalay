import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

export default function WebsiteLayout({ children }) {
  return (
    <div className="w-full overflow-x-clip">
      <Navbar />
      {children}
      <Footer />
    </div>
  );
}
