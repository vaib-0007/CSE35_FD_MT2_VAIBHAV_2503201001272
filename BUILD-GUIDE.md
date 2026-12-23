# Shopping cart: step-by-step build guide

React frontend, Express backend, and your product JSON as the database.

## Run the finished project

You need Node.js 20.19 or newer, or 22.12 or newer (`node -v` shows yours). Open two terminals in the `shopping-cart` folder.

```bash
# Terminal 1: backend, http://localhost:4000
cd server
npm install
npm run dev
```

```bash
# Terminal 2: frontend, http://localhost:5173
cd client
npm install
npm run dev
```

Open http://localhost:5173. The rest of this guide builds the same project from an empty folder.

## How the parts fit together

```text
Browser (React, port 5173)
   |  fetch: products, cart, summary, images
   v
Express (port 4000)
   |-- data/products.json   your 30 products
   |-- cart                 kept in memory
   '-- /images              fetches pictures from the DummyJSON image site
```

React never calls DummyJSON. Even the product pictures go through Express.

```text
shopping-cart/
  server/
    server.js            starts Express and connects the routes
    data/products.json   your data
    data/db.js           reads the data, holds the cart
    routes/              products.js, cart.js, images.js
  client/
    src/api.js           every request to Express
    src/useLoad.js       loading and error handling for pages
    src/context/         CartContext.jsx, the shared cart
    src/components/      the building blocks
    src/pages/           ProductsPage, ProductPage, CartPage
```

# Part 1: Express backend

## Step 1. Create the server project

```bash
mkdir shopping-cart
cd shopping-cart
mkdir server
cd server
npm init -y
npm install express cors
mkdir data routes
```

Replace `package.json` with this. `"type": "module"` lets you use `import`, and `npm run dev` restarts the server when you save a file.

**`server/package.json`**

```json
{
  "name": "shopping-cart-server",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "node server.js",
    "dev": "node --watch server.js"
  },
  "dependencies": {
    "cors": "^2.8.6",
    "express": "^5.3.0"
  }
}
```

## Step 2. Add your data

Save the JSON you were given as `server/data/products.json`. It is already in the zip.

Then create `db.js`. It reads the file once, adds a `discountedPrice` to each product, and points image addresses at Express. The cart is a `Map` of product id to quantity.

**`server/data/db.js`**

```js
// The "database": products come from products.json, the cart lives in memory.
import { readFileSync } from "node:fs";

const CDN = "https://cdn.dummyjson.com/product-images/";
const file = new URL("./products.json", import.meta.url);
const raw = JSON.parse(readFileSync(file, "utf8")).products;

// "https://cdn.dummyjson.com/product-images/beauty/x/1.webp" -> "/images/beauty/x/1.webp"
// The browser then asks Express for images, never the CDN.
const toLocalImage = (url) => url.replace(CDN, "/images/");

// Local path -> original address. Used by routes/images.js.
export const imageSources = new Map(
  raw.flatMap((p) => [p.thumbnail, ...p.images]).map((url) => [toLocalImage(url), url])
);

export const products = raw.map((p) => ({
  ...p,
  // Price after the discount, rounded to a whole cent.
  discountedPrice: Math.round(p.price * (100 - p.discountPercentage)) / 100,
  thumbnail: toLocalImage(p.thumbnail),
  images: p.images.map(toLocalImage),
}));

export const findProduct = (id) => products.find((p) => p.id === Number(id));

// The cart: product id -> quantity
export const cart = new Map();
```

## Step 3. Product routes

Order matters: `/search` has to come before `/:id`, or Express would read the word "search" as an id.

**`server/routes/products.js`**

```js
import { Router } from "express";
import { products, findProduct } from "../data/db.js";

const router = Router();

// GET /products
router.get("/", (req, res) => {
  res.json({ products, total: products.length });
});

// GET /products/search?q=phone
// This must come before "/:id", or Express would treat "search" as an id.
router.get("/search", (req, res) => {
  const words = String(req.query.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);

  const matches = products.filter((p) => {
    const text = [p.title, p.description, p.category, p.brand, ...p.tags].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });

  res.json({ products: matches, total: matches.length });
});

// GET /products/:id
router.get("/:id", (req, res) => {
  const product = findProduct(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found." });
  res.json(product);
});

export default router;
```

## Step 4. Cart routes

The `:id` in `/cart/:id` is the product id. The server checks every quantity against stock, so a wrong request can't put the cart in a bad state. All totals are worked out here, not in React.

**`server/routes/cart.js`**

```js
import { Router } from "express";
import { cart, findProduct } from "../data/db.js";

const router = Router();

const money = (amount) => Math.round(amount * 100) / 100;

function getItems() {
  return [...cart].map(([id, quantity]) => {
    const { title, thumbnail, price, discountedPrice, stock } = findProduct(id);
    return {
      id, title, thumbnail, price, discountedPrice, stock, quantity,
      lineTotal: money(discountedPrice * quantity),
    };
  });
}

// Returns an error message, or null when the quantity is fine.
function checkQuantity(product, quantity) {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return "Quantity must be a whole number of 1 or more.";
  }
  if (quantity > product.stock) {
    return `Only ${product.stock} of ${product.title} in stock.`;
  }
  return null;
}

// GET /cart
router.get("/", (req, res) => {
  res.json({ items: getItems() });
});

// GET /cart/summary
router.get("/summary", (req, res) => {
  const items = getItems();
  const subtotal = money(items.reduce((sum, i) => sum + i.price * i.quantity, 0));
  const total = money(items.reduce((sum, i) => sum + i.lineTotal, 0));

  res.json({
    totalProducts: items.length,
    totalQuantity: items.reduce((sum, i) => sum + i.quantity, 0),
    subtotal,
    discount: money(subtotal - total),
    total,
  });
});

// POST /cart   body: { "productId": 1, "quantity": 2 }
router.post("/", (req, res) => {
  const { productId, quantity = 1 } = req.body ?? {};
  const product = findProduct(productId);
  if (!product) return res.status(404).json({ message: "Product not found." });

  // Check the amount being added, then the new total for this product.
  const newQuantity = (cart.get(product.id) ?? 0) + quantity;
  const error = checkQuantity(product, quantity) ?? checkQuantity(product, newQuantity);
  if (error) return res.status(400).json({ message: error });

  cart.set(product.id, newQuantity);
  res.status(201).json({ items: getItems() });
});

// PUT /cart/:id   body: { "quantity": 3 }
router.put("/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!cart.has(id)) return res.status(404).json({ message: "That item is not in the cart." });

  const quantity = req.body?.quantity;
  const error = checkQuantity(findProduct(id), quantity);
  if (error) return res.status(400).json({ message: error });

  cart.set(id, quantity);
  res.json({ items: getItems() });
});

// DELETE /cart   (empties the whole cart)
router.delete("/", (req, res) => {
  cart.clear();
  res.json({ items: [] });
});

// DELETE /cart/:id
router.delete("/:id", (req, res) => {
  if (!cart.delete(Number(req.params.id))) {
    return res.status(404).json({ message: "That item is not in the cart." });
  }
  res.json({ items: getItems() });
});

export default router;
```

## Step 5. Image route

This downloads a picture the first time it is asked for and then keeps it in memory. It only serves pictures listed in your data.

**`server/routes/images.js`**

```js
// Fetches product images for the browser, so React only ever talks to Express.
import { Router } from "express";
import { imageSources } from "../data/db.js";

const router = Router();
const cache = new Map(); // path -> promise of the image bytes

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Image source answered ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

// GET /images/beauty/red-lipstick/1.webp
router.get("/*path", async (req, res) => {
  const path = `/images/${req.params.path.join("/")}`;
  const source = imageSources.get(path);
  if (!source) return res.status(404).json({ message: "Image not found." });

  if (!cache.has(path)) cache.set(path, download(source));

  try {
    const image = await cache.get(path);
    res.type("webp").set("Cache-Control", "public, max-age=86400").send(image);
  } catch {
    cache.delete(path); // try again next time
    res.status(502).json({ message: "Could not load the image." });
  }
});

export default router;
```

## Step 6. Start the server

**`server/server.js`**

```js
import express from "express";
import cors from "cors";
import productRoutes from "./routes/products.js";
import cartRoutes from "./routes/cart.js";
import imageRoutes from "./routes/images.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors()); // lets the React app on port 5173 call this server
app.use(express.json()); // turns JSON request bodies into req.body

app.use("/products", productRoutes);
app.use("/cart", cartRoutes);
app.use("/images", imageRoutes);

app.use((req, res) => {
  res.status(404).json({ message: `No route for ${req.method} ${req.path}` });
});

// Express knows this is the error handler because it has four parameters.
app.use((err, req, res, next) => {
  const status = err.status ?? 500;
  if (status === 500) console.error(err);
  res.status(status).json({ message: status === 500 ? "Something went wrong on the server." : err.message });
});

app.listen(PORT, (error) => {
  if (error) throw error;
  console.log(`Server running at http://localhost:${PORT}`);
});
```

```bash
npm run dev
```

## Step 7. Try the API

Open the GET addresses in a browser. Use Postman or curl for the others.

| Method | Address | What it does | Body |
|---|---|---|---|
| GET | `/products` | All products | |
| GET | `/products/1` | One product | |
| GET | `/products/search?q=lipstick` | Search | |
| POST | `/cart` | Add an item | `{"productId": 1, "quantity": 2}` |
| GET | `/cart` | Show the cart | |
| GET | `/cart/summary` | Totals | |
| PUT | `/cart/1` | Set the quantity | `{"quantity": 5}` |
| DELETE | `/cart/1` | Delete one item | |
| DELETE | `/cart` | Delete the whole cart | |

```bash
curl -X POST http://localhost:4000/cart -H "Content-Type: application/json" -d '{"productId":1,"quantity":2}'
curl http://localhost:4000/cart/summary
```

On Windows, run the POST in Git Bash or Postman, because Command Prompt handles the quotes differently.

Wrong requests get a `400` or `404` with a message, for example `Only 3 of Green Chili Pepper in stock.`

# Part 2: React frontend

## Step 8. Create the React project

Leave the server running and open a second terminal in `shopping-cart`.

```bash
npm create vite@latest client -- --template react
```

If it offers to install and start now, choose No. Then:

```bash
cd client
npm install
npm install react-router-dom @fontsource-variable/archivo
```

Delete `src/App.css` and the `src/assets` folder. Create three folders inside `src`: `components`, `context` and `pages`. Replace the page shell and icon:

**`client/index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Aisle Four</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

**`client/public/favicon.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#43173f"/><path d="M5 11h22l-3 14H8z" fill="#ffd21f"/><path d="M11 11a5 5 0 0 1 10 0" fill="none" stroke="#ffd21f" stroke-width="2.5"/></svg>
```

## Step 9. One file for all requests

Every call to the backend lives here, so there is one place to check that React only talks to Express.

**`client/src/api.js`**

```js
// Every request the app makes goes through this file, and only to Express.
const API_URL = import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:4000`;

async function request(path, method = "GET", body) {
  let response;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Check that it is running on port 4000, then try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message ?? `The server answered with error ${response.status}.`);
  return data;
}

export const getProducts = () => request("/products");
export const getProduct = (id) => request(`/products/${id}`);
export const searchProducts = (q) => request(`/products/search?q=${encodeURIComponent(q)}`);

export const getCart = () => request("/cart");
export const getSummary = () => request("/cart/summary");
export const addToCart = (productId, quantity) => request("/cart", "POST", { productId, quantity });
export const updateCartItem = (id, quantity) => request(`/cart/${id}`, "PUT", { quantity });
export const deleteCartItem = (id) => request(`/cart/${id}`, "DELETE");
export const deleteCart = () => request("/cart", "DELETE");

export const imageUrl = (path) => API_URL + path;

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const formatPrice = (amount) => dollars.format(amount);
```

## Step 10. Share the cart

The header, product cards and cart page all need the cart. React context gives them the same copy. After each change it asks Express for `/cart` and `/cart/summary` again.

**`client/src/context/CartContext.jsx`**

```jsx
// Shares the cart with every component. Express holds the real cart;
// after each change we ask the server again, so the screen always matches it.
import { createContext, useContext, useEffect, useRef, useState } from "react";
import * as api from "../api.js";

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const emptySummary = { totalProducts: 0, totalQuantity: 0, subtotal: 0, discount: 0, total: 0 };

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(emptySummary);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const latestItems = useRef([]);
  const queue = useRef(Promise.resolve());

  async function refresh() {
    const [cart, newSummary] = await Promise.all([api.getCart(), api.getSummary()]);
    latestItems.current = cart.items;
    setItems(cart.items);
    setSummary(newSummary);
  }

  // Runs changes one after another, so fast clicks are never lost or mixed up.
  // Resolves to true when the change worked.
  function run(action) {
    queue.current = queue.current.then(async () => {
      try {
        await action();
        await refresh();
        setError("");
        return true;
      } catch (err) {
        setError(err.message);
        return false;
      }
    });
    return queue.current;
  }

  useEffect(() => {
    run(async () => {}).then(() => setLoading(false));
  }, []);

  const addItem = (id) => run(() => api.addToCart(id, 1));
  const removeItem = (id) => run(() => api.deleteCartItem(id));
  const clearCart = () => run(() => api.deleteCart());

  // change is +1 or -1. Going below 1 removes the item.
  const changeQuantity = (id, change) =>
    run(async () => {
      const item = latestItems.current.find((i) => i.id === id);
      if (!item) return;
      const quantity = item.quantity + change;
      if (quantity < 1) await api.deleteCartItem(id);
      else await api.updateCartItem(id, quantity);
    });

  const value = {
    items, summary, loading, error,
    dismissError: () => setError(""),
    reload: () => run(async () => {}),
    addItem, removeItem, clearCart, changeQuantity,
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
```

## Step 11. Loading helper

**`client/src/useLoad.js`**

```js
// Loads data and tracks the loading and error states, so pages don't repeat it.
import { useEffect, useState } from "react";

export default function useLoad(load, key) {
  const [result, setResult] = useState({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false; // ignore slow answers to an old request
    load()
      .then((data) => !ignore && setResult({ key, data }))
      .catch((err) => !ignore && setResult({ key, error: err.message }));
    return () => {
      ignore = true;
    };
  }, [key, attempt]);

  return { ...result, loading: result.key !== key, retry: () => setAttempt((n) => n + 1) };
}
```

## Step 12. Add the components

Put each of these in `src/components`.

Header and search:

**`client/src/components/Header.jsx`**

```jsx
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import SearchBar from "./SearchBar.jsx";

export default function Header() {
  const { summary } = useCart();
  const count = summary.totalQuantity;

  return (
    <header className="header">
      <div className="header-inner">
        <Link to="/" className="logo">Aisle Four</Link>
        <SearchBar />
        <Link to="/cart" className="cart-link" aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 9h18l-2.5 11h-13z M8 9a4 4 0 0 1 8 0" />
          </svg>
          Cart
          <span className="cart-count">{count}</span>
        </Link>
      </div>
    </header>
  );
}
```

**`client/src/components/SearchBar.jsx`**

```jsx
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

export default function SearchBar() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const query = params.get("q") ?? "";

  const [text, setText] = useState(query);
  const input = useRef(null);
  const timer = useRef(null);

  // When the address changes some other way (the logo, the Back button), follow it.
  useEffect(() => {
    if (document.activeElement !== input.current) setText(query);
  }, [query]);

  function search(value) {
    clearTimeout(timer.current);
    const q = value.trim();
    navigate(q ? `/?q=${encodeURIComponent(q)}` : "/");
  }

  function handleChange(event) {
    const value = event.target.value;
    setText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => search(value), 300); // wait for a pause in typing
  }

  function handleSubmit(event) {
    event.preventDefault();
    search(text);
  }

  return (
    <form className="search" role="search" onSubmit={handleSubmit}>
      <input
        ref={input}
        type="search"
        aria-label="Search products"
        placeholder="Search products"
        value={text}
        onChange={handleChange}
      />
    </form>
  );
}
```

Product display:

**`client/src/components/ProductCard.jsx`**

```jsx
import { Link } from "react-router-dom";
import CartControl from "./CartControl.jsx";
import PriceTicket from "./PriceTicket.jsx";
import ProductImage from "./ProductImage.jsx";
import Rating from "./Rating.jsx";

export default function ProductCard({ product }) {
  return (
    <li className="card">
      <div className="card-display">
        <ProductImage src={product.thumbnail} title={product.title} />
      </div>
      <div className="shelf">
        <PriceTicket product={product} />
      </div>
      <div className="card-body">
        <h2 className="card-title">
          <Link to={`/product/${product.id}`}>{product.title}</Link>
        </h2>
        <Rating value={product.rating} />
        {product.availabilityStatus === "Low Stock" && <p className="low-stock">Only {product.stock} left</p>}
        <CartControl product={product} />
      </div>
    </li>
  );
}
```

**`client/src/components/PriceTicket.jsx`**

```jsx
import { formatPrice } from "../api.js";

export default function PriceTicket({ product, large = false }) {
  const { price, discountedPrice } = product;
  return (
    <p className={large ? "ticket ticket-large" : "ticket"}>
      <span className="ticket-price">{formatPrice(discountedPrice)}</span>
      {discountedPrice < price && (
        <span className="ticket-was">
          was <s>{formatPrice(price)}</s>
        </span>
      )}
    </p>
  );
}
```

**`client/src/components/ProductImage.jsx`**

```jsx
import { useState } from "react";
import { imageUrl } from "../api.js";

export default function ProductImage({ src, title }) {
  const [failedSrc, setFailedSrc] = useState(null);

  // No picture? Show the product name instead of a broken image icon.
  if (failedSrc === src) return <span className="no-image">{title}</span>;

  return <img src={imageUrl(src)} alt={title} loading="lazy" onError={() => setFailedSrc(src)} />;
}
```

**`client/src/components/Rating.jsx`**

```jsx
export default function Rating({ value }) {
  return (
    <p className="rating" role="img" aria-label={`Rated ${value} out of 5`}>
      <span className="stars" style={{ "--fill": `${(value / 5) * 100}%` }}>★★★★★</span>
      <span>{value.toFixed(1)}</span>
    </p>
  );
}
```

**`client/src/components/CategoryTabs.jsx`**

```jsx
export default function CategoryTabs({ products, selected, onSelect }) {
  const categories = [...new Set(products.map((p) => p.category))];
  const countIn = (category) => products.filter((p) => p.category === category).length;

  const tab = (value, label, count) => (
    <button key={value} type="button" className="tab" aria-pressed={selected === value} onClick={() => onSelect(value)}>
      {label} <span className="tab-count">{count}</span>
    </button>
  );

  return (
    <div className="tabs" role="group" aria-label="Filter by category">
      {tab("", "Everything", products.length)}
      {categories.map((c) => tab(c, c, countIn(c)))}
    </div>
  );
}
```

Cart controls. `CartControl` shows "Add to cart" first, then turns into the quantity stepper:

**`client/src/components/CartControl.jsx`**

```jsx
// "Add to cart" until the product is in the cart, then a quantity stepper.
import { useCart } from "../context/CartContext.jsx";
import QuantityStepper from "./QuantityStepper.jsx";

export default function CartControl({ product }) {
  const { items, addItem } = useCart();
  const item = items.find((i) => i.id === product.id);

  if (item) return <QuantityStepper item={item} />;

  return (
    <button type="button" className="button" onClick={() => addItem(product.id)} aria-label={`Add ${product.title} to cart`}>
      Add to cart
    </button>
  );
}
```

**`client/src/components/QuantityStepper.jsx`**

```jsx
import { useCart } from "../context/CartContext.jsx";

export default function QuantityStepper({ item }) {
  const { changeQuantity } = useCart();
  const { id, title, quantity, stock } = item;

  return (
    <div className="stepper" role="group" aria-label={`Quantity of ${title}`}>
      <button
        type="button"
        onClick={() => changeQuantity(id, -1)}
        aria-label={quantity === 1 ? `Remove ${title} from cart` : `One less ${title}`}
      >
        −
      </button>
      <output>{quantity}</output>
      <button
        type="button"
        onClick={() => changeQuantity(id, 1)}
        disabled={quantity >= stock}
        title={quantity >= stock ? `Only ${stock} in stock` : undefined}
        aria-label={`One more ${title}`}
      >
        +
      </button>
    </div>
  );
}
```

**`client/src/components/CartItem.jsx`**

```jsx
import { Link } from "react-router-dom";
import { formatPrice } from "../api.js";
import { useCart } from "../context/CartContext.jsx";
import ProductImage from "./ProductImage.jsx";
import QuantityStepper from "./QuantityStepper.jsx";

export default function CartItem({ item }) {
  const { removeItem } = useCart();

  return (
    <li className="cart-item">
      <div className="cart-item-image">
        <ProductImage src={item.thumbnail} title={item.title} />
      </div>
      <div className="cart-item-info">
        <h2 className="card-title">
          <Link to={`/product/${item.id}`}>{item.title}</Link>
        </h2>
        <p className="muted">{formatPrice(item.discountedPrice)} each</p>
        {item.quantity >= item.stock && <p className="low-stock">That's all {item.stock} in stock</p>}
      </div>
      <strong className="cart-item-total">{formatPrice(item.lineTotal)}</strong>
      <div className="cart-item-actions">
        <QuantityStepper item={item} />
        <button type="button" className="link-button" onClick={() => removeItem(item.id)} aria-label={`Remove ${item.title}`}>
          Remove
        </button>
      </div>
    </li>
  );
}
```

**`client/src/components/CartSummary.jsx`**

```jsx
import { formatPrice } from "../api.js";

export default function CartSummary({ summary, onPlaceOrder }) {
  return (
    <section className="summary" aria-labelledby="summary-title">
      <h2 id="summary-title">Summary</h2>
      <dl>
        <div>
          <dt>Products</dt>
          <dd>{summary.totalProducts}</dd>
        </div>
        <div>
          <dt>Items</dt>
          <dd>{summary.totalQuantity}</dd>
        </div>
        <div>
          <dt>Subtotal</dt>
          <dd>{formatPrice(summary.subtotal)}</dd>
        </div>
        <div>
          <dt>Discount</dt>
          <dd>−{formatPrice(summary.discount)}</dd>
        </div>
        <div className="summary-total">
          <dt>Total</dt>
          <dd>{formatPrice(summary.total)}</dd>
        </div>
      </dl>
      <button type="button" className="button button-wide" onClick={onPlaceOrder}>
        Place demo order
      </button>
      <p className="muted">This is a prototype. No payment is taken.</p>
    </section>
  );
}
```

Messages:

**`client/src/components/Notice.jsx`**

```jsx
// Shows cart errors, such as "Only 3 left in stock", at the bottom of the screen.
import { useCart } from "../context/CartContext.jsx";

export default function Notice() {
  const { error, dismissError } = useCart();
  return (
    <div role="alert">
      {error && (
        <div className="notice">
          <p>{error}</p>
          <button type="button" onClick={dismissError}>Dismiss</button>
        </div>
      )}
    </div>
  );
}
```

**`client/src/components/LoadError.jsx`**

```jsx
export default function LoadError({ message, onRetry }) {
  return (
    <div className="message" role="alert">
      <h1>This page didn't load</h1>
      <p>{message}</p>
      <button type="button" className="button" onClick={onRetry}>Try again</button>
    </div>
  );
}
```

## Step 13. Add the pages

**`client/src/pages/ProductsPage.jsx`**

```jsx
import { Link, useSearchParams } from "react-router-dom";
import { getProducts, searchProducts } from "../api.js";
import CategoryTabs from "../components/CategoryTabs.jsx";
import LoadError from "../components/LoadError.jsx";
import ProductCard from "../components/ProductCard.jsx";
import useLoad from "../useLoad.js";

export default function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const category = params.get("category") ?? "";

  const { data, error, loading, retry } = useLoad(
    () => (query ? searchProducts(query) : getProducts()),
    query
  );

  if (error) return <LoadError message={error} onRetry={retry} />;
  if (!data) return <p className="muted">Loading products…</p>;

  const { products } = data;

  if (products.length === 0) {
    return (
      <div className="message">
        <h1>No products match “{query}”</h1>
        <p>Check the spelling, or try a type of product such as lipstick, sofa or fruits.</p>
        <Link to="/" className="button">Show all products</Link>
      </div>
    );
  }

  function selectCategory(value) {
    const next = new URLSearchParams(params);
    if (value) next.set("category", value);
    else next.delete("category");
    setParams(next);
  }

  const visible = category ? products.filter((p) => p.category === category) : products;

  return (
    <>
      <h1 className="page-title">{query ? `Results for “${query}”` : "All products"}</h1>
      <CategoryTabs products={products} selected={category} onSelect={selectCategory} />
      <ul className="products" aria-busy={loading}>
        {visible.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </ul>
    </>
  );
}
```

**`client/src/pages/ProductPage.jsx`**

```jsx
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getProduct } from "../api.js";
import CartControl from "../components/CartControl.jsx";
import LoadError from "../components/LoadError.jsx";
import PriceTicket from "../components/PriceTicket.jsx";
import ProductImage from "../components/ProductImage.jsx";
import Rating from "../components/Rating.jsx";
import useLoad from "../useLoad.js";

export default function ProductPage() {
  const { id } = useParams();
  const [selected, setSelected] = useState(0);
  const { data: product, error, retry } = useLoad(() => getProduct(id), id);

  if (error) return <LoadError message={error} onRetry={retry} />;
  if (!product) return <p className="muted">Loading product…</p>;

  const facts = [
    ["Brand", product.brand],
    ["In stock", product.stock],
    ["Shipping", product.shippingInformation],
    ["Returns", product.returnPolicy],
    ["Warranty", product.warrantyInformation],
  ].filter(([, value]) => value);

  return (
    <>
      <p className="back"><Link to="/">All products</Link></p>
      <article className="detail">
        <div>
          <div className="detail-image">
            <ProductImage src={product.images[selected]} title={product.title} />
          </div>
          <div className="shelf">
            <PriceTicket product={product} large />
          </div>
          {product.images.length > 1 && (
            <div className="thumbs">
              {product.images.map((image, index) => (
                <button
                  key={image}
                  type="button"
                  aria-label={`Show picture ${index + 1}`}
                  aria-pressed={index === selected}
                  onClick={() => setSelected(index)}
                >
                  <ProductImage src={image} title="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="detail-info">
          <h1>{product.title}</h1>
          <Rating value={product.rating} />
          <p className="detail-description">{product.description}</p>
          <CartControl product={product} />
          <dl className="facts">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </article>

      <section className="reviews">
        <h2>Reviews</h2>
        <ul>
          {product.reviews.map((review) => (
            <li key={review.reviewerEmail + review.comment}>
              <Rating value={review.rating} />
              <p>{review.comment}</p>
              <p className="muted">{review.reviewerName}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
```

**`client/src/pages/CartPage.jsx`**

```jsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { formatPrice } from "../api.js";
import CartItem from "../components/CartItem.jsx";
import CartSummary from "../components/CartSummary.jsx";
import LoadError from "../components/LoadError.jsx";
import { useCart } from "../context/CartContext.jsx";

export default function CartPage() {
  const { items, summary, loading, error, reload, clearCart } = useCart();
  const [confirming, setConfirming] = useState(false);
  const [orderTotal, setOrderTotal] = useState(null);

  async function placeOrder() {
    const total = summary.total;
    if (await clearCart()) setOrderTotal(total);
  }

  async function emptyCart() {
    await clearCart();
    setConfirming(false);
  }

  if (loading) return <p className="muted">Loading cart…</p>;

  if (items.length === 0) {
    if (error) return <LoadError message={error} onRetry={reload} />;
    return (
      <div className="message">
        <h1>{orderTotal === null ? "Your cart is empty" : "Demo order placed"}</h1>
        <p>
          {orderTotal === null
            ? "Add something from the shelves and it will show up here."
            : `The total was ${formatPrice(orderTotal)}. Nothing was charged, because this is a prototype.`}
        </p>
        <Link to="/" className="button">Browse products</Link>
      </div>
    );
  }

  return (
    <>
      <div className="cart-heading">
        <h1 className="page-title">Your cart</h1>
        {confirming ? (
          <p className="confirm">
            Remove everything?
            <button type="button" className="link-button" onClick={emptyCart}>Yes, empty cart</button>
            <button type="button" className="link-button" onClick={() => setConfirming(false)}>Keep items</button>
          </p>
        ) : (
          <button type="button" className="link-button" onClick={() => setConfirming(true)}>Empty cart</button>
        )}
      </div>
      <div className="cart-layout">
        <ul className="cart-items">
          {items.map((item) => (
            <CartItem key={item.id} item={item} />
          ))}
        </ul>
        <CartSummary summary={summary} onPlaceOrder={placeOrder} />
      </div>
    </>
  );
}
```

## Step 14. Connect everything

**`client/src/App.jsx`**

```jsx
import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import Header from "./components/Header.jsx";
import Notice from "./components/Notice.jsx";
import CartPage from "./pages/CartPage.jsx";
import ProductPage from "./pages/ProductPage.jsx";
import ProductsPage from "./pages/ProductsPage.jsx";

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0); // start each page at the top
  }, [pathname]);

  return (
    <>
      <Header />
      <main className="page">
        <Routes>
          <Route path="/" element={<ProductsPage />} />
          <Route path="/product/:id" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="*" element={<h1>Page not found</h1>} />
        </Routes>
      </main>
      <Notice />
    </>
  );
}
```

**`client/src/main.jsx`**

```jsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/archivo/wdth.css";
import "./index.css";
import App from "./App.jsx";
import { CartProvider } from "./context/CartContext.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <CartProvider>
        <App />
      </CartProvider>
    </BrowserRouter>
  </StrictMode>
);
```

## Step 15. Responsive styles

The product grid fits as many columns as the screen allows. The two `@media` blocks at the end handle tablets and phones.

**`client/src/index.css`**

```css
:root {
  --plum: #43173f;
  --plum-dark: #2d0f2a;
  --ink: #241222;
  --muted: #6b5c69;
  --ticket: #ffd21f;
  --shelf: #d9dfe5;
  --shelf-edge: #a9b4bf;
  --line: #e3e6ea;
  --red: #b3182d;
  font-family: "Archivo Variable", system-ui, sans-serif;
  color: var(--ink);
  background: #fff;
  line-height: 1.5;
}

*, *::before, *::after { box-sizing: border-box; }
body, h1, h2, p, ul, dl, dd { margin: 0; }
ul { padding: 0; list-style: none; }
img { display: block; max-width: 100%; }
a { color: inherit; text-underline-offset: 3px; }
button, input { font: inherit; color: inherit; }
button { cursor: pointer; }
h1, h2 { line-height: 1.15; text-wrap: balance; }
h1 { font-size: 1.75rem; font-weight: 750; font-stretch: 90%; }
:focus-visible { outline: 3px solid var(--plum); outline-offset: 2px; }

.page { max-width: 1240px; margin: 0 auto; padding: 28px 20px 96px; }
.muted { color: var(--muted); font-size: 0.9rem; }
.low-stock { color: var(--red); font-size: 0.9rem; font-weight: 600; }

/* Buttons */
.button {
  display: inline-block;
  min-height: 44px;
  padding: 10px 18px;
  border: 0;
  border-radius: 6px;
  background: var(--plum);
  color: #fff;
  font-weight: 650;
  line-height: 24px;
  text-align: center;
  text-decoration: none;
}
.button:hover { background: var(--plum-dark); }
.button-wide { width: 100%; }
.link-button {
  min-height: 44px;
  padding: 0 4px;
  border: 0;
  background: none;
  font-size: 0.95rem;
  text-decoration: underline;
}
.link-button:hover { color: var(--red); }

/* Header */
.header { position: sticky; top: 0; z-index: 10; background: var(--plum); color: #fff; }
.header :focus-visible { outline-color: var(--ticket); }
.header-inner {
  display: grid;
  grid-template-columns: auto minmax(0, 520px) auto;
  align-items: center;
  justify-content: space-between;
  gap: 12px 28px;
  max-width: 1240px;
  margin: 0 auto;
  padding: 12px 20px;
}
.logo { font-size: 1.6rem; font-weight: 850; font-stretch: 75%; text-decoration: none; white-space: nowrap; }
.search input {
  width: 100%;
  height: 44px;
  padding: 0 14px;
  border: 0;
  border-radius: 6px;
  background: #fff;
  color: var(--ink);
  font-size: 1rem;
}
.cart-link { display: flex; align-items: center; gap: 8px; min-height: 44px; font-weight: 650; text-decoration: none; }
.cart-count {
  min-width: 28px;
  padding: 2px 8px;
  border-radius: 4px;
  background: var(--ticket);
  color: var(--ink);
  font-weight: 800;
  text-align: center;
}

/* Category tabs */
.tabs { display: flex; gap: 24px; margin-top: 14px; overflow-x: auto; border-bottom: 1px solid var(--line); }
.tab {
  flex: none;
  min-height: 44px;
  padding: 0;
  border: 0;
  border-bottom: 4px solid transparent;
  background: none;
  font-weight: 600;
  text-transform: capitalize;
}
.tab:focus-visible { outline-offset: -3px; }
.tab[aria-pressed="true"] { border-bottom-color: var(--plum); }
.tab-count { color: var(--muted); font-weight: 400; }

/* Product shelves: each card draws its piece of the shelf, and the pieces join up */
.products {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 36px 0;
  margin-top: 12px;
  overflow-x: clip;
}
.card { display: flex; flex-direction: column; }
.card-display { display: flex; align-items: flex-end; justify-content: center; height: 210px; padding: 16px 16px 0; }
.card-display img { width: 100%; height: 100%; object-fit: contain; object-position: bottom; }
.no-image { align-self: center; padding: 12px; color: var(--muted); font-size: 0.9rem; text-align: center; }

.shelf {
  position: relative;
  padding: 0 14px 10px;
  border-top: 4px solid var(--shelf-edge);
  background: var(--shelf);
}
.card:last-child .shelf::after {
  content: "";
  position: absolute;
  inset: -4px auto 0 100%;
  width: 100vw;
  border-top: inherit;
  background: inherit;
}
.ticket {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 8px;
  padding: 3px 10px 4px;
  border-radius: 0 0 4px 4px;
  background: var(--ticket);
}
.ticket-price { font-size: 1.65rem; font-weight: 850; font-stretch: 68%; line-height: 1.15; }
.ticket-was { font-size: 0.85rem; }
.ticket-large { padding: 6px 16px 8px; }
.ticket-large .ticket-price { font-size: 2.6rem; }
.ticket-large .ticket-was { font-size: 1rem; }

.card-body { display: flex; flex: 1; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px 14px 0; }
.card-title { font-size: 1rem; font-weight: 650; line-height: 1.3; }
.card-title a { text-decoration: none; }
.card-title a:hover { text-decoration: underline; }
.card-body .button, .card-body .stepper { margin-top: auto; }
.card-body > :nth-last-child(2) { margin-bottom: 8px; }

.rating { display: flex; align-items: center; gap: 6px; font-size: 0.9rem; }
.stars {
  background: linear-gradient(90deg, var(--plum) var(--fill), #cfc6ce var(--fill));
  background-clip: text;
  color: transparent;
  letter-spacing: 1px;
}

.stepper { display: inline-grid; grid-template-columns: 44px 44px 44px; border: 2px solid var(--plum); border-radius: 6px; }
.stepper button { height: 40px; border: 0; background: none; font-size: 1.3rem; font-weight: 600; line-height: 1; }
.stepper button:hover:not(:disabled) { background: #f3edf2; }
.stepper button:disabled { color: #a89ca6; cursor: not-allowed; }
.stepper output { font-weight: 750; line-height: 40px; text-align: center; }

/* Product page */
.back { margin-bottom: 16px; }
.detail { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32px 56px; align-items: start; }
.detail-image { display: flex; align-items: flex-end; justify-content: center; height: 420px; }
.detail-image img { width: 100%; height: 100%; object-fit: contain; object-position: bottom; }
.detail-info { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
.detail-info h1 { font-size: 2.2rem; }
.detail-description { max-width: 60ch; }
.thumbs { display: flex; gap: 10px; margin-top: 14px; }
.thumbs button { width: 72px; height: 72px; padding: 4px; border: 2px solid var(--line); border-radius: 4px; background: #fff; }
.thumbs button[aria-pressed="true"] { border-color: var(--plum); }
.thumbs img { width: 100%; height: 100%; object-fit: contain; }
.facts { width: 100%; margin-top: 10px; }
.facts div { display: grid; grid-template-columns: 110px 1fr; padding: 9px 0; border-top: 1px solid var(--line); }
.facts dt { color: var(--muted); }
.reviews { margin-top: 56px; }
.reviews ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 24px; margin-top: 14px; }

/* Cart page */
.cart-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 20px; }
.confirm { display: flex; flex-wrap: wrap; align-items: center; gap: 0 14px; }
.cart-layout { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 24px 48px; align-items: start; margin-top: 12px; }
.cart-item {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) auto;
  gap: 8px 18px;
  padding: 18px 0;
  border-top: 1px solid var(--line);
}
.cart-item-image { display: flex; align-items: center; justify-content: center; grid-row: span 2; height: 96px; overflow: hidden; }
.cart-item-image img { width: 100%; height: 100%; object-fit: contain; }
.cart-item-total { font-size: 1.1rem; }
.cart-item-actions { display: flex; grid-column: 2 / -1; align-items: center; gap: 16px; }
.summary { position: sticky; top: 92px; padding: 20px 22px; border-top: 4px solid var(--shelf-edge); background: #eef1f4; }
.summary h2 { font-size: 1.25rem; }
.summary dl { margin: 12px 0 18px; }
.summary dl div { display: flex; justify-content: space-between; padding: 5px 0; }
.summary dd, .cart-item-total { font-variant-numeric: tabular-nums; }
.summary .summary-total { align-items: baseline; margin-top: 10px; padding: 4px 12px; background: var(--ticket); font-weight: 700; }
.summary-total dd { font-size: 1.9rem; font-weight: 850; font-stretch: 68%; }
.summary .muted { margin-top: 10px; }

/* Messages */
.message { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; max-width: 60ch; padding: 40px 0; }
.notice {
  position: fixed;
  right: 16px;
  bottom: 16px;
  left: 16px;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  max-width: 520px;
  margin: 0 auto;
  padding: 10px 16px;
  border-radius: 6px;
  background: var(--red);
  color: #fff;
}
.notice button { min-height: 44px; border: 0; background: none; color: #fff; font-weight: 650; text-decoration: underline; }
.notice :focus-visible { outline-color: #fff; }

/* Tablet */
@media (max-width: 860px) {
  .cart-layout, .detail { grid-template-columns: minmax(0, 1fr); }
  .summary { position: static; }
  .detail-image { height: 320px; }
}

/* Phone */
@media (max-width: 600px) {
  .page { padding: 20px 14px 96px; }
  .header-inner { grid-template-columns: 1fr auto; padding: 8px 14px 12px; gap: 4px 16px; }
  .search { grid-column: 1 / -1; grid-row: 2; }
  .products { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .card-display { height: 150px; padding: 10px 10px 0; }
  .shelf { padding: 0 8px 8px; }
  .card-body { padding: 10px 8px 0; }
  .card-body .button { width: 100%; padding-inline: 8px; }
  .ticket-price { font-size: 1.45rem; }
  .detail-info h1 { font-size: 1.8rem; }
  .cart-item { grid-template-columns: 72px minmax(0, 1fr) auto; gap: 8px 12px; }
  .cart-item-image { height: 72px; }
}
```

## Step 16. Run it

```bash
npm run dev
```

Open http://localhost:5173 with the server still running in the other terminal.

# If something goes wrong

| What you see | What to do |
|---|---|
| "Can't reach the server" | Start the backend with `npm run dev` in `server`. |
| `EADDRINUSE: 4000` | Another program is using port 4000. Close it, or stop the older copy of the server. |
| Product names instead of pictures | The server can't reach `cdn.dummyjson.com`. Check the internet connection and refresh. |
| Search for "phone" finds nothing | Your file has no phones. Save https://dummyjson.com/products?limit=0 over `server/data/products.json` and restart the server to get the full catalogue. |

# What the prototype leaves out

- The cart is in memory, so it empties when the server restarts, and everyone using the server shares one cart.
- There is no login or payment. "Place demo order" only empties the cart.
- The data has a `minimumOrderQuantity`, which is not enforced. Five products ask for more than their stock (Eggs: minimum 32, stock 9), so nobody could buy them.
