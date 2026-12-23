import { randomUUID } from "node:crypto";
import { findProductById } from "./catalogStore.js";

const FREE_SHIPPING_THRESHOLD = 50;
const FLAT_SHIPPING_RATE = 4.99;

const roundCurrency = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

const cartEntries = new Map();

export function hasCartItem(productId) {
  return cartEntries.has(productId);
}

export function getItemQuantity(productId) {
  return cartEntries.get(productId) ?? 0;
}

export function setItemQuantity(productId, quantity) {
  cartEntries.set(productId, quantity);
}

export function deleteCartItem(productId) {
  return cartEntries.delete(productId);
}

export function clearCartEntries() {
  cartEntries.clear();
}

export function listCartItems() {
  const items = [];
  for (const [productId, quantity] of cartEntries.entries()) {
    const product = findProductById(productId);
    if (!product) continue;

    items.push({
      id: product.id,
      title: product.title,
      brand: product.brand ?? "",
      category: product.category,
      thumbnail: product.thumbnail,
      price: product.price,
      discountedPrice: product.discountedPrice,
      discountPercentage: product.discountPercentage,
      stock: product.stock,
      quantity,
      lineSubtotal: roundCurrency(product.price * quantity),
      lineTotal: roundCurrency(product.discountedPrice * quantity),
    });
  }
  return items;
}

export function computeCartSummary(items = listCartItems()) {
  const totalProducts = items.length;
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = roundCurrency(items.reduce((sum, item) => sum + item.lineSubtotal, 0));
  const merchandiseTotal = roundCurrency(items.reduce((sum, item) => sum + item.lineTotal, 0));
  const discount = roundCurrency(Math.max(0, subtotal - merchandiseTotal));
  const shipping = merchandiseTotal === 0 || merchandiseTotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_RATE;
  const freeShippingRemaining =
    merchandiseTotal === 0 || merchandiseTotal >= FREE_SHIPPING_THRESHOLD
      ? 0
      : roundCurrency(FREE_SHIPPING_THRESHOLD - merchandiseTotal);
  const grandTotal = roundCurrency(merchandiseTotal + shipping);

  return {
    totalProducts,
    totalQuantity,
    subtotal,
    discount,
    shipping,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    freeShippingRemaining,
    total: merchandiseTotal,
    grandTotal,
  };
}

export function buildOrderReceipt() {
  const items = listCartItems();
  const summary = computeCartSummary(items);
  return {
    orderId: `CG-${randomUUID().slice(0, 8).toUpperCase()}`,
    placedAt: new Date().toISOString(),
    summary,
    items,
  };
}
