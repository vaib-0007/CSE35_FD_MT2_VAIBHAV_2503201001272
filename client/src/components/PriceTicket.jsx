import { formatPrice } from "../api.js";

export default function PriceTicket({ product, large = false }) {
  const { price, discountedPrice, savings } = product;
  const hasDiscount = discountedPrice < price;

  return (
    <div className={`price-block ${large ? "price-block-large" : ""}`}>
      <span className="price-current">{formatPrice(discountedPrice)}</span>
      {hasDiscount && (
        <span className="price-meta">
          <s className="price-original">{formatPrice(price)}</s>
          {large && savings > 0 && (
            <span className="savings-pill">Save {formatPrice(savings)}</span>
          )}
        </span>
      )}
    </div>
  );
}
