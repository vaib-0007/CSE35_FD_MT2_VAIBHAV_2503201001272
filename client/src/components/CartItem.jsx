import { Link } from "react-router-dom";
import { formatCategoryLabel, formatPrice } from "../api.js";
import { useCart } from "../context/CartContext.jsx";
import ProductImage from "./ProductImage.jsx";
import QuantityStepper from "./QuantityStepper.jsx";

export default function CartItem({ item }) {
  const { removeItem } = useCart();

  return (
    <li className="bag-row">
      <Link to={`/product/${item.id}`} className="bag-thumb" tabIndex={-1}>
        <ProductImage src={item.thumbnail} title={item.title} />
      </Link>

      <div className="bag-details">
        <span className="card-eyebrow">
          {item.brand || formatCategoryLabel(item.category)}
        </span>
        <h2 className="bag-item-title">
          <Link to={`/product/${item.id}`}>{item.title}</Link>
        </h2>
        <p className="bag-unit-price">
          {formatPrice(item.discountedPrice)} each
          {item.discountedPrice < item.price && (
            <s className="bag-unit-was">{formatPrice(item.price)}</s>
          )}
        </p>
        {item.quantity >= item.stock && (
          <p className="stock-pill stock-low">Max available ({item.stock})</p>
        )}

        <div className="bag-controls">
          <QuantityStepper item={item} compact />
          <button
            type="button"
            className="text-action"
            onClick={() => removeItem(item.id)}
            aria-label={`Remove ${item.title}`}
          >
            Remove
          </button>
        </div>
      </div>

      <div className="bag-line-total">
        <strong>{formatPrice(item.lineTotal)}</strong>
        {item.lineSubtotal > item.lineTotal && (
          <span className="bag-line-saved">
            Saved {formatPrice(item.lineSubtotal - item.lineTotal)}
          </span>
        )}
      </div>
    </li>
  );
}
