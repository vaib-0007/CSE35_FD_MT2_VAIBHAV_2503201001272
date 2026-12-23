const API_BASE =
  import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:4000`;

async function request(path, options = {}) {
  const { method = "GET", body } = options;
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      "Cannot reach the backend API on port 4000. Make sure the Express server is running."
    );
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message ?? `Request failed with status ${response.status}.`);
  }
  return payload;
}

export const getHealth = () => request("/health");

export function getProducts({ q = "", category = "", sort = "featured" } = {}) {
  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (category.trim()) params.set("category", category.trim());
  if (sort && sort !== "featured") params.set("sort", sort);
  const queryString = params.toString();
  return request(queryString ? `/products?${queryString}` : "/products");
}

export const getCategories = () => request("/products/categories");
export const getProduct = (id) => request(`/products/${id}`);
export const searchProducts = (q) => request(`/products/search?q=${encodeURIComponent(q)}`);

export const getCart = () => request("/cart");
export const getSummary = () => request("/cart/summary");
export const addToCart = (productId, quantity = 1) =>
  request("/cart", { method: "POST", body: { productId, quantity } });
export const updateCartItem = (id, quantity) =>
  request(`/cart/${id}`, { method: "PUT", body: { quantity } });
export const deleteCartItem = (id) => request(`/cart/${id}`, { method: "DELETE" });
export const deleteCart = () => request("/cart", { method: "DELETE" });
export const checkoutCart = () => request("/cart/checkout", { method: "POST" });

export const imageUrl = (path) => (path ? `${API_BASE}${path}` : "");

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export const formatPrice = (amount) => currencyFormatter.format(Number(amount ?? 0));

export const formatCategoryLabel = (value) =>
  String(value ?? "")
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
