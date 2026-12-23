import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { formatCategoryLabel, getProduct } from "../api.js";
import LoadError from "../components/LoadError.jsx";
import PriceTicket from "../components/PriceTicket.jsx";
import ProductImage from "../components/ProductImage.jsx";
import QuantityStepper from "../components/QuantityStepper.jsx";
import Rating from "../components/Rating.jsx";
import { useCart } from "../context/CartContext.jsx";
import useLoad from "../useLoad.js";

function formatDate(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function ProductPage() {
  const { id } = useParams();
  const { items, addItem } = useCart();
  const [selectedImage, setSelectedImage] = useState(0);
  const [qtyToAdd, setQtyToAdd] = useState(1);

  const { data: product, error, retry } = useLoad(() => getProduct(id), id);

  useEffect(() => {
    setSelectedImage(0);
    setQtyToAdd(1);
  }, [id]);

  if (error) return <LoadError message={error} onRetry={retry} />;
  if (!product) return <p className="muted page-loading">Loading product details…</p>;

  const bagItem = items.find((item) => item.id === product.id);
  const remainingStock = Math.max(0, product.stock - (bagItem?.quantity ?? 0));
  const images = product.images?.length ? product.images : [product.thumbnail];
  const discountRounded = Math.round(product.discountPercentage ?? 0);

  const specs = [
    ["Brand", product.brand],
    ["SKU", product.sku],
    ["Availability", `${product.availabilityStatus ?? "In Stock"} (${product.stock} units)`],
    ["Weight", product.weight ? `${product.weight} oz` : null],
    [
      "Dimensions",
      product.dimensions
        ? `${product.dimensions.width} × ${product.dimensions.height} × ${product.dimensions.depth} cm`
        : null,
    ],
    ["Shipping", product.shippingInformation],
    ["Returns", product.returnPolicy],
    ["Warranty", product.warrantyInformation],
  ].filter(([, value]) => Boolean(value));

  return (
    <div className="detail-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Catalog</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/?category=${encodeURIComponent(product.category)}`}>
          {formatCategoryLabel(product.category)}
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{product.title}</span>
      </nav>

      <article className="detail-layout">
        <div className="gallery-column">
          <div className="gallery-stage">
            <ProductImage src={images[selectedImage]} title={product.title} />
            {discountRounded >= 2 && (
              <span className="discount-badge discount-badge-lg">
                −{discountRounded}%
              </span>
            )}
          </div>

          {images.length > 1 && (
            <div className="gallery-thumbs" role="group" aria-label="Product images">
              {images.map((src, idx) => (
                <button
                  key={src}
                  type="button"
                  aria-label={`View image ${idx + 1}`}
                  aria-pressed={idx === selectedImage}
                  onClick={() => setSelectedImage(idx)}
                >
                  <ProductImage src={src} title="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="info-column">
          <div className="info-header">
            <p className="eyebrow">
              {product.brand
                ? `${product.brand} · ${formatCategoryLabel(product.category)}`
                : formatCategoryLabel(product.category)}
            </p>
            <h1>{product.title}</h1>
            <div className="info-rating">
              <Rating
                value={product.rating}
                showCount={product.reviews?.length ?? 0}
              />
              {product.sku && <span className="sku-tag">{product.sku}</span>}
            </div>
          </div>

          <PriceTicket product={product} large />

          <p className="detail-description">{product.description}</p>

          <div className="purchase-panel">
            {bagItem ? (
              <div className="in-bag-row">
                <div>
                  <span className="panel-label">In your bag</span>
                  <QuantityStepper item={bagItem} />
                </div>
                <Link to="/cart" className="btn btn-secondary">
                  View bag
                </Link>
              </div>
            ) : (
              <div className="add-row">
                <div className="picker-group">
                  <button
                    type="button"
                    onClick={() => setQtyToAdd((n) => Math.max(1, n - 1))}
                    disabled={qtyToAdd <= 1}
                    aria-label="Decrease quantity to add"
                  >
                    −
                  </button>
                  <output>{qtyToAdd}</output>
                  <button
                    type="button"
                    onClick={() => setQtyToAdd((n) => Math.min(remainingStock || 1, n + 1))}
                    disabled={qtyToAdd >= remainingStock}
                    aria-label="Increase quantity to add"
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-grow"
                  disabled={remainingStock === 0}
                  onClick={() => addItem(product.id, qtyToAdd)}
                >
                  {remainingStock === 0 ? "Out of stock" : `Add ${qtyToAdd} to bag`}
                </button>
              </div>
            )}
            <p className="stock-caption">
              {remainingStock > 0
                ? `${remainingStock} unit${remainingStock === 1 ? "" : "s"} available to add right now.`
                : "Maximum available stock is already in your bag."}
            </p>
          </div>

          <section className="spec-sheet" aria-labelledby="specs-title">
            <h2 id="specs-title">Product details</h2>
            <dl>
              {specs.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </article>

      {product.reviews?.length > 0 && (
        <section className="reviews-section" aria-labelledby="reviews-title">
          <div className="section-heading">
            <p className="eyebrow">Customer feedback</p>
            <h2 id="reviews-title">Reviews ({product.reviews.length})</h2>
          </div>

          <div className="review-grid">
            {product.reviews.map((review) => (
              <article
                className="review-card"
                key={`${review.reviewerEmail}-${review.date}-${review.comment}`}
              >
                <div className="review-top">
                  <span className="reviewer-avatar" aria-hidden="true">
                    {(review.reviewerName || "G").charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <strong>{review.reviewerName}</strong>
                    <span className="review-date">{formatDate(review.date)}</span>
                  </div>
                </div>
                <Rating value={review.rating} />
                <p className="review-body">“{review.comment}”</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
