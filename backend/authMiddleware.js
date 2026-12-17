const jwt = require("jsonwebtoken");
const db = require("./database");

// Verify Login Token
function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Please login first",
    });
  }

  const token = authHeader.slice(7).trim();

  if (!token || token.split(".").length !== 3) {
    return res.status(401).json({
      message: "Invalid token",
    });
  }

  try {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (!decoded || !Number.isInteger(decoded.id) || decoded.id < 1) {
      return res.status(401).json({
        message: "Invalid token data",
      });
    }

    const user = db
      .prepare(
        `
      SELECT id, name, email, role
      FROM users
      WHERE id = ?
    `,
      )
      .get(decoded.id);

    if (!user) {
      return res.status(401).json({
        message: "User not found",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token",
    });
  }
}

// Admin Only
function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      message: "Admin access denied",
    });
  }

  next();
}

module.exports = {
  verifyToken,
  adminOnly,
};
