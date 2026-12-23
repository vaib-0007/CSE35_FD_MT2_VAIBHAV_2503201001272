import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";

export default function Footer() {
  const { apiStatus } = useCart();

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <Link to="/" className="brand-mark brand-mark-light">
            <span className="brand-symbol brand-symbol-light" aria-hidden="true">C</span>
            <span className="brand-text">
              Calder <span className="brand-accent-light">Goods</span>
            </span>
          </Link>
          <p className="footer-copy">
            Modern everyday provisions — beauty, fragrance, furniture, and pantry goods served via a live Express REST API.
          </p>
        </div>

        <div className="footer-col">
          <h3>Shop</h3>
          <ul>
            <li><Link to="/">All products</Link></li>
            <li><Link to="/?category=beauty">Beauty</Link></li>
            <li><Link to="/?category=fragrances">Fragrances</Link></li>
            <li><Link to="/?category=furniture">Furniture</Link></li>
            <li><Link to="/?category=groceries">Groceries</Link></li>
          </ul>
        </div>

        <div className="footer-col">
          <h3>Workspace</h3>
          <ul>
            <li><Link to="/cart">Shopping bag</Link></li>
            <li className="footer-meta">
              Backend status:{" "}
              <strong>{apiStatus.state === "online" ? "Connected" : "Checking"}</strong>
            </li>
            <li className="footer-meta">Port 4000 REST API · React + Vite</li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Calder Goods</span>
        <span>Demo storefront · no real payments processed</span>
      </div>
    </footer>
  );
}
