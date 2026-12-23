import { Link } from "react-router-dom";
import { formatPrice } from "../api.js";
import { useCart } from "../context/CartContext.jsx";
import SearchBar from "./SearchBar.jsx";

export default function Header() {
  const { summary, apiStatus } = useCart();
  const count = summary.totalQuantity;

  const statusLabel =
    apiStatus.state === "online"
      ? `API connected · ${apiStatus.productsLoaded || 30} products live`
      : apiStatus.state === "offline"
      ? "API offline · start server on port 4000"
      : "Connecting to backend…";

  return (
    <header className="site-header">
      <div className="utility-bar">
        <div className="utility-inner">
          <span className="utility-message">
            Complimentary shipping on orders over {formatPrice(summary.freeShippingThreshold ?? 50)}
          </span>
          <span className={`api-pill api-${apiStatus.state}`}>
            <span className="api-dot" aria-hidden="true" />
            {statusLabel}
          </span>
        </div>
      </div>

      <div className="nav-inner">
        <Link to="/" className="brand-mark">
          <span className="brand-symbol" aria-hidden="true">C</span>
          <span className="brand-text">
            Calder <span className="brand-accent">Goods</span>
          </span>
        </Link>

        <SearchBar />

        <nav className="nav-actions" aria-label="Primary navigation">
          <Link to="/" className="nav-link">
            Catalog
          </Link>
          <Link
            to="/cart"
            className="bag-button"
            aria-label={`Shopping bag, ${count} ${count === 1 ? "item" : "items"}`}
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 7h12l1.2 12.2a1.5 1.5 0 0 1-1.5 1.8H6.3a1.5 1.5 0 0 1-1.5-1.8L6 7Z" />
              <path d="M9 7a3 3 0 0 1 6 0" />
            </svg>
            <span className="bag-label">Bag</span>
            <span className="bag-count">{count}</span>
            {summary.total > 0 && (
              <span className="bag-total">{formatPrice(summary.total)}</span>
            )}
          </Link>
        </nav>
      </div>
    </header>
  );
}
