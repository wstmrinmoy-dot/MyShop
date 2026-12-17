const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();

const db = require("../database");

// Customer Registration
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "All fields are required",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters",
      });
    }

    const existingUser = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(email.toLowerCase());

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const result = db
      .prepare(
        `
            INSERT INTO users (name, email, password)
            VALUES (?, ?, ?)
        `,
      )
      .run(name, email.toLowerCase(), hashedPassword);

    res.status(201).json({
      message: "Registration successful",
      userId: Number(result.lastInsertRowid),
    });
  } catch (error) {
    res.status(500).json({
      message: "Registration failed",
    });
  }
});

// Customer Login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const user = db
      .prepare(
        "SELECT id, name, email, password, role FROM users WHERE email = ?",
      )
      .get(email.trim().toLowerCase());

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }
    console.log("LOGIN EMAIL FOUND:", !!user);
    console.log("PASSWORD RECEIVED:", typeof password === "string");
    const passwordMatch = await bcrypt.compare(password, user.password);
    console.log("PASSWORD MATCH:", passwordMatch);
    if (!passwordMatch) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const token = require("jsonwebtoken").sign(
      { id: user.id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" },
    );

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({
      message: "Login failed",
    });
  }
});

module.exports = router;
