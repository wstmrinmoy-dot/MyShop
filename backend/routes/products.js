const { verifyToken, adminOnly } = require("../authMiddleware");
const express = require("express");
const router = express.Router();

const db = require("../database");

// সব Product দেখানো
router.get("/", (req, res) => {
  try {
    const products = db
      .prepare("SELECT * FROM products ORDER BY id DESC")
      .all();

    res.json(products);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch products",
    });
  }
});

// একটি Product দেখানো
router.get("/:id", (req, res) => {
  try {
    const product = db
      .prepare("SELECT * FROM products WHERE id = ?")
      .get(req.params.id);

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    res.json(product);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch product",
    });
  }
});

// নতুন Product যোগ করা
router.post("/", verifyToken, adminOnly, (req, res) => {
  try {
    const { name, description, price, offerPrice, image, category, stock } =
      req.body;

    const priceValue = Number(price);
    const offerPriceValue = Number(offerPrice);
    const stockValue = Number(stock ?? 0);

    if (
      !name ||
      !Number.isFinite(priceValue) ||
      priceValue <= 0 ||
      !Number.isFinite(offerPriceValue) ||
      offerPriceValue <= 0 ||
      offerPriceValue >= priceValue
    ) {
      return res.status(400).json({
        message: "Valid product name, price and offer price are required",
      });
    }

    if (!Number.isInteger(stockValue) || stockValue < 0) {
      return res.status(400).json({
        message: "Stock must be a non-negative whole number",
      });
    }

    const result = db
      .prepare(
        `
        INSERT INTO products
        (name, description, price, offer_price, image, category, stock)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
      )
      .run(
        name,
        description || "",
        priceValue,
        offerPriceValue,
        image || "",
        category || "",
        stockValue,
      );

    res.status(201).json({
      message: "Product added successfully",
      productId: Number(result.lastInsertRowid),
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to add product",
    });
  }
});
// Product Update
router.put("/:id", verifyToken, adminOnly, (req, res) => {
  try {
    const { name, description, price, offerPrice, image, category, stock } =
      req.body;

    const priceValue = Number(price);
    const offerPriceValue = Number(offerPrice);
    const stockValue = Number(stock);

    if (
      !name ||
      !Number.isFinite(priceValue) ||
      priceValue <= 0 ||
      !Number.isFinite(offerPriceValue) ||
      offerPriceValue <= 0 ||
      offerPriceValue >= priceValue
    ) {
      return res.status(400).json({
        message: "Valid product name, price and offer price are required",
      });
    }

    if (!Number.isInteger(stockValue) || stockValue < 0) {
      return res.status(400).json({
        message: "Stock must be a non-negative whole number",
      });
    }

    const result = db
      .prepare(
        `
        UPDATE products
        SET name = ?,
            description = ?,
            price = ?,
            offer_price = ?,
            image = ?,
            category = ?,
            stock = ?
        WHERE id = ?
        `,
      )
      .run(
        name,
        description || "",
        priceValue,
        offerPriceValue,
        image || "",
        category || "",
        stockValue,
        req.params.id,
      );

    if (result.changes === 0) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    res.json({
      message: "Product updated successfully",
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update product",
    });
  }
});

// Product Delete
router.delete("/:id", verifyToken, adminOnly, (req, res) => {
  try {
    const productId = Number(req.params.id);

    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const product = db
      .prepare("SELECT id FROM products WHERE id = ?")
      .get(productId);

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    // Check previous orders
    const orderItem = db
      .prepare("SELECT id FROM order_items WHERE product_id = ? LIMIT 1")
      .get(productId);

    // Previous orders থাকলে product delete না করে inactive রাখা হবে
    if (orderItem) {
      db.prepare("UPDATE products SET stock = 0 WHERE id = ?").run(productId);

      return res.json({
        message:
          "Product cannot be permanently deleted because it exists in previous orders. Stock set to 0.",
      });
    }

    // Check active cart items
    const cartItem = db
      .prepare("SELECT id FROM cart_items WHERE product_id = ? LIMIT 1")
      .get(productId);

    if (cartItem) {
      return res.status(409).json({
        message: "This product is currently in a customer's cart",
      });
    }

    db.prepare("DELETE FROM products WHERE id = ?").run(productId);

    res.json({
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error("Product Delete Error:", error.message);

    res.status(500).json({
      message: "Failed to delete product",
    });
  }
});

module.exports = router;
