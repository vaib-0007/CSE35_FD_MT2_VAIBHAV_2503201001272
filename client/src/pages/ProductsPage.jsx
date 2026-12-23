import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { formatCategoryLabel, formatPrice, getProducts } from "../api.js";
import CategoryTabs from "../components/CategoryTabs.jsx";
import LoadError from "../components/LoadError.jsx";
import ProductCard from "../components/ProductCard.jsx";
import ProductImage from "../components/ProductImage.jsx";
import useLoad from "../useLoad.js";

const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: Low to high" },
  { value: "price-desc", label: "Price: High to low" },
  { value: "rating", label: "Top rated" },
  { value: "discount", label: "Biggest savings" },
  { value: "title", label: "Name: A–Z" },
];

export default function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const [layout, setLayout] = useState("grid");

  const query = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const sort = params.get("sort") ?? "featured";
  const requestKey = `${query}::${category}::${sort}`;

  const { data, error, loading, retry } = useLoad(
    () => getProducts({ q: query, category, sort }),
    requestKey,
    { keepPrevious: true }
  );

  function updateParam(key, value) {
    const next = new URLSearchParams(params);
    if (value && value !== "featured") next.set(key, value);
    else if (key === "sort" && value === "featured") next.delete(key);
    else next.delete(key);
    setParams(next);
  }

  function clearFilters() {
    setParams({});
  }

  if (error && !data) {
    return <LoadError message={error} onRetry={retry} />;
  }

  if (!data) {
    return (
      <div className="loading-grid" aria-busy="true">
        <p className="muted">Loading catalog from backend…</p>
        <div className="skeleton-row">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div className="skeleton-card" key={idx} />
          ))}
        </div>
      </div>
    );
  }

  const { products, categories = [] } = data;
  const totalCatalog = categories.reduce((sum, entry) => sum + entry.count, 0) || products.length;
  const spotlight =
    !query && !category && products.length > 0
      ? products.reduce((best, item) => (item.discountPercentage > best.discountPercentage ? item : best), products[0])
      : null;

  return (
    <div className="catalog-view">
      {!query && !category ? (
        <section className="hero-panel">
          <div className="hero-copy">
            <p className="eyebrow">Curated Provisions · Spring Catalog</p>
            <h1>
              Everyday goods, <em>thoughtfully</em> sorted.
            </h1>
            <p className="hero-lead">
              Browse beauty staples, signature fragrances, sculpted furniture, and pantry essentials. Every price, filter, and bag calculation is served live from the Express backend.
            </p>
            <div className="hero-stats">
              <div>
                <strong>{totalCatalog}</strong>
                <span>Products</span>
              </div>
              <div>
                <strong>{categories.length}</strong>
                <span>Categories</span>
              </div>
              <div>
                <strong>$50</strong>
                <span>Free shipping</span>
              </div>
            </div>
          </div>

          {spotlight && (
            <Link to={`/product/${spotlight.id}`} className="spotlight-card">
              <span className="spotlight-label">
                Top value · −{Math.round(spotlight.discountPercentage)}%
              </span>
              <div className="spotlight-image">
                <ProductImage src={spotlight.thumbnail} title={spotlight.title} />
              </div>
              <div className="spotlight-footer">
                <div>
                  <span className="card-eyebrow">
                    {spotlight.brand || formatCategoryLabel(spotlight.category)}
                  </span>
                  <strong>{spotlight.title}</strong>
                </div>
                <span className="spotlight-price">{formatPrice(spotlight.discountedPrice)}</span>
              </div>
            </Link>
          )}
        </section>
      ) : (
        <section className="results-banner">
          <p className="eyebrow">Filtered view</p>
          <h1>
            {query
              ? `Search results for “${query}”`
              : formatCategoryLabel(category)}
          </h1>
          <p className="muted">
            Showing {products.length} {products.length === 1 ? "item" : "items"}
            {category && query ? ` in ${formatCategoryLabel(category)}` : ""}.
          </p>
        </section>
      )}

      <section className="toolbar" aria-label="Catalog filters and sorting">
        <CategoryTabs
          categories={categories}
          totalAll={totalCatalog}
          selected={category}
          onSelect={(value) => updateParam("category", value)}
        />

        <div className="toolbar-right">
          <label className="sort-control">
            <span>Sort</span>
            <select
              value={sort}
              onChange={(event) => updateParam("sort", event.target.value)}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <div className="layout-toggle" role="group" aria-label="View mode">
            <button
              type="button"
              aria-pressed={layout === "grid"}
              onClick={() => setLayout("grid")}
              title="Grid view"
            >
              Grid
            </button>
            <button
              type="button"
              aria-pressed={layout === "list"}
              onClick={() => setLayout("list")}
              title="List view"
            >
              List
            </button>
          </div>
        </div>
      </section>

      {products.length === 0 ? (
        <div className="empty-state">
          <p className="eyebrow">No matches</p>
          <h1>Nothing matched your current filter.</h1>
          <p className="muted">
            Try another search keyword such as mascara, perfume, chair, or honey.
          </p>
          <button type="button" className="btn btn-primary" onClick={clearFilters}>
            Reset filters
          </button>
        </div>
      ) : (
        <ul
          className={layout === "list" ? "product-list" : "product-grid"}
          aria-busy={loading}
        >
          {products.map((product) => (
            <ProductCard key={product.id} product={product} layout={layout} />
          ))}
        </ul>
      )}
    </div>
  );
}
