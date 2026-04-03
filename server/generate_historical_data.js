import db from './database.js'

/**
 * Historical Data Generator
 * Logic:
 * 1. Fetch all products.
 * 2. Define our 12 cashiers.
 * 3. Loop from Jan 1st, 2026 to March 30th, 2026.
 * 4. Create 3-8 random sales per day across the 12 cashiers.
 * 5. Insert into Sales and Sales_Items.
 */

// Simple UUID fallback if uuidv4 is not available (though it should be in this environment)
const generateId = () => Math.random().toString(36).substr(2, 9).toUpperCase()

const CASHIERS = [
  'EMP-001', 'EMP-002', 'EMP-003', 'EMP-004', 'EMP-005',
  'EMP-006', 'EMP-007', 'EMP-008', 'EMP-009', 'EMP-010',
  'EMP-011', 'EMP-012'
]

const METHODS = ['Cash', 'Mobile Money', 'Card']

async function generateData() {
  console.log('Starting historical data generation...')

  // Get Products
  const products = await new Promise((resolve) => {
    db.all('SELECT product_id, price FROM Products', [], (err, rows) => resolve(rows))
  })

  if (!products || products.length === 0) {
    console.error('No products found. Please seed products first.')
    process.exit(1)
  }

  // Use UTC-safe date math so we don't roll into adjacent days when converting to ISO strings.
  const startDate = new Date(Date.UTC(2026, 0, 1, 0, 0, 0))
  const endDate = new Date(Date.UTC(2026, 2, 30, 0, 0, 0)) // Jan 1st to March 30th, 2026 (inclusive)

  let totalSalesAdded = 0
  let totalItemsAdded = 0

  db.serialize(() => {
    const insertSale = db.prepare(`INSERT INTO Sales (sale_id, date, user_id, customer_id, total_amount, payment_method) VALUES (?, ?, ?, ?, ?, ?)`)
    const insertItem = db.prepare(`INSERT INTO Sales_Items (sale_id, product_id, quantity, price) VALUES (?, ?, ?, ?)`)

    for (let d = new Date(startDate); d <= endDate; d.setUTCDate(d.getUTCDate() + 1)) {
      // 3-8 random sales per day
      const dailySoldCount = Math.floor(Math.random() * 6) + 3
      
      for (let i = 0; i < dailySoldCount; i++) {
        const saleId = `SAL-${generateId()}`
        const cashier = CASHIERS[Math.floor(Math.random() * CASHIERS.length)]
        const method = METHODS[Math.floor(Math.random() * METHODS.length)]
        
        // Random hour for date (8am to 8pm) in UTC to preserve day boundaries.
        const saleDate = new Date(d)
        saleDate.setUTCHours(Math.floor(Math.random() * 13) + 8, Math.floor(Math.random() * 60), 0, 0)
        
        let totalAmount = 0
        const itemCount = Math.floor(Math.random() * 3) + 1 // 1-3 items per sale
        
        for (let j = 0; j < itemCount; j++) {
          const product = products[Math.floor(Math.random() * products.length)]
          const qty = Math.floor(Math.random() * 2) + 1 // 1-2 of each
          const price = product.price
          
          insertItem.run([saleId, product.product_id, qty, price])
          totalAmount += (price * qty)
          totalItemsAdded++
        }
        
        insertSale.run([saleId, saleDate.toISOString(), cashier, null, totalAmount, method])
        totalSalesAdded++
      }
    }

    insertSale.finalize()
    insertItem.finalize()

    console.log(`Successfully generated ${totalSalesAdded} sales with ${totalItemsAdded} line items.`)
    console.log('Historical data injection complete.')
  })
}

generateData()
