import { createContext, useContext, useEffect, useRef, useState } from "react";
import * as api from "../api.js";

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const EMPTY_SUMMARY = {
  totalProducts: 0,
  totalQuantity: 0,
  subtotal: 0,
  discount: 0,
  shipping: 0,
  freeShippingThreshold: 50,
  freeShippingRemaining: 0,
  total: 0,
  grandTotal: 0,
};

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [apiStatus, setApiStatus] = useState({ state: "checking", productsLoaded: 0 });

  const latestItems = useRef([]);
  const queue = useRef(Promise.resolve());
  const toastTimer = useRef(null);

  function showNotice(type, message) {
    clearTimeout(toastTimer.current);
    setNotice({ type, message });
    toastTimer.current = setTimeout(() => setNotice(null), 3600);
  }

  function applySnapshot(snapshot) {
    const nextItems = snapshot?.items ?? [];
    const nextSummary = snapshot?.summary ?? EMPTY_SUMMARY;
    latestItems.current = nextItems;
    setItems(nextItems);
    setSummary(nextSummary);
  }

  async function refresh() {
    const snapshot = await api.getCart();
    applySnapshot(snapshot);
  }

  function enqueue(action, successMessage) {
    queue.current = queue.current.then(async () => {
      try {
        const result = await action();
        if (result && Array.isArray(result.items) && result.summary) {
          applySnapshot(result);
        } else {
          await refresh();
        }
        setError("");
        setApiStatus((prev) => ({ ...prev, state: "online" }));
        if (successMessage) showNotice("success", successMessage);
        return true;
      } catch (err) {
        setError(err.message);
        showNotice("error", err.message);
        return false;
      }
    });
    return queue.current;
  }

  useEffect(() => {
    let active = true;

    api
      .getHealth()
      .then((health) => {
        if (active) {
          setApiStatus({
            state: health.status === "ok" ? "online" : "offline",
            productsLoaded: health.productsLoaded ?? 0,
          });
        }
      })
      .catch(() => {
        if (active) {
          setApiStatus({ state: "offline", productsLoaded: 0 });
        }
      });

    enqueue(async () => api.getCart()).then(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      clearTimeout(toastTimer.current);
    };
  }, []);

  const addItem = (id, quantity = 1) =>
    enqueue(
      () => api.addToCart(id, quantity),
      quantity > 1 ? `Added ${quantity} items to your bag.` : "Added to your bag."
    );

  const removeItem = (id) =>
    enqueue(() => api.deleteCartItem(id), "Removed item from your bag.");

  const clearCart = () =>
    enqueue(() => api.deleteCart(), "Your bag is now empty.");

  const changeQuantity = (id, delta) =>
    enqueue(async () => {
      const existing = latestItems.current.find((item) => item.id === id);
      if (!existing) return api.getCart();
      const nextQty = existing.quantity + delta;
      if (nextQty < 1) {
        return api.deleteCartItem(id);
      }
      return api.updateCartItem(id, nextQty);
    });

  async function placeOrder() {
    let receipt = null;
    const ok = await enqueue(async () => {
      receipt = await api.checkoutCart();
      return { items: [], summary: EMPTY_SUMMARY };
    }, "Demo order confirmed.");
    return ok ? receipt : null;
  }

  const value = {
    items,
    summary,
    loading,
    error,
    notice,
    apiStatus,
    dismissNotice: () => setNotice(null),
    reload: () => enqueue(() => api.getCart()),
    addItem,
    removeItem,
    clearCart,
    changeQuantity,
    placeOrder,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
