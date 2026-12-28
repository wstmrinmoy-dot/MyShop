const { DatabaseSync } = require("node:sqlite");
const path = require("path");
const fs = require("fs");

// Database Storage Location
const dbPath = process.env.DB_PATH || path.join(__dirname, "myshop.db");

// Database Folder তৈরি
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

// Database তৈরি
const db = new DatabaseSync(dbPath);
// Enable Foreign Key Protection
db.exec("PRAGMA foreign_keys = ON;");

// Users Table
db.exec(`
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`);

// Add missing User columns
let userColumns = db.prepare("PRAGMA table_info(users)").all();

if (!userColumns.some((column) => column.name === "role")) {
  db.exec(`
    ALTER TABLE users
    ADD COLUMN role TEXT NOT NULL DEFAULT 'customer'
  `);
}

if (!userColumns.some((column) => column.name === "phone")) {
  db.exec(`
    ALTER TABLE users
    ADD COLUMN phone TEXT
  `);
}

if (!userColumns.some((column) => column.name === "address")) {
  db.exec(`
    ALTER TABLE users
    ADD COLUMN address TEXT
  `);
}

// Products Table
db.exec(`
CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    price REAL NOT NULL,
    offer_price REAL,
    image TEXT,
    category TEXT,
    stock INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`);
const productColumns = db.prepare("PRAGMA table_info(products)").all();

if (!productColumns.some((column) => column.name === "offer_price")) {
  db.exec("ALTER TABLE products ADD COLUMN offer_price REAL");
}
// Orders Table
db.exec(`
CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    total_amount REAL NOT NULL,
    address TEXT NOT NULL,
    phone TEXT NOT NULL,
    payment_method TEXT DEFAULT 'COD',
    status TEXT DEFAULT 'Pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);
`);

// Shopping Cart Table
db.exec(`
CREATE TABLE IF NOT EXISTS cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (product_id) REFERENCES products(id),
    UNIQUE(user_id, product_id)
);
`);

// Order Items Table
db.exec(`
CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    price REAL NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);
`);

console.log("Foreign Key Protection:", db.prepare("PRAGMA foreign_keys").get());

console.log("MyShop Database Ready!");

module.exports = db;
