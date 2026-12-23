import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

export default function SearchBar() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const urlQuery = params.get("q") ?? "";

  const [value, setValue] = useState(urlQuery);
  const inputRef = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setValue(urlQuery);
    }
  }, [urlQuery]);

  useEffect(() => () => clearTimeout(debounceRef.current), []);

  function applySearch(raw) {
    clearTimeout(debounceRef.current);
    const trimmed = raw.trim();
    const next = new URLSearchParams(params);
    if (trimmed) next.set("q", trimmed);
    else next.delete("q");
    const suffix = next.toString();
    navigate(suffix ? `/?${suffix}` : "/");
  }

  function handleChange(event) {
    const nextValue = event.target.value;
    setValue(nextValue);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => applySearch(nextValue), 260);
  }

  function handleSubmit(event) {
    event.preventDefault();
    applySearch(value);
  }

  function handleClear() {
    setValue("");
    applySearch("");
    inputRef.current?.focus();
  }

  return (
    <form className="search-form" role="search" onSubmit={handleSubmit}>
      <svg
        className="search-icon"
        viewBox="0 0 24 24"
        width="17"
        height="17"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={handleChange}
        aria-label="Search products"
        placeholder="Search by product, brand, or category…"
      />
      {value && (
        <button
          type="button"
          className="search-clear"
          onClick={handleClear}
          aria-label="Clear search"
        >
          ×
        </button>
      )}
    </form>
  );
}
