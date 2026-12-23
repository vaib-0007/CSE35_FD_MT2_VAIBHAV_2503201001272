import { useState } from "react";
import { imageUrl } from "../api.js";

export default function ProductImage({ src, title }) {
  const [failedSrc, setFailedSrc] = useState(null);

  if (!src || failedSrc === src) {
    return (
      <span className="image-fallback" aria-label={title}>
        <span className="fallback-initial">{(title || "?").charAt(0).toUpperCase()}</span>
        <span className="fallback-label">{title}</span>
      </span>
    );
  }

  return (
    <img
      src={imageUrl(src)}
      alt={title}
      loading="lazy"
      onError={() => setFailedSrc(src)}
    />
  );
}
