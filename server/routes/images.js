import { Router } from "express";
import { resolveImageSource } from "../store/catalogStore.js";

const router = Router();
const imageCache = new Map();

function inferContentType(response, proxyPath) {
  const upstreamType = response.headers.get("content-type");
  if (upstreamType && upstreamType.startsWith("image/")) {
    return upstreamType;
  }
  const lower = proxyPath.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  return "image/webp";
}

async function fetchAsset(sourceUrl, proxyPath) {
  const response = await fetch(sourceUrl, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) {
    throw new Error(`Upstream returned HTTP ${response.status}`);
  }
  return {
    contentType: inferContentType(response, proxyPath),
    body: Buffer.from(await response.arrayBuffer()),
  };
}

// GET /images/:category/:slug/:file
router.get("/*path", async (req, res) => {
  const rawParam = req.params.path;
  const suffix = Array.isArray(rawParam) ? rawParam.join("/") : String(rawParam ?? "");
  const proxyPath = `/images/${suffix}`;
  const sourceUrl = resolveImageSource(proxyPath);

  if (!sourceUrl) {
    return res.status(404).json({ error: "Not Found", message: "Image asset not found." });
  }

  if (!imageCache.has(proxyPath)) {
    imageCache.set(proxyPath, fetchAsset(sourceUrl, proxyPath));
  }

  try {
    const asset = await imageCache.get(proxyPath);
    res
      .type(asset.contentType)
      .set("Cache-Control", "public, max-age=86400")
      .send(asset.body);
  } catch {
    imageCache.delete(proxyPath);
    res.status(502).json({ error: "Bad Gateway", message: "Unable to load image asset right now." });
  }
});

export default router;
