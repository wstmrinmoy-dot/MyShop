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
    product_id INTEGER,
    product_name TEXT,
    product_image TEXT,
    quantity INTEGER NOT NULL,
    price REAL NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);
`);

// Check existing Order Items columns
let orderItemColumns = db.prepare("PRAGMA table_info(order_items)").all();

if (!orderItemColumns.some((column) => column.name === "product_name")) {
  db.exec("ALTER TABLE order_items ADD COLUMN product_name TEXT");
}

if (!orderItemColumns.some((column) => column.name === "product_image")) {
  db.exec("ALTER TABLE order_items ADD COLUMN product_image TEXT");
}

// Refresh columns
orderItemColumns = db.prepare("PRAGMA table_info(order_items)").all();

// Check Product Foreign Key
const orderItemForeignKeys = db
  .prepare("PRAGMA foreign_key_list(order_items)")
  .all();

const productForeignKey = orderItemForeignKeys.find(
  (fk) => fk.table === "products",
);

// Migrate old Foreign Key if needed
if (productForeignKey && productForeignKey.on_delete !== "SET NULL") {
  db.exec("PRAGMA foreign_keys = OFF");

  try {
    db.exec("BEGIN TRANSACTION");

    db.exec(`
      CREATE TABLE order_items_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        product_id INTEGER,
        product_name TEXT,
        product_image TEXT,
        quantity INTEGER NOT NULL,
        price REAL NOT NULL,
        FOREIGN KEY (order_id) REFERENCES orders(id),
        FOREIGN KEY (product_id) REFERENCES products(id)
          ON DELETE SET NULL
      );
    `);

    db.exec(`
      INSERT INTO order_items_new
      (id, order_id, product_id, product_name, product_image, quantity, price)
      SELECT
        oi.id,
        oi.order_id,
        oi.product_id,
        COALESCE(oi.product_name, p.name, 'Deleted Product'),
        COALESCE(oi.product_image, p.image, ''),
        oi.quantity,
        oi.price
      FROM order_items oi
      LEFT JOIN products p ON oi.product_id = p.id;
    `);

    db.exec("DROP TABLE order_items");
    db.exec("ALTER TABLE order_items_new RENAME TO order_items");

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  } finally {
    db.exec("PRAGMA foreign_keys = ON");
  }
}

// Fill missing old Order product information
db.exec(`
  UPDATE order_items
  SET
    product_name = COALESCE(
      product_name,
      (SELECT name FROM products WHERE products.id = order_items.product_id),
      'Deleted Product'
    ),
    product_image = COALESCE(
      product_image,
      (SELECT image FROM products WHERE products.id = order_items.product_id),
      ''
    )
  WHERE product_name IS NULL OR product_image IS NULL;
`);

console.log("Order Items Migration Complete");
module.exports = db;
