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
    origin: [
      "https://cooperative-eagerness-production-3ac1d677.up.railway.app",
      "https://localhost",
    ],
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
    const resetEmail = process.env.RESET_ADMIN_EMAIL?.trim().toLowerCase();
    const newPassword = process.env.RESET_ADMIN_PASSWORD;
    console.log("RESET CHECK:", {
      emailPresent: Boolean(resetEmail),
      passwordPresent: Boolean(newPassword),
    });

    if (resetEmail && newPassword) {
      if (newPassword.length < 8) {
        console.log("Reset password must be at least 8 characters.");
      } else {
        const user = db
          .prepare("SELECT id FROM users WHERE email = ? AND role = 'admin'")
          .get(resetEmail);

        if (user) {
          const hashedPassword = await bcrypt.hash(newPassword, 12);

          db.prepare(
            "UPDATE users SET password = ? WHERE id = ? AND role = 'admin'",
          ).run(hashedPassword, user.id);

          console.log("Admin password reset successfully.");
        } else {
          console.log("Matching Admin account not found.");
        }
      }
    }

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`MyShop Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server setup error:", error.message);
    process.exit(1);
  }
}

startServer();
