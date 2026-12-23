import { useCart } from "../context/CartContext.jsx";
import QuantityStepper from "./QuantityStepper.jsx";

export default function CartControl({ product, compact = false }) {
  const { items, addItem } = useCart();
  const inBag = items.find((entry) => entry.id === product.id);

  if (inBag) {
    return <QuantityStepper item={inBag} compact={compact} />;
  }

  return (
    <button
      type="button"
      className={`btn btn-primary ${compact ? "btn-sm" : ""}`}
      onClick={() => addItem(product.id, 1)}
      aria-label={`Add ${product.title} to bag`}
    >
      {compact ? "Add +" : "Add to bag"}
    </button>
  );
}
