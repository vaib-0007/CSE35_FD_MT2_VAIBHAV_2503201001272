import { HttpError } from "../middleware/errorHandler.js";
import { findProductById } from "../store/catalogStore.js";
import {
  buildOrderReceipt,
  clearCartEntries,
  computeCartSummary,
  deleteCartItem,
  getItemQuantity,
  hasCartItem,
  listCartItems,
  setItemQuantity,
} from "../store/cartStore.js";

function assertValidQuantity(product, quantity) {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new HttpError(400, "Quantity must be a whole number of at least 1.");
  }
  if (quantity > product.stock) {
    throw new HttpError(400, `Only ${product.stock} unit${product.stock === 1 ? "" : "s"} of ${product.title} available.`);
  }
}

export function getCartSnapshot() {
  const items = listCartItems();
  return {
    items,
    summary: computeCartSummary(items),
  };
}

export function getCartSummary() {
  return computeCartSummary(listCartItems());
}

export function addProductToCart(productId, rawQuantity = 1) {
  const product = findProductById(productId);
  if (!product) {
    throw new HttpError(404, "Product not found.");
  }

  const quantity = Number(rawQuantity);
  assertValidQuantity(product, quantity);

  const updatedQuantity = getItemQuantity(product.id) + quantity;
  assertValidQuantity(product, updatedQuantity);

  setItemQuantity(product.id, updatedQuantity);
  return getCartSnapshot();
}

export function updateCartEntry(rawId, rawQuantity) {
  const productId = Number(rawId);
  if (!Number.isInteger(productId) || !hasCartItem(productId)) {
    throw new HttpError(404, "Item is not in the cart.");
  }

  const product = findProductById(productId);
  const quantity = Number(rawQuantity);
  assertValidQuantity(product, quantity);

  setItemQuantity(productId, quantity);
  return getCartSnapshot();
}

export function removeCartEntry(rawId) {
  const productId = Number(rawId);
  if (!Number.isInteger(productId) || !deleteCartItem(productId)) {
    throw new HttpError(404, "Item is not in the cart.");
  }
  return getCartSnapshot();
}

export function emptyCart() {
  clearCartEntries();
  return {
    items: [],
    summary: computeCartSummary([]),
  };
}

export function completeDemoCheckout() {
  const current = listCartItems();
  if (current.length === 0) {
    throw new HttpError(400, "Cannot place an order with an empty cart.");
  }
  const receipt = buildOrderReceipt();
  clearCartEntries();
  return receipt;
}
