const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const { verifyToken, adminOnly } = require("../authMiddleware");

// Hosting-এর Persistent Storage অথবা Local Upload Folder
const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, "../uploads");

fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },

  filename: function (req, file, cb) {
    const extension = path.extname(file.originalname).toLowerCase();

    const uniqueName =
      Date.now() + "-" + Math.round(Math.random() * 1e9) + extension;

    cb(null, uniqueName);
  },
});

const allowedTypes = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },

  fileFilter: function (req, file, cb) {
    const extension = path.extname(file.originalname).toLowerCase();

    if (allowedTypes[extension] === file.mimetype) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG, PNG and WEBP images are allowed!"));
    }
  },
});

router.post("/", verifyToken, adminOnly, (req, res) => {
  upload.single("image")(req, res, function (error) {
    if (error) {
      return res.status(400).json({
        message: error.message,
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Please select an image",
      });
    }

    res.json({
      message: "Image uploaded successfully!",
      image: "/uploads/" + req.file.filename,
    });
  });
});

module.exports = router;
