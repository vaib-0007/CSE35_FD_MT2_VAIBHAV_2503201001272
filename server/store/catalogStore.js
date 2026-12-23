import { readFileSync } from "node:fs";

const UPSTREAM_IMAGE_BASE = "https://cdn.dummyjson.com/product-images/";
const CATALOG_FILE = new URL("../data/products.json", import.meta.url);

const roundCurrency = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

function toProxyPath(remoteUrl) {
  if (!remoteUrl || typeof remoteUrl !== "string") return "";
  return remoteUrl.startsWith(UPSTREAM_IMAGE_BASE)
    ? `/images/${remoteUrl.slice(UPSTREAM_IMAGE_BASE.length)}`
    : remoteUrl;
}

const rawPayload = JSON.parse(readFileSync(CATALOG_FILE, "utf8"));
const rawProducts = Array.isArray(rawPayload.products) ? rawPayload.products : [];

const imageMap = new Map();
for (const entry of rawProducts) {
  const urls = [entry.thumbnail, ...(entry.images ?? [])];
  for (const url of urls) {
    const proxyPath = toProxyPath(url);
    if (proxyPath.startsWith("/images/")) {
      imageMap.set(proxyPath, url);
    }
  }
}

const normalizedProducts = rawProducts.map((item) => {
  const discountPct = Number(item.discountPercentage ?? 0);
  const discountedPrice = roundCurrency(item.price * (1 - discountPct / 100));
  const savings = roundCurrency(Math.max(0, item.price - discountedPrice));

  return {
    ...item,
    discountedPrice,
    savings,
    thumbnail: toProxyPath(item.thumbnail),
    images: (item.images ?? []).map(toProxyPath),
  };
});

const productById = new Map(normalizedProducts.map((item) => [item.id, item]));

export function getAllProducts() {
  return normalizedProducts;
}

export function findProductById(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id)) return null;
  return productById.get(id) ?? null;
}

export function resolveImageSource(proxyPath) {
  return imageMap.get(proxyPath) ?? null;
}

export function getCategoryCounts() {
  const counts = new Map();
  for (const product of normalizedProducts) {
    counts.set(product.category, (counts.get(product.category) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
}
