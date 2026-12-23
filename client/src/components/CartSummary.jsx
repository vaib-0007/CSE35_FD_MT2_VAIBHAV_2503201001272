import { formatPrice } from "../api.js";

export default function CartSummary({ summary, onPlaceOrder, placing = false }) {
  const threshold = summary.freeShippingThreshold ?? 50;
  const remaining = summary.freeShippingRemaining ?? 0;
  const progress = Math.min(100, Math.round(((summary.total ?? 0) / threshold) * 100));

  return (
    <aside className="receipt-card" aria-labelledby="summary-heading">
      <div className="receipt-head">
        <p className="eyebrow">Order Summary</p>
        <h2 id="summary-heading">Bag totals</h2>
      </div>

      <div className="shipping-meter">
        {remaining > 0 ? (
          <p>
            Add <strong>{formatPrice(remaining)}</strong> more for free shipping.
          </p>
        ) : (
          <p className="shipping-unlocked">Complimentary shipping unlocked.</p>
        )}
        <div className="progress-track" aria-hidden="true">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <dl className="receipt-lines">
        <div>
          <dt>Products</dt>
          <dd>{summary.totalProducts}</dd>
        </div>
        <div>
          <dt>Total units</dt>
          <dd>{summary.totalQuantity}</dd>
        </div>
        <div>
          <dt>Subtotal</dt>
          <dd>{formatPrice(summary.subtotal)}</dd>
        </div>
        <div className="receipt-discount">
          <dt>Catalog savings</dt>
          <dd>−{formatPrice(summary.discount)}</dd>
        </div>
        <div>
          <dt>Shipping</dt>
          <dd>{summary.shipping === 0 ? "Free" : formatPrice(summary.shipping)}</dd>
        </div>
        <div className="receipt-grand">
          <dt>Estimated total</dt>
          <dd>{formatPrice(summary.grandTotal ?? summary.total)}</dd>
        </div>
      </dl>

      <button
        type="button"
        className="btn btn-primary btn-block"
        onClick={onPlaceOrder}
        disabled={placing}
      >
        {placing ? "Placing demo order…" : "Place demo order"}
      </button>

      <p className="receipt-note">
        Totals and stock checks are computed live on the Express server. No real payment is taken.
      </p>
    </aside>
  );
}
