import { useNavigate, Outlet } from "react-router-dom";
import { Footer } from "../components/layout/Footer";
import { Navbar } from "../components/layout/Navbar";

export function StoreLayout() {
  const navigate = useNavigate();

  function handleSearch(query: string) {
    navigate(`/products?search=${encodeURIComponent(query)}`);
  }

  return (
    <div className="flex min-h-screen flex-col bg-stone-50" id="page-top">
      <Navbar onSearch={handleSearch} />
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
