import { useCart } from "../context/CartContext.jsx";

export default function QuantityStepper({ item, compact = false }) {
  const { changeQuantity } = useCart();
  const { id, title, quantity, stock } = item;

  return (
    <div
      className={`stepper ${compact ? "stepper-compact" : ""}`}
      role="group"
      aria-label={`Quantity of ${title}`}
    >
      <button
        type="button"
        onClick={() => changeQuantity(id, -1)}
        aria-label={quantity === 1 ? `Remove ${title} from bag` : `Decrease quantity of ${title}`}
      >
        −
      </button>
      <output>{quantity}</output>
      <button
        type="button"
        disabled={quantity >= stock}
        onClick={() => changeQuantity(id, 1)}
        aria-label={`Increase quantity of ${title}`}
      >
        +
      </button>
    </div>
  );
}
