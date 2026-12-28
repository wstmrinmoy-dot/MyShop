const express = require("express");
const router = express.Router();

const db = require("../database");
const { verifyToken } = require("../authMiddleware");

// Place Order (Cash on Delivery)
router.post("/place", verifyToken, (req, res) => {
  const { address, phone } = req.body;

  if (
    typeof address !== "string" ||
    !address.trim() ||
    typeof phone !== "string" ||
    !phone.trim()
  ) {
    return res.status(400).json({
      message: "Valid address and phone are required",
    });
  }

  let transactionStarted = false;

  try {
    db.exec("BEGIN IMMEDIATE");
    transactionStarted = true;

    const cart = db
      .prepare(
        `
        SELECT
          cart_items.product_id,
          cart_items.quantity,
          products.name,
          products.price,
          products.offer_price,
          products.stock
        FROM cart_items
        JOIN products ON cart_items.product_id = products.id
        WHERE cart_items.user_id = ?
        `,
      )
      .all(req.user.id);

    if (cart.length === 0) {
      throw new Error("Your cart is empty");
    }

    let total = 0;

    const orderItems = cart.map((item) => {
      const offerPrice = Number(item.offer_price ?? item.price);

      if (
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > item.stock
      ) {
        throw new Error("Insufficient stock for " + item.name);
      }

      if (
        !Number.isFinite(offerPrice) ||
        offerPrice <= 0 ||
        offerPrice > item.price
      ) {
        throw new Error("Invalid offer price for " + item.name);
      }

      total += offerPrice * item.quantity;

      return {
        product_id: item.product_id,
        quantity: item.quantity,
        price: offerPrice,
      };
    });

    const orderResult = db
      .prepare(
        `
        INSERT INTO orders
        (user_id, total_amount, address, phone, payment_method)
        VALUES (?, ?, ?, ?, 'COD')
        `,
      )
      .run(req.user.id, total, address.trim(), phone.trim());

    const orderId = Number(orderResult.lastInsertRowid);

    const insertItem = db.prepare(`
      INSERT INTO order_items
      (order_id, product_id, quantity, price)
      VALUES (?, ?, ?, ?)
    `);

    const updateStock = db.prepare(`
      UPDATE products
      SET stock = stock - ?
      WHERE id = ? AND stock >= ?
    `);

    for (const item of orderItems) {
      insertItem.run(orderId, item.product_id, item.quantity, item.price);

      const result = updateStock.run(
        item.quantity,
        item.product_id,
        item.quantity,
      );

      if (result.changes !== 1) {
        throw new Error("Stock changed. Please try again.");
      }
    }

    db.prepare(
      `
      DELETE FROM cart_items
      WHERE user_id = ?
      `,
    ).run(req.user.id);

    db.exec("COMMIT");
    transactionStarted = false;

    res.status(201).json({
      message: "Order placed successfully",
      orderId,
      totalAmount: total,
      paymentMethod: "Cash on Delivery",
    });
  } catch (error) {
    if (transactionStarted) {
      db.exec("ROLLBACK");
    }

    res.status(400).json({
      message: error.message || "Order failed",
    });
  }
});

// Customer Order History
router.get("/my-orders", verifyToken, (req, res) => {
  try {
    const orders = db
      .prepare(
        `
        SELECT *
        FROM orders
        WHERE user_id = ?
        ORDER BY id DESC
        `,
      )
      .all(req.user.id);

    const getItems = db.prepare(`
      SELECT
        order_items.product_id,
        order_items.quantity,
        order_items.price,
        products.name AS product_name,
        products.image
      FROM order_items
      LEFT JOIN products
        ON order_items.product_id = products.id
      WHERE order_items.order_id = ?
    `);

    const ordersWithItems = orders.map((order) => ({
      ...order,
      items: getItems.all(order.id),
    }));

    res.json(ordersWithItems);
  } catch (error) {
    console.error("Customer orders error:", error);

    res.status(500).json({
      message: "Failed to fetch orders",
    });
  }
});

// Common Order Cancellation Function
function cancelOrder(orderId, userId = null) {
  db.exec("BEGIN IMMEDIATE");

  try {
    let order;

    if (userId !== null) {
      order = db
        .prepare(
          `
          SELECT * FROM orders
          WHERE id = ? AND user_id = ?
          `,
        )
        .get(orderId, userId);
    } else {
      order = db
        .prepare(
          `
          SELECT * FROM orders
          WHERE id = ?
          `,
        )
        .get(orderId);
    }

    if (!order) {
      db.exec("ROLLBACK");
      return {
        success: false,
        message: "Order not found",
      };
    }

    if (order.status !== "Pending") {
      db.exec("ROLLBACK");
      return {
        success: false,
        message: "Only Pending orders can be cancelled",
      };
    }

    const items = db
      .prepare(
        `
        SELECT product_id, quantity
        FROM order_items
        WHERE order_id = ?
        `,
      )
      .all(order.id);

    const result = db
      .prepare(
        `
        UPDATE orders
        SET status = 'Cancelled'
        WHERE id = ? AND status = 'Pending'
        `,
      )
      .run(order.id);

    if (result.changes !== 1) {
      db.exec("ROLLBACK");
      return {
        success: false,
        message: "Order could not be cancelled",
      };
    }

    const restoreStock = db.prepare(`
      UPDATE products
      SET stock = stock + ?
      WHERE id = ?
    `);

    for (const item of items) {
      restoreStock.run(item.quantity, item.product_id);
    }

    db.exec("COMMIT");

    return {
      success: true,
      message: "Order cancelled successfully",
    };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

// Customer Cancel Order
router.put("/:id/cancel", verifyToken, (req, res) => {
  try {
    const orderId = Number(req.params.id);

    if (!Number.isInteger(orderId) || orderId < 1) {
      return res.status(400).json({
        message: "Invalid order ID",
      });
    }

    const result = cancelOrder(orderId, req.user.id);

    if (!result.success) {
      return res.status(400).json({
        message: result.message,
      });
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({
      message: "Could not cancel order",
    });
  }
});

// Single Order Details
router.get("/:id", verifyToken, (req, res) => {
  try {
    const orderId = Number(req.params.id);

    if (!Number.isInteger(orderId) || orderId < 1) {
      return res.status(400).json({
        message: "Invalid order ID",
      });
    }

    const order = db
      .prepare(
        `
        SELECT *
        FROM orders
        WHERE id = ? AND user_id = ?
        `,
      )
      .get(orderId, req.user.id);

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    const items = db
      .prepare(
        `
        SELECT
          order_items.product_id,
          order_items.quantity,
          order_items.price,
          products.name,
          products.image
        FROM order_items
        JOIN products
        ON order_items.product_id = products.id
        WHERE order_items.order_id = ?
        `,
      )
      .all(order.id);

    res.json({
      order,
      items,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch order details",
    });
  }
});

module.exports = router;
