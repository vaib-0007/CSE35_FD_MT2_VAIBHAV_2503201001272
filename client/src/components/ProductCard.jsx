import { Link } from "react-router-dom";
import { formatCategoryLabel } from "../api.js";
import CartControl from "./CartControl.jsx";
import PriceTicket from "./PriceTicket.jsx";
import ProductImage from "./ProductImage.jsx";
import Rating from "./Rating.jsx";

export default function ProductCard({ product, layout = "grid" }) {
  const discountRounded = Math.round(product.discountPercentage ?? 0);
  const lowStock = product.availabilityStatus === "Low Stock" || product.stock <= 10;

  return (
    <li className={`product-card ${layout === "list" ? "product-card-list" : ""}`}>
      <Link to={`/product/${product.id}`} className="card-media" tabIndex={-1}>
        <ProductImage src={product.thumbnail} title={product.title} />
        {discountRounded >= 2 && (
          <span className="discount-badge">−{discountRounded}%</span>
        )}
      </Link>

      <div className="card-content">
        <div className="card-meta-row">
          <span className="card-eyebrow">
            {product.brand ? product.brand : formatCategoryLabel(product.category)}
          </span>
          {lowStock && (
            <span className="stock-pill stock-low">{product.stock} left</span>
          )}
        </div>

        <h2 className="card-heading">
          <Link to={`/product/${product.id}`}>{product.title}</Link>
        </h2>

        {layout === "list" && (
          <p className="card-excerpt">{product.description}</p>
        )}

        <div className="card-rating-row">
          <Rating value={product.rating} />
          <span className="card-category-tag">
            {formatCategoryLabel(product.category)}
          </span>
        </div>

        <div className="card-footer">
          <PriceTicket product={product} />
          <CartControl product={product} compact={layout === "grid"} />
        </div>
      </div>
    </li>
  );
}
