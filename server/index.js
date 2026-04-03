import express from 'express'
import cors from 'cors'
import db from './database.js'
import bcrypt from 'bcryptjs'
import { v4 as uuidv4 } from 'uuid'
import axios from 'axios'
import dotenv from 'dotenv'

// Load environment variables
dotenv.config()

const app = express()
const PORT = process.env.PORT || 3000

// Middleware
app.use(cors())
app.use(express.json()) // allow parsing JSON payloads

// ==========================================
// Paystack Configuration (Using Environment Variables)
// ==========================================
const paystackConfig = {
  secretKey: process.env.PAYSTACK_SECRET_KEY,
  publicKey: process.env.PAYSTACK_PUBLIC_KEY,
  baseURL: "https://api.paystack.co"
}

// Healthcheck Route
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'NEXUSPOS Backend API is running smoothly' })
})

// ==========================================
// User Authentication Module
// ==========================================
app.post('/api/auth/login', (req, res) => {
  const { user_id, password } = req.body;
  db.get('SELECT * FROM Users WHERE user_id = ?', [user_id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(401).json({ error: 'Invalid User ID or Password' });
    
    const isValid = bcrypt.compareSync(password, row.password_hash);
    if (!isValid) return res.status(401).json({ error: 'Invalid User ID or Password' });

    res.json({
      token: 'jwt-auth-token',
      user: {
        user_id: row.user_id,
        name: row.name,
        role: row.role,
        store: row.store_location
      }
    });
  });
})

// ==========================================
// System Users Module
// ==========================================
app.get('/api/users', (req, res) => {
  db.all('SELECT * FROM Users', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message })
    res.json({ users: rows })
  })
})

app.post('/api/users', (req, res) => {
  const { user_id, name, role, store_location, password = 'password123' } = req.body
  const salt = bcrypt.genSaltSync(10);
  const hash = bcrypt.hashSync(password, salt);
  const sql = `INSERT INTO Users (user_id, name, role, password_hash, store_location) VALUES (?, ?, ?, ?, ?)`
  db.run(sql, [user_id, name, role, hash, store_location], function(err) {
    if (err) return res.status(500).json({ error: err.message })
    res.json({ success: true })
  })
})

app.delete('/api/users/:id', (req, res) => {
  db.run('DELETE FROM Users WHERE user_id = ?', req.params.id, function(err) {
    if (err) return res.status(500).json({ error: err.message })
    res.json({ success: true })
  })
})

// ==========================================
// Product Management Module
// ==========================================
app.get('/api/products', (req, res) => {
  db.all('SELECT * FROM Products', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message })
    res.json({ products: rows })
  })
})

app.post('/api/products', (req, res) => {
  const { sku, product_name, category, price, quantity, barcode } = req.body
  const sql = `INSERT INTO Products (sku, product_name, category, price, quantity, barcode) VALUES (?, ?, ?, ?, ?, ?)`
  db.run(sql, [sku, product_name, category, price, quantity, barcode], function(err) {
    if (err) return res.status(500).json({ error: err.message })
    res.json({ success: true, product_id: this.lastID })
  })
})

// ==========================================
// Customer Management Module
// ==========================================
app.get('/api/customers', (req, res) => {
  db.all('SELECT * FROM Customers', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message })
    res.json({ customers: rows })
  })
})

app.post('/api/customers', (req, res) => {
  const { customer_id, name, phone, email } = req.body
  const sql = `INSERT INTO Customers (customer_id, name, phone, email) VALUES (?, ?, ?, ?)`
  db.run(sql, [customer_id, name, phone, email], function(err) {
    if (err) return res.status(500).json({ error: err.message })
    res.json({ success: true })
  })
})

// ==========================================
// Sales Processing Module
// ==========================================
app.get('/api/sales', (req, res) => {
  const sql = `
    SELECT Sales.*, Users.name as cashier_name, Users.store_location 
    FROM Sales 
    JOIN Users ON Sales.user_id = Users.user_id 
    ORDER BY date DESC 
    LIMIT 100
  `
  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message })
    res.json({ sales: rows })
  })
})

app.post('/api/sales', (req, res) => {
  const { sale_id, user_id, customer_id, total_amount, payment_method, cart_items } = req.body
  const date = new Date().toISOString()
  
  db.serialize(() => {
    db.run("BEGIN TRANSACTION")
    
    // Insert Sale Record
    db.run(
      `INSERT INTO Sales (sale_id, date, user_id, customer_id, total_amount, payment_method) VALUES (?, ?, ?, ?, ?, ?)`,
      [sale_id, date, user_id, customer_id, total_amount, payment_method],
      function (err) {
        if (err) {
            db.run("ROLLBACK")
            return res.status(500).json({ error: "Failed to create sale" })
        }
      }
    )

    // Insert line items and deduct inventory
    const stmt = db.prepare(`INSERT INTO Sales_Items (sale_id, product_id, quantity, price) VALUES (?, ?, ?, ?)`);
    const updateInv = db.prepare(`UPDATE Products SET quantity = quantity - ? WHERE product_id = ?`);
    
    cart_items.forEach(item => {
      stmt.run([sale_id, item.product_id, item.qty, item.price])
      updateInv.run([item.qty, item.product_id])
    })
    
    stmt.finalize()
    updateInv.finalize()

    db.run("COMMIT")
    res.json({ success: true, message: 'Sale successfully processed and inventory updated' })
  })
})

// ==========================================
// Advanced Reports Module
// ==========================================
app.get('/api/reports/branch-summary', (req, res) => {
  const { store } = req.query
  if (!store) return res.status(400).json({ error: 'Store location is required' })

  const summary = {
    revenueByDate: [],
    categorySales: [],
    topProducts: [],
    paymentMethods: [],
    allTimeStats: {
        totalRevenue: 0,
        orderCount: 0,
        avgOrderValue: 0,
        totalCustomers: 0
    }
  }

  // 0. All Time Stats Dashboard
  const allTimeQuery = `
    SELECT 
        SUM(total_amount) as totalRevenue, 
        COUNT(*) as orderCount,
        AVG(total_amount) as avgOrderValue
    FROM Sales
    JOIN Users ON Sales.user_id = Users.user_id
    WHERE Users.store_location = ?
  `
  const customerCountQuery = `SELECT COUNT(*) as count FROM Customers`

  // 1. Daily Revenue (Last 30 Days)
  const revenueQuery = `
    SELECT date(date) as day, SUM(total_amount) as total 
    FROM Sales 
    JOIN Users ON Sales.user_id = Users.user_id
    WHERE Users.store_location = ?
    GROUP BY day 
    ORDER BY day DESC 
    LIMIT 30
  `
  
  // 2. Category Sales
  const categoryQuery = `
    SELECT p.category, SUM(si.quantity) as qty, SUM(si.quantity * si.price) as revenue
    FROM Sales_Items si
    JOIN Products p ON si.product_id = p.product_id
    JOIN Sales s ON si.sale_id = s.sale_id
    JOIN Users u ON s.user_id = u.user_id
    WHERE u.store_location = ?
    GROUP BY p.category
  `

  // 3. Top Products
  const topProductsQuery = `
    SELECT p.product_name, SUM(si.quantity) as total_sold, SUM(si.quantity * si.price) as total_revenue
    FROM Sales_Items si
    JOIN Products p ON si.product_id = p.product_id
    JOIN Sales s ON si.sale_id = s.sale_id
    JOIN Users u ON s.user_id = u.user_id
    WHERE u.store_location = ?
    GROUP BY p.product_id
    ORDER BY total_sold DESC
    LIMIT 5
  `

  // 4. Payment Methods
  const paymentQuery = `
    SELECT payment_method, COUNT(*) as count, SUM(total_amount) as total
    FROM Sales
    JOIN Users ON Sales.user_id = Users.user_id
    WHERE Users.store_location = ?
    GROUP BY payment_method
  `

  db.serialize(() => {
    // 0. Dashboard Stats
    db.get(allTimeQuery, [store], (err, row) => {
        if (!err && row) {
            summary.allTimeStats.totalRevenue = row.totalRevenue || 0
            summary.allTimeStats.orderCount = row.orderCount || 0
            summary.allTimeStats.avgOrderValue = row.avgOrderValue || 0
        }
    })
    db.get(customerCountQuery, [], (err, row) => {
        if (!err && row) summary.allTimeStats.totalCustomers = row.count
    })

    // 1-4. Historical Data
    db.all(revenueQuery, [store], (err, rows) => { if (!err) summary.revenueByDate = rows })
    db.all(categoryQuery, [store], (err, rows) => { if (!err) summary.categorySales = rows })
    db.all(topProductsQuery, [store], (err, rows) => { if (!err) summary.topProducts = rows })
    db.all(paymentQuery, [store], (err, rows) => { 
      if (!err) summary.paymentMethods = rows
      res.json(summary)
    })
  })
})

// ==========================================
// Admin Global Summary Module
// ==========================================
app.get('/api/reports/admin-summary', (req, res) => {
  const year = new Date().getUTCFullYear()
  const startOfYearISO = `${year}-01-01`

  const summary = {
    globalRevenue: 0,
    totalSales: 0,
    branchStats: [],
    revenueByDate: [],
    monthlySales: [],
    categorySales: [],
    topProducts: [],
    paymentMethods: []
  }

  const globalRevenueQuery = `SELECT SUM(total_amount) as total, COUNT(*) as count FROM Sales`
  const branchRevenueQuery = `
    SELECT Users.store_location, 
      SUM(Sales.total_amount) as revenue,
      COUNT(Sales.sale_id) as sales_count,
      COUNT(DISTINCT CASE WHEN Users.role = 'Store Manager' THEN Users.user_id END) as manager_count,
      COUNT(DISTINCT CASE WHEN Users.role = 'Cashier' THEN Users.user_id END) as cashier_count
    FROM Users
    LEFT JOIN Sales ON Sales.user_id = Users.user_id
    WHERE Users.store_location IS NOT NULL AND Users.store_location != ''
    GROUP BY Users.store_location
  `

  const revenueQuery = `SELECT date(date) as day, SUM(total_amount) as total FROM Sales GROUP BY day ORDER BY day DESC LIMIT 30`
  const monthlySalesQuery = `
    SELECT
      substr(date, 1, 7) as month,
      SUM(total_amount) as total,
      COUNT(*) as count
    FROM Sales
    WHERE substr(date, 1, 10) >= ?
    GROUP BY month
    ORDER BY month ASC
  `
  const categoryQuery = `
    SELECT p.category, SUM(si.quantity) as qty, SUM(si.quantity * si.price) as revenue
    FROM Sales_Items si
    JOIN Products p ON si.product_id = p.product_id
    GROUP BY p.category
  `
  const topProductsQuery = `
    SELECT p.product_name, SUM(si.quantity) as total_sold, SUM(si.quantity * si.price) as total_revenue
    FROM Sales_Items si
    JOIN Products p ON si.product_id = p.product_id
    GROUP BY p.product_id
    ORDER BY total_sold DESC
    LIMIT 5
  `
  const paymentQuery = `SELECT payment_method, COUNT(*) as count, SUM(total_amount) as total FROM Sales GROUP BY payment_method`

  const getAsync = (sql, params = []) =>
    new Promise((resolve, reject) => {
      db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)))
    })

  const allAsync = (sql, params = []) =>
    new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)))
    })

  ;(async () => {
    try {
      const globalRow = await getAsync(globalRevenueQuery)
      if (globalRow) {
        summary.globalRevenue = globalRow.total || 0
        summary.totalSales = globalRow.count || 0
      }

      const [
        branchStats,
        revenueByDate,
        monthlySales,
        categorySales,
        topProducts,
        paymentMethods,
      ] = await Promise.all([
        allAsync(branchRevenueQuery),
        allAsync(revenueQuery),
        allAsync(monthlySalesQuery, [startOfYearISO]),
        allAsync(categoryQuery),
        allAsync(topProductsQuery),
        allAsync(paymentQuery),
      ])

      summary.branchStats = branchStats || []
      summary.revenueByDate = revenueByDate || []
      summary.monthlySales = monthlySales || []
      summary.categorySales = categorySales || []
      summary.topProducts = topProducts || []
      summary.paymentMethods = paymentMethods || []

      res.json(summary)
    } catch (err) {
      res.status(500).json({ error: err?.message || String(err) })
    }
  })()
})

// ==========================================
// Test Endpoint
// ==========================================
app.get('/api/test', (req, res) => {
  res.json({ 
    message: 'NEXUSPOS API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  })
})

// ==========================================
// Paystack Payment Processing
// ==========================================

// Initialize Paystack Payment
app.post('/api/paystack/initialize', async (req, res) => {
  const { email, amount, orderId, callback_url } = req.body
  
  if (!email || !amount || !orderId) {
    return res.status(400).json({ 
      success: false, 
      error: 'Missing required fields: email, amount, orderId' 
    })
  }

  try {
    // Initialize payment with Paystack
    const paymentData = {
      email: email,
      amount: amount, // Amount in kobo/cents
      reference: `NEXUSPOS_${orderId}_${Date.now()}`,
      callback_url: callback_url || `${req.protocol}://${req.get('host')}/payment/verify`,
      metadata: {
        orderId: orderId,
        custom_fields: [
          {
            display_name: "Order ID",
            variable_name: "order_id",
            value: orderId
          }
        ]
      }
    }

    const response = await axios.post(
      `${paystackConfig.baseURL}/transaction/initialize`,
      paymentData,
      {
        headers: {
          Authorization: `Bearer ${paystackConfig.secretKey}`,
          'Content-Type': 'application/json'
        }
      }
    )

    console.log('✅ Paystack payment initialized:', response.data.status)

    res.json({
      success: true,
      data: response.data.data
    })

  } catch (error) {
    console.error('❌ Paystack initialization error:', error.response?.data || error.message)
    
    res.status(500).json({
      success: false,
      error: 'Failed to initialize payment',
      details: error.response?.data || error.message
    })
  }
})

// Verify Paystack Payment
app.get('/api/paystack/verify/:reference', async (req, res) => {
  const { reference } = req.params

  try {
    const response = await axios.get(
      `${paystackConfig.baseURL}/transaction/verify/${reference}`,
      {
        headers: {
          Authorization: `Bearer ${paystackConfig.secretKey}`,
          'Content-Type': 'application/json'
        }
      }
    )

    const paymentData = response.data.data

    if (paymentData.status === 'success') {
      // Update order status in database
      const orderId = paymentData.metadata.orderId
      
      const updateSql = `UPDATE Sales SET payment_status = 'completed', payment_reference = ? WHERE sale_id = ?`
      db.run(updateSql, [reference, orderId], function(err) {
        if (err) {
          console.error('Error updating payment status:', err)
        }
      })

      console.log(`✅ Payment verified for order ${orderId}:`, reference)
    }

    res.json({
      success: true,
      data: paymentData
    })

  } catch (error) {
    console.error('❌ Paystack verification error:', error.response?.data || error.message)
    
    res.status(500).json({
      success: false,
      error: 'Failed to verify payment',
      details: error.response?.data || error.message
    })
  }
})

// Paystack Webhook (for receiving payment notifications)
app.post('/api/paystack/webhook', (req, res) => {
  const event = req.body

  console.log('🔔 Paystack webhook received:', event)

  // Verify webhook signature (recommended for production)
  // const hash = crypto.createHmac('sha512', paystackConfig.secretKey).update(JSON.stringify(req.body)).digest('hex')
  // if (hash !== req.headers['x-paystack-signature']) {
  //   return res.status(401).json({ error: 'Invalid signature' })
  // }

  if (event.event === 'charge.success') {
    const paymentData = event.data
    const orderId = paymentData.metadata.orderId

    // Update order status
    const updateSql = `UPDATE Sales SET payment_status = 'completed', payment_reference = ? WHERE sale_id = ?`
    db.run(updateSql, [paymentData.reference, orderId], function(err) {
      if (err) {
        console.error('Error updating payment status from webhook:', err)
      } else {
        console.log(`✅ Payment completed via webhook for order ${orderId}`)
      }
    })
  }

  res.sendStatus(200)
})

// ==========================================
// Clear Sales Records Module
// ==========================================
app.delete('/api/sales/clear', (req, res) => {
  const { store } = req.query

  db.serialize(() => {
    db.run("BEGIN TRANSACTION")

    if (store) {
      // Clear only sales for a specific branch
      const deleteItemsSQL = `
        DELETE FROM Sales_Items WHERE sale_id IN (
          SELECT s.sale_id FROM Sales s
          JOIN Users u ON s.user_id = u.user_id
          WHERE u.store_location = ?
        )
      `
      const deleteSalesSQL = `
        DELETE FROM Sales WHERE sale_id IN (
          SELECT s.sale_id FROM Sales s
          JOIN Users u ON s.user_id = u.user_id
          WHERE u.store_location = ?
        )
      `
      db.run(deleteItemsSQL, [store], (err) => {
        if (err) { db.run("ROLLBACK"); return res.status(500).json({ error: err.message }) }
      })
      db.run(deleteSalesSQL, [store], function(err) {
        if (err) { db.run("ROLLBACK"); return res.status(500).json({ error: err.message }) }
        db.run("COMMIT")
        res.json({ success: true, message: `All sales records for "${store}" have been cleared.`, deleted: this.changes })
      })
    } else {
      // Clear ALL sales globally
      db.run("DELETE FROM Sales_Items", (err) => {
        if (err) { db.run("ROLLBACK"); return res.status(500).json({ error: err.message }) }
      })
      db.run("DELETE FROM Sales", function(err) {
        if (err) { db.run("ROLLBACK"); return res.status(500).json({ error: err.message }) }
        db.run("COMMIT")
        res.json({ success: true, message: 'All sales records have been cleared.', deleted: this.changes })
      })
    }
  })
})

// The /api/sales endpoint also needs cashier_name & store for admin view
app.get('/api/sales/full', (req, res) => {
  const sql = `
    SELECT Sales.*, Users.name as cashier_name, Users.store_location
    FROM Sales
    JOIN Users ON Sales.user_id = Users.user_id
    ORDER BY date DESC
  `
  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message })
    
    // Normalize payment methods to only show Cash or Mobile Money
    const normalizedSales = rows.map(sale => {
      let normalizedPaymentMethod = sale.payment_method;
      
      // Convert any payment method to Cash or Mobile Money
      if (sale.payment_method && sale.payment_method.toLowerCase() !== 'cash') {
        normalizedPaymentMethod = 'Mobile Money';
      } else {
        normalizedPaymentMethod = 'Cash';
      }
      
      return {
        ...sale,
        payment_method: normalizedPaymentMethod
      };
    });
    
    res.json({ sales: normalizedSales })
  })
})

// Start Server
app.listen(PORT, () => {
  console.log(`\n========================================`)
  console.log(`🚀 NEXUSPOS Backend running on port ${PORT}`)
  console.log(`========================================\n`)
})
