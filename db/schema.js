// db/schema.js
// Full SQLite schema for the pharmacy management application.
// Run once at startup via initializeDatabase() in main.js.

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
        user_id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('admin','cashier')),
        status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
        q1 TEXT, q2 TEXT, q3 TEXT,
        created_date TEXT DEFAULT CURRENT_TIMESTAMP,
        created_by TEXT
    )`,

  `CREATE TABLE IF NOT EXISTS vendors (
        vendor_id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        contact TEXT,
        address TEXT,
        status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive'))
    )`,

  `CREATE TABLE IF NOT EXISTS medicines (
        medicine_id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        category TEXT DEFAULT 'GENERAL',
        quantity INTEGER NOT NULL DEFAULT 0,
        buy_price REAL NOT NULL DEFAULT 0.0,
        retail_price REAL NOT NULL DEFAULT 0.0,
        wholesale_price REAL NOT NULL DEFAULT 0.0,
        discount_percent REAL NOT NULL DEFAULT 0.0,
        vendor_id TEXT,
        vendor_name TEXT,
        low_stock_alert INTEGER NOT NULL DEFAULT 10,
        status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
        FOREIGN KEY(vendor_id) REFERENCES vendors(vendor_id)
    )`,

  `CREATE TABLE IF NOT EXISTS customers (
        customer_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT UNIQUE,
        address TEXT,
        created_date TEXT DEFAULT CURRENT_TIMESTAMP
    )`,

  // status: paid -> nothing returned. partially_returned -> some lines partially/fully
  // returned but at least one unit across the bill still stands. returned -> every
  // unit on every line has been returned.
  `CREATE TABLE IF NOT EXISTS sales_invoices (
        invoice_id TEXT PRIMARY KEY,
        customer_id TEXT,
        customer_name TEXT NOT NULL DEFAULT 'WALK-IN',
        customer_phone TEXT,
        bill_type TEXT NOT NULL CHECK(bill_type IN ('retail','wholesale')),
        sold_by_username TEXT NOT NULL,
        created_at TEXT NOT NULL,
        subtotal REAL NOT NULL DEFAULT 0,
        discount_amount REAL NOT NULL DEFAULT 0,
        grand_total REAL NOT NULL,
        status TEXT NOT NULL DEFAULT 'paid' CHECK(status IN ('paid','returned','partially_returned','void')),
        FOREIGN KEY(customer_id) REFERENCES customers(customer_id)
    )`,

  `CREATE TABLE IF NOT EXISTS sales_invoice_lines (
        line_id INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_id TEXT NOT NULL,
        medicine_id TEXT NOT NULL,
        name TEXT NOT NULL,
        quantity_sold INTEGER NOT NULL,
        quantity_returned INTEGER NOT NULL DEFAULT 0,
        unit_price REAL NOT NULL,
        discount_percent REAL NOT NULL DEFAULT 0,
        line_total REAL NOT NULL,
        FOREIGN KEY(invoice_id) REFERENCES sales_invoices(invoice_id),
        FOREIGN KEY(medicine_id) REFERENCES medicines(medicine_id)
    )`,

  `CREATE TABLE IF NOT EXISTS stock_log (
        log_id INTEGER PRIMARY KEY AUTOINCREMENT,
        medicine_id TEXT,
        medicine_name TEXT,
        change_qty INTEGER NOT NULL,
        reason TEXT,
        vendor_id TEXT,
        buy_price REAL,
        date TEXT DEFAULT CURRENT_TIMESTAMP,
        added_by TEXT,
        FOREIGN KEY(medicine_id) REFERENCES medicines(medicine_id),
        FOREIGN KEY(vendor_id) REFERENCES vendors(vendor_id)
    )`,

  `CREATE TABLE IF NOT EXISTS tradeoffs (
        tradeoff_id TEXT PRIMARY KEY,
        original_invoice_id TEXT NOT NULL,
        customer_id TEXT,
        customer_name TEXT,
        cashier_username TEXT,
        created_at TEXT NOT NULL,
        return_credit REAL NOT NULL DEFAULT 0,
        new_purchase_total REAL NOT NULL DEFAULT 0,
        net_amount REAL NOT NULL,
        status TEXT NOT NULL DEFAULT 'completed',
        FOREIGN KEY(original_invoice_id) REFERENCES sales_invoices(invoice_id)
    )`,

  `CREATE TABLE IF NOT EXISTS tradeoff_items (
        tradeoff_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
        tradeoff_id TEXT NOT NULL,
        medicine_id TEXT NOT NULL,
        medicine_name TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price REAL NOT NULL,
        item_type TEXT NOT NULL CHECK(item_type IN ('return','new_purchase')),
        FOREIGN KEY(tradeoff_id) REFERENCES tradeoffs(tradeoff_id),
        FOREIGN KEY(medicine_id) REFERENCES medicines(medicine_id)
    )`,

  `CREATE TABLE IF NOT EXISTS activity_log (
        log_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT,
        username TEXT,
        action TEXT NOT NULL,
        details TEXT,
        timestamp TEXT DEFAULT CURRENT_TIMESTAMP
    )`,
];

module.exports = { SCHEMA_STATEMENTS };
