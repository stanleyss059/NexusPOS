import db from './database.js'
import bcrypt from 'bcryptjs'

const initialProducts = [
  // 🥤 Drinks
  { sku: 'DRK-G01', product_name: 'Sobolo', category: 'drinks', stock: 50, price: 5.00, barcode: 'GH-DRK-001' },
  { sku: 'DRK-G02', product_name: 'Asaana', category: 'drinks', stock: 40, price: 6.00, barcode: 'GH-DRK-002' },
  { sku: 'DRK-G03', product_name: 'Brukina (Millet & Milk)', category: 'drinks', stock: 45, price: 10.00, barcode: 'GH-DRK-003' },
  { sku: 'DRK-G04', product_name: 'Ice Kenkey', category: 'drinks', stock: 35, price: 8.00, barcode: 'GH-DRK-004' },
  { sku: 'DRK-G05', product_name: 'Lamugin (Spiced Ginger)', category: 'drinks', stock: 40, price: 7.00, barcode: 'GH-DRK-005' },
  { sku: 'DRK-G06', product_name: 'Atadwe (Tiger Nut Milk)', category: 'drinks', stock: 30, price: 12.00, barcode: 'GH-DRK-006' },
  { sku: 'DRK-G07', product_name: 'Fresh Coconut Water', category: 'drinks', stock: 100, price: 5.00, barcode: 'GH-DRK-007' },
  { sku: 'DRK-G08', product_name: 'Kalyppo', category: 'drinks', stock: 150, price: 4.50, barcode: 'GH-DRK-008' },
  { sku: 'DRK-G09', product_name: 'Malta Guinness', category: 'drinks', stock: 120, price: 7.50, barcode: 'GH-DRK-009' },
  { sku: 'DRK-G10', product_name: 'FanMilk Diamond', category: 'drinks', stock: 80, price: 6.50, barcode: 'GH-DRK-010' },

  // 🍿 Snacks
  { sku: 'SNK-G01', product_name: 'Kelewele', category: 'snacks', stock: 30, price: 15.00, barcode: 'GH-SNK-001' },
  { sku: 'SNK-G02', product_name: 'Plantain Chips', category: 'snacks', stock: 200, price: 3.00, barcode: 'GH-SNK-002' },
  { sku: 'SNK-G03', product_name: 'Nkatie Cake', category: 'snacks', stock: 100, price: 2.50, barcode: 'GH-SNK-003' },
  { sku: 'SNK-G04', product_name: 'Bofrot (Puff-Puff)', category: 'snacks', stock: 100, price: 2.00, barcode: 'GH-SNK-004' },
  { sku: 'SNK-G05', product_name: 'Chinchinga (Kebab)', category: 'snacks', stock: 40, price: 12.00, barcode: 'GH-SNK-005' },
  { sku: 'SNK-G06', product_name: 'Agbeli Kaklo', category: 'snacks', stock: 50, price: 5.00, barcode: 'GH-SNK-006' },
  { sku: 'SNK-G07', product_name: 'Poloo (Coconut Biscuit)', category: 'snacks', stock: 80, price: 4.00, barcode: 'GH-SNK-007' },
  { sku: 'SNK-G08', product_name: 'Kulikuli', category: 'snacks', stock: 120, price: 3.50, barcode: 'GH-SNK-008' },
  { sku: 'SNK-G09', product_name: 'Roasted Groundnuts', category: 'snacks', stock: 150, price: 2.00, barcode: 'GH-SNK-009' },
  { sku: 'SNK-G10', product_name: 'Kingsbite Chocolate', category: 'snacks', stock: 75, price: 20.00, barcode: 'GH-SNK-010' },

  // 🥛 Dairy
  { sku: 'DRY-G01', product_name: 'FanYogo', category: 'dairy', stock: 100, price: 6.00, barcode: 'GH-DRY-001' },
  { sku: 'DRY-G02', product_name: 'FanIce Vanilla', category: 'dairy', stock: 100, price: 6.00, barcode: 'GH-DRY-002' },
  { sku: 'DRY-G03', product_name: 'Peak Milk', category: 'dairy', stock: 60, price: 12.50, barcode: 'GH-DRY-003' },
  { sku: 'DRY-G04', product_name: 'Ideal Milk', category: 'dairy', stock: 60, price: 12.00, barcode: 'GH-DRY-004' },
  { sku: 'DRY-G05', product_name: 'Nido Powder', category: 'dairy', stock: 40, price: 35.00, barcode: 'GH-DRY-005' },
  { sku: 'DRY-G06', product_name: 'Rich Yogo', category: 'dairy', stock: 90, price: 5.50, barcode: 'GH-DRY-006' },

  // 🥐 Bakery
  { sku: 'BKY-G01', product_name: 'Tea Bread', category: 'bakery', stock: 50, price: 10.00, barcode: 'GH-BKY-001' },
  { sku: 'BKY-G02', product_name: 'Sugar Bread', category: 'bakery', stock: 50, price: 12.00, barcode: 'GH-BKY-002' },
  { sku: 'BKY-G03', product_name: 'Meat Pie', category: 'bakery', stock: 40, price: 8.50, barcode: 'GH-BKY-003' },
  { sku: 'BKY-G04', product_name: 'Local Doughnuts', category: 'bakery', stock: 100, price: 2.00, barcode: 'GH-BKY-004' },
  { sku: 'BKY-G05', product_name: 'Chin Chin', category: 'bakery', stock: 120, price: 5.00, barcode: 'GH-BKY-005' },
  { sku: 'BKY-G06', product_name: 'Sausage Roll', category: 'bakery', stock: 40, price: 7.00, barcode: 'GH-BKY-006' },
  { sku: 'BKY-G07', product_name: 'Buns (Rock Cakes)', category: 'bakery', stock: 80, price: 3.50, barcode: 'GH-BKY-007' },
]

const initialUsers = [
  { id: 'ADM-001', name: 'Stanley sam', role: 'Super Admin', store: 'Global (All Stores)', password: 'Stanleysam123!@#' },
  { id: 'MGR-001', name: 'Sarah Connor', role: 'Store Manager', store: 'NEXUS-01 (Accra)', password: 'SarahNexus789!' },
  { id: 'EMP-001', name: 'James Mensah', role: 'Cashier', store: 'NEXUS-01 (Accra)', password: 'JamesCashier456#' },
  { id: 'EMP-002', name: 'Abigail Ansah', role: 'Cashier', store: 'NEXUS-01 (Accra)', password: 'AbigailStaff123$' },
  { id: 'EMP-003', name: 'John Doe', role: 'Cashier', store: 'NEXUS-02 (Kumasi)', password: 'JohnNexusEMP!' },
  { id: 'MGR-002', name: 'Kwame Mensah', role: 'Store Manager', store: 'NEXUS-02 (Kumasi)', password: 'KwameManager789!' },
  { id: 'EMP-004', name: 'Ama Serwaa', role: 'Cashier', store: 'NEXUS-02 (Kumasi)', password: 'AmaCashier321#' },
  
  // 📍 Additional Accra Cashiers
  { id: 'EMP-005', name: 'Kofi Mensah', role: 'Cashier', store: 'NEXUS-01 (Accra)', password: 'KofiAccra123!' },
  { id: 'EMP-006', name: 'Efua Appiah', role: 'Cashier', store: 'NEXUS-01 (Accra)', password: 'EfuaAccra456#' },
  { id: 'EMP-007', name: 'Yaw Boateng', role: 'Cashier', store: 'NEXUS-01 (Accra)', password: 'YawAccra789$' },
  { id: 'EMP-008', name: 'Akua Osei', role: 'Cashier', store: 'NEXUS-01 (Accra)', password: 'AkuaAccra000@' },

  // 📍 Additional Kumasi Cashiers
  { id: 'EMP-009', name: 'Kwadwo Asare', role: 'Cashier', store: 'NEXUS-02 (Kumasi)', password: 'KwadwoKumasi1#' },
  { id: 'EMP-010', name: 'Abena Fosua', role: 'Cashier', store: 'NEXUS-02 (Kumasi)', password: 'AbenaKumasi2#' },
  { id: 'EMP-011', name: 'Kofi Antwi', role: 'Cashier', store: 'NEXUS-02 (Kumasi)', password: 'KofiKumasi3#' },
  { id: 'EMP-012', name: 'Yaa Konadu', role: 'Cashier', store: 'NEXUS-02 (Kumasi)', password: 'YaaKumasi4#' },
]

db.serialize(() => {
  // 1. Clear All Tables (Including Sales)
  db.run("DELETE FROM Sales_Items")
  db.run("DELETE FROM Sales")
  db.run("DELETE FROM Products")
  db.run("DELETE FROM Users")
  db.run("DELETE FROM Customers")
  db.run("DELETE FROM sqlite_sequence") // Reset all auto-increments
  
  console.log("Database cleared: Sales, Products, and Users wiped.")

  // 2. Insert New Ghana-Centric Products
  const insertProduct = db.prepare(`INSERT INTO Products (sku, product_name, category, price, quantity, barcode) VALUES (?, ?, ?, ?, ?, ?)`)
  initialProducts.forEach(p => insertProduct.run([p.sku, p.product_name, p.category, p.price, p.stock, p.barcode]))
  insertProduct.finalize()

  // 3. Insert Users ( Stanley sam ADM-001 + Staff )
  const insertUser = db.prepare(`INSERT INTO Users (user_id, name, role, password_hash, store_location) VALUES (?, ?, ?, ?, ?)`)
  initialUsers.forEach(u => {
    const hash = bcrypt.hashSync(u.password, 10)
    insertUser.run([u.id, u.name, u.role, hash, u.store])
  })
  insertUser.finalize()

  console.log("Database successfully seeded with the authentic Ghana catalog.")
})
