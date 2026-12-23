import { useCart } from "../context/CartContext.jsx";

export default function Notice() {
  const { notice, dismissNotice } = useCart();
  if (!notice) return null;

  return (
    <div
      className={`toast toast-${notice.type}`}
      role={notice.type === "error" ? "alert" : "status"}
    >
      <span className="toast-dot" aria-hidden="true" />
      <p>{notice.message}</p>
      <button type="button" onClick={dismissNotice} aria-label="Dismiss notification">
        Close
      </button>
    </div>
  );
}
