import express from "express";
import cors from "cors";
import productRoutes from "./routes/products.js";
import cartRoutes from "./routes/cart.js";
import imageRoutes from "./routes/images.js";
import { getAllProducts } from "./store/catalogStore.js";
import { errorHandler, notFoundHandler, requestLogger } from "./middleware/errorHandler.js";

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());
app.use(requestLogger);

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "calder-goods-api",
    productsLoaded: getAllProducts().length,
    timestamp: new Date().toISOString(),
  });
});

app.use("/products", productRoutes);
app.use("/cart", cartRoutes);
app.use("/images", imageRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, (error) => {
  if (error) throw error;
  console.log(`Calder Goods API listening on http://localhost:${PORT}`);
});
