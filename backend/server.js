require("dotenv").config();

const helmet = require("helmet");
const express = require("express");
const cors = require("cors");
const path = require("path");
const bcrypt = require("bcryptjs");

const db = require("./database");

const productsRoutes = require("./routes/products");
const authRoutes = require("./routes/auth");
const cartRoutes = require("./routes/cart");
const ordersRoutes = require("./routes/orders");
const adminRoutes = require("./routes/admin");
const uploadRoutes = require("./routes/upload");
const profileRoutes = require("./routes/profile");

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginEmbedderPolicy: false,
  }),
);

app.use(
  cors({
    origin: "https://cooperative-eagerness-production-3ac1d677.up.railway.app",
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  "/uploads",
  (req, res, next) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  },
  express.static(process.env.UPLOAD_DIR || path.join(__dirname, "uploads")),
);

app.use("/api/upload", uploadRoutes);

app.get("/", (req, res) => {
  res.json({
    message: "Welcome to MyShop Backend!",
    status: "Running",
  });
});

app.use("/api/products", productsRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/admin", adminRoutes);

// Initial Admin Account Setup
async function startServer() {
  try {
    const name = process.env.ADMIN_NAME?.trim();
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    if (name && email && password) {
      const existingAdmin = db
        .prepare("SELECT id FROM users WHERE role = 'admin'")
        .get();

      if (existingAdmin) {
        console.log("Admin account already exists.");
      } else if (password.length < 8) {
        console.log("Admin password must be at least 8 characters.");
      } else {
        const existingUser = db
          .prepare("SELECT id FROM users WHERE email = ?")
          .get(email);

        if (existingUser) {
          db.prepare(
            `
            UPDATE users
            SET role = 'admin'
            WHERE id = ?
          `,
          ).run(existingUser.id);

          console.log(
            "Existing customer account promoted to Admin successfully.",
          );
        } else {
          const hashedPassword = await bcrypt.hash(password, 12);

          db.prepare(
            `
            INSERT INTO users (name, email, password, role)
            VALUES (?, ?, ?, 'admin')
          `,
          ).run(name, email, hashedPassword);

          console.log("Initial Admin created successfully.");
        }
      }
    } else {
      console.log("Admin creation variables are not configured.");
    }
  } catch (error) {
    console.error("Admin setup error:", error.message);
  }

  const PORT = process.env.PORT || 5000;

  app.listen(PORT, () => {
    console.log(`MyShop Server running at http://localhost:${PORT}`);
  });
}

startServer();
