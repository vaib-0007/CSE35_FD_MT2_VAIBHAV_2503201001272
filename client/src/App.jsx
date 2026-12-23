import { useEffect } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import Footer from "./components/Footer.jsx";
import Header from "./components/Header.jsx";
import Notice from "./components/Notice.jsx";
import CartPage from "./pages/CartPage.jsx";
import ProductPage from "./pages/ProductPage.jsx";
import ProductsPage from "./pages/ProductsPage.jsx";

export default function App() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return (
    <div className="app-frame">
      <Header />
      <main className="page-shell">
        <Routes>
          <Route path="/" element={<ProductsPage />} />
          <Route path="/product/:id" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route
            path="*"
            element={
              <div className="empty-state">
                <p className="eyebrow">404</p>
                <h1>We couldn’t find that page.</h1>
                <p className="muted">
                  The page you requested may have moved or does not exist.
                </p>
                <Link to="/" className="btn btn-primary">
                  Return to catalog
                </Link>
              </div>
            }
          />
        </Routes>
      </main>
      <Footer />
      <Notice />
    </div>
  );
}
