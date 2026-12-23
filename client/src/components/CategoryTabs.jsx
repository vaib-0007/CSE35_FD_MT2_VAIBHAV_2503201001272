import { formatCategoryLabel } from "../api.js";

export default function CategoryTabs({ categories = [], totalAll = 0, selected, onSelect }) {
  return (
    <div className="category-chips" role="group" aria-label="Filter by category">
      <button
        type="button"
        className="chip"
        aria-pressed={selected === ""}
        onClick={() => onSelect("")}
      >
        <span>All goods</span>
        <span className="chip-count">{totalAll}</span>
      </button>

      {categories.map((cat) => (
        <button
          key={cat.name}
          type="button"
          className="chip"
          aria-pressed={selected === cat.name}
          onClick={() => onSelect(cat.name)}
        >
          <span>{formatCategoryLabel(cat.name)}</span>
          <span className="chip-count">{cat.count}</span>
        </button>
      ))}
    </div>
  );
}
