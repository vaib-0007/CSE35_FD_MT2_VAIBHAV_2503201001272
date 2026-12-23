import { Router } from "express";
import { getProductDetail, listCategories, queryCatalog } from "../services/productService.js";

const router = Router();

// GET /products?q=...&category=...&sort=...
router.get("/", (req, res) => {
  const { q = "", category = "", sort = "featured" } = req.query;
  res.json(queryCatalog({ q, category, sort }));
});

// GET /products/categories
router.get("/categories", (_req, res) => {
  const categories = listCategories();
  res.json({ categories, total: categories.length });
});

// GET /products/search?q=...
// Registered before "/:id" so Express does not treat "search" as an id parameter.
router.get("/search", (req, res) => {
  const { q = "", category = "", sort = "featured" } = req.query;
  res.json(queryCatalog({ q, category, sort }));
});

// GET /products/:id
router.get("/:id", (req, res) => {
  res.json(getProductDetail(req.params.id));
});

export default router;
