export default function Rating({ value = 0, showCount }) {
  const safeVal = Number(value ?? 0);
  const percent = Math.max(0, Math.min(100, (safeVal / 5) * 100));

  return (
    <span className="rating-meter" role="img" aria-label={`Rated ${safeVal.toFixed(1)} out of 5`}>
      <span className="rating-stars" style={{ "--fill": `${percent}%` }}>
        ★★★★★
      </span>
      <span className="rating-value">{safeVal.toFixed(1)}</span>
      {typeof showCount === "number" && (
        <span className="rating-count">({showCount})</span>
      )}
    </span>
  );
}
