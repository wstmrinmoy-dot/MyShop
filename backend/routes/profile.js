const express = require("express");
const router = express.Router();

const db = require("../database");
const { verifyToken } = require("../authMiddleware");

// Get Customer Profile
router.get("/", verifyToken, (req, res) => {
  try {
    const user = db
      .prepare(
        `
      SELECT id, name, email, phone, address
      FROM users
      WHERE id = ?
    `,
      )
      .get(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.json(user);
  } catch (error) {
    console.error("Profile fetch error:", error);

    res.status(500).json({
      message: "Failed to fetch profile",
    });
  }
});

// Update Customer Profile
router.put("/", verifyToken, (req, res) => {
  try {
    const { name, phone, address } = req.body;

    if (
      typeof name !== "string" ||
      typeof phone !== "string" ||
      typeof address !== "string" ||
      !name.trim() ||
      !phone.trim() ||
      !address.trim()
    ) {
      return res.status(400).json({
        message: "Valid name, phone and address are required",
      });
    }

    if (name.trim().length > 100) {
      return res.status(400).json({
        message: "Name is too long",
      });
    }

    if (phone.trim().length > 20) {
      return res.status(400).json({
        message: "Invalid phone number",
      });
    }

    if (address.trim().length > 500) {
      return res.status(400).json({
        message: "Address is too long",
      });
    }

    const result = db
      .prepare(
        `
      UPDATE users
      SET name = ?, phone = ?, address = ?
      WHERE id = ?
    `,
      )
      .run(name.trim(), phone.trim(), address.trim(), req.user.id);

    if (result.changes === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.json({
      message: "Profile updated successfully",
    });
  } catch (error) {
    console.error("Profile update error:", error);

    res.status(500).json({
      message: "Failed to update profile",
    });
  }
});

module.exports = router;
