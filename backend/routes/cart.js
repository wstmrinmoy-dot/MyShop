const express = require("express");
const router = express.Router();

const db = require("../database");
const { verifyToken } = require("../authMiddleware");

// View Cart
router.get("/", verifyToken, (req, res) => {
  try {
    const items = db
      .prepare(
        `
        SELECT
          cart_items.id,
          cart_items.product_id,
          cart_items.quantity,
          products.name,
          products.price,
          products.offer_price,
          products.image,
          products.stock
        FROM cart_items
        JOIN products ON cart_items.product_id = products.id
        WHERE cart_items.user_id = ?
        `,
      )
      .all(req.user.id);

    const updatedItems = items.map((item) => ({
      ...item,
      offerPrice: Number(item.offer_price ?? item.price),
      subtotal: Number(item.offer_price ?? item.price) * item.quantity,
    }));

    const total = updatedItems.reduce((sum, item) => sum + item.subtotal, 0);

    res.json({ items: updatedItems, total });
  } catch (error) {
    res.status(500).json({
      message: "Failed to load cart",
    });
  }
});

// Add Product to Cart
router.post("/add", verifyToken, (req, res) => {
  try {
    const { product_id, quantity = 1 } = req.body;
    const qty = Number(quantity);

    if (
      !Number.isInteger(Number(product_id)) ||
      !Number.isInteger(qty) ||
      qty < 1
    ) {
      return res.status(400).json({
        message: "Invalid product or quantity",
      });
    }

    const product = db
      .prepare("SELECT id, stock FROM products WHERE id = ?")
      .get(product_id);

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    const existing = db
      .prepare(
        `
        SELECT quantity FROM cart_items
        WHERE user_id = ? AND product_id = ?
        `,
      )
      .get(req.user.id, product_id);

    const newQuantity = qty + (existing?.quantity || 0);

    if (newQuantity > product.stock) {
      return res.status(400).json({
        message: "Not enough stock available",
      });
    }

    db.prepare(
      `
      INSERT INTO cart_items (user_id, product_id, quantity)
      VALUES (?, ?, ?)
      ON CONFLICT(user_id, product_id)
      DO UPDATE SET quantity = excluded.quantity
      `,
    ).run(req.user.id, product_id, newQuantity);

    res.json({
      message: "Product added to cart",
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to add product",
    });
  }
});

// Update Quantity
router.put("/:id", verifyToken, (req, res) => {
  try {
    const quantity = Number(req.body.quantity);

    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        message: "Invalid quantity",
      });
    }

    const item = db
      .prepare(
        `
        SELECT cart_items.id, products.stock
        FROM cart_items
        JOIN products ON cart_items.product_id = products.id
        WHERE cart_items.id = ? AND cart_items.user_id = ?
        `,
      )
      .get(req.params.id, req.user.id);

    if (!item) {
      return res.status(404).json({
        message: "Cart item not found",
      });
    }

    if (quantity > item.stock) {
      return res.status(400).json({
        message: "Not enough stock available",
      });
    }

    db.prepare(
      `
      UPDATE cart_items
      SET quantity = ?
      WHERE id = ? AND user_id = ?
      `,
    ).run(quantity, req.params.id, req.user.id);

    res.json({ message: "Cart updated" });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update cart",
    });
  }
});

// Remove Product
router.delete("/:id", verifyToken, (req, res) => {
  try {
    const result = db
      .prepare(
        `
        DELETE FROM cart_items
        WHERE id = ? AND user_id = ?
        `,
      )
      .run(req.params.id, req.user.id);

    if (result.changes === 0) {
      return res.status(404).json({
        message: "Cart item not found",
      });
    }

    res.json({
      message: "Product removed from cart",
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to remove product",
    });
  }
});

module.exports = router;
