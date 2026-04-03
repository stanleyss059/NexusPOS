import sqlite3 from 'sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dbPath = path.resolve(__dirname, 'nexuspos.db')

// Create a new database connection (and file if it doesn't exist)
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to database:', err.message)
  } else {
    console.log('Connected to the SQLite database (nexuspos.db).')
  }
})

// Initialize Schema
db.serialize(() => {
  // 1. Users / Roles Table
  db.run(`CREATE TABLE IF NOT EXISTS Users (
    user_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    store_location TEXT
  )`)

  // 2. Products Table
  db.run(`CREATE TABLE IF NOT EXISTS Products (
    product_id INTEGER PRIMARY KEY AUTOINCREMENT,
    sku TEXT UNIQUE NOT NULL,
    product_name TEXT NOT NULL,
    category TEXT NOT NULL,
    price REAL NOT NULL,
    quantity INTEGER NOT NULL,
    barcode TEXT
  )`)

  // 3. Customers Table
  db.run(`CREATE TABLE IF NOT EXISTS Customers (
    customer_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    loyalty_points INTEGER DEFAULT 0
  )`)

  // 4. Sales Table
  db.run(`CREATE TABLE IF NOT EXISTS Sales (
    sale_id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    user_id TEXT,
    customer_id TEXT,
    total_amount REAL NOT NULL,
    payment_method TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES Users(user_id),
    FOREIGN KEY(customer_id) REFERENCES Customers(customer_id)
  )`)

  // 5. Sales Items (Join Table for many-to-many relationship)
  db.run(`CREATE TABLE IF NOT EXISTS Sales_Items (
    sale_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_id TEXT NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    price REAL NOT NULL,
    FOREIGN KEY(sale_id) REFERENCES Sales(sale_id),
    FOREIGN KEY(product_id) REFERENCES Products(product_id)
  )`)

  console.log('Database tables successfully initialized according to architecture schema.')
})

export default db
