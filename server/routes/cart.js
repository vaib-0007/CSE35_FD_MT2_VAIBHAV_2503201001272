import { Router } from "express";
import {
  addProductToCart,
  completeDemoCheckout,
  emptyCart,
  getCartSnapshot,
  getCartSummary,
  removeCartEntry,
  updateCartEntry,
} from "../services/cartService.js";

const router = Router();

// GET /cart
router.get("/", (_req, res) => {
  res.json(getCartSnapshot());
});

// GET /cart/summary
router.get("/summary", (_req, res) => {
  res.json(getCartSummary());
});

// POST /cart   { productId, quantity }
router.post("/", (req, res) => {
  const { productId, quantity = 1 } = req.body ?? {};
  res.status(201).json(addProductToCart(productId, quantity));
});

// POST /cart/checkout
router.post("/checkout", (_req, res) => {
  res.status(201).json(completeDemoCheckout());
});

// PUT /cart/:id   { quantity }
router.put("/:id", (req, res) => {
  res.json(updateCartEntry(req.params.id, req.body?.quantity));
});

// DELETE /cart
router.delete("/", (_req, res) => {
  res.json(emptyCart());
});

// DELETE /cart/:id
router.delete("/:id", (req, res) => {
  res.json(removeCartEntry(req.params.id));
});

export default router;
