require("dotenv").config();

const helmet = require("helmet");
const express = require("express");
const cors = require("cors");
const path = require("path");

// Database
const db = require("./database");

// Production Database User Count Check
console.log(
  "USER COUNTS:",
  db.prepare("SELECT role, COUNT(*) AS count FROM users GROUP BY role").all(),
);

// Routes
const productsRoutes = require("./routes/products");
const authRoutes = require("./routes/auth");
const cartRoutes = require("./routes/cart");
const ordersRoutes = require("./routes/orders");
const adminRoutes = require("./routes/admin");
const uploadRoutes = require("./routes/upload");
const profileRoutes = require("./routes/profile");

const app = express();

// Security Headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginEmbedderPolicy: false,
  }),
);

// CORS
app.use(
  cors({
    origin: "https://cooperative-eagerness-production-3ac1d677.up.railway.app",
  }),
);

// Body Parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Upload Images
app.use(
  "/uploads",
  (req, res, next) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  },
  express.static(process.env.UPLOAD_DIR || path.join(__dirname, "uploads")),
);

// Upload API
app.use("/api/upload", uploadRoutes);

console.log("UPLOAD ROUTE REGISTERED");

// Home Route
app.get("/", (req, res) => {
  res.json({
    message: "Welcome to MyShop Backend!",
    status: "Running",
  });
});

// API Routes
app.use("/api/products", productsRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/admin", adminRoutes);

// Start Server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`MyShop Server running at http://localhost:${PORT}`);
});
