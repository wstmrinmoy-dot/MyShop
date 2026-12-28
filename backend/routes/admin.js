const express = require("express");
const router = express.Router();

const db = require("../database");
const { verifyToken, adminOnly } = require("../authMiddleware");

// Admin: View All Orders
router.get("/orders", verifyToken, adminOnly, (req, res) => {
  try {
    const orders = db
      .prepare(
        `
        SELECT
          orders.*,
          users.name AS customer_name,
          users.email AS customer_email
        FROM orders
        JOIN users ON orders.user_id = users.id
        ORDER BY orders.id DESC
      `,
      )
      .all();

    const getItems = db.prepare(`
      SELECT
        order_items.product_id,
        order_items.quantity,
        products.name AS product_name,
        products.price AS product_price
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
    console.error("Admin orders error:", error);

    res.status(500).json({
      message: "Failed to fetch orders",
    });
  }
});

// Admin: Update Order Status
router.put("/orders/:id/status", verifyToken, adminOnly, (req, res) => {
  const orderId = Number(req.params.id);
  const { status } = req.body;

  const allowedStatuses = [
    "Pending",
    "Confirmed",
    "Shipped",
    "Delivered",
    "Cancelled",
  ];

  if (!Number.isInteger(orderId) || orderId < 1) {
    return res.status(400).json({
      message: "Invalid order ID",
    });
  }

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({
      message: "Invalid order status",
    });
  }

  let transactionStarted = false;

  try {
    db.exec("BEGIN IMMEDIATE");
    transactionStarted = true;

    const order = db
      .prepare(
        `
      SELECT * FROM orders WHERE id = ?
    `,
      )
      .get(orderId);

    if (!order) {
      db.exec("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        message: "Order not found",
      });
    }

    // Already cancelled
    if (order.status === "Cancelled") {
      db.exec("ROLLBACK");
      transactionStarted = false;

      if (status === "Cancelled") {
        return res.json({
          message: "Order is already cancelled",
        });
      }

      return res.status(400).json({
        message: "Cancelled orders cannot be reopened",
      });
    }

    // Admin Cancellation
    if (status === "Cancelled") {
      if (order.status !== "Pending") {
        db.exec("ROLLBACK");
        transactionStarted = false;

        return res.status(400).json({
          message: "Only Pending orders can be cancelled",
        });
      }

      const items = db
        .prepare(
          `
        SELECT product_id, quantity
        FROM order_items
        WHERE order_id = ?
      `,
        )
        .all(orderId);

      const updateResult = db
        .prepare(
          `
        UPDATE orders
        SET status = 'Cancelled'
        WHERE id = ? AND status = 'Pending'
      `,
        )
        .run(orderId);

      if (updateResult.changes !== 1) {
        throw new Error("Order cancellation failed");
      }

      const restoreStock = db.prepare(`
        UPDATE products
        SET stock = stock + ?
        WHERE id = ?
      `);

      for (const item of items) {
        const result = restoreStock.run(item.quantity, item.product_id);

        if (result.changes !== 1) {
          throw new Error("Could not restore product stock");
        }
      }

      db.exec("COMMIT");
      transactionStarted = false;

      return res.json({
        message: "Order cancelled and stock restored successfully",
      });
    }

    // Other Status Updates
    db.prepare(
      `
      UPDATE orders
      SET status = ?
      WHERE id = ?
    `,
    ).run(status, orderId);

    db.exec("COMMIT");
    transactionStarted = false;

    res.json({
      message: "Order status updated successfully",
    });
  } catch (error) {
    if (transactionStarted) {
      db.exec("ROLLBACK");
    }

    res.status(500).json({
      message: "Failed to update order status",
    });
  }
});

module.exports = router;
