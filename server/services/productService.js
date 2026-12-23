import { HttpError } from "../middleware/errorHandler.js";
import { findProductById, getAllProducts, getCategoryCounts } from "../store/catalogStore.js";

const SORTERS = {
  featured: (a, b) => a.id - b.id,
  "price-asc": (a, b) => a.discountedPrice - b.discountedPrice,
  "price-desc": (a, b) => b.discountedPrice - a.discountedPrice,
  rating: (a, b) => b.rating - a.rating,
  discount: (a, b) => b.discountPercentage - a.discountPercentage,
  title: (a, b) => a.title.localeCompare(b.title),
};

function matchesSearchQuery(product, terms) {
  if (terms.length === 0) return true;
  const haystack = [
    product.title,
    product.description,
    product.category,
    product.brand ?? "",
    product.sku ?? "",
    ...(product.tags ?? []),
  ]
    .join(" ")
    .toLowerCase();

  return terms.every((term) => haystack.includes(term));
}

export function queryCatalog({ q = "", category = "", sort = "featured" } = {}) {
  const searchTerms = String(q).trim().toLowerCase().split(/\s+/).filter(Boolean);
  const selectedCategory = String(category).trim().toLowerCase();
  const comparator = SORTERS[sort] ?? SORTERS.featured;

  const filtered = getAllProducts()
    .filter((product) => {
      const categoryOk = !selectedCategory || product.category.toLowerCase() === selectedCategory;
      return categoryOk && matchesSearchQuery(product, searchTerms);
    })
    .slice()
    .sort(comparator);

  return {
    products: filtered,
    total: filtered.length,
    categories: getCategoryCounts(),
    appliedFilters: {
      q: String(q).trim(),
      category: selectedCategory,
      sort: SORTERS[sort] ? sort : "featured",
    },
  };
}

export function getProductDetail(id) {
  const product = findProductById(id);
  if (!product) {
    throw new HttpError(404, "Product not found.");
  }
  return product;
}

export function listCategories() {
  return getCategoryCounts();
}
