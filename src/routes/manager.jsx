import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { useState, useEffect } from 'react'
import './manager.css'

export const Route = createFileRoute('/manager')({
  beforeLoad: () => {
    const token = localStorage.getItem('nexus_token')
    const userStr = localStorage.getItem('nexus_user')
    if (!token || !userStr) throw redirect({ to: '/' })
    const user = JSON.parse(userStr)
    if (!user.user_id.includes('MGR')) {
      if (user.user_id.includes('ADM')) throw redirect({ to: '/admin' })
      throw redirect({ to: '/cashier' })
    }
  },
  component: ManagerScreen,
})

// Static Mocks
// Metrics are now calculated dynamically within the component
const INITIAL_STAFF = [
  { id: 'EMP-001', name: 'Sarah Connor', role: 'Manager', status: 'Active', shift: 'Morning' },
  { id: 'EMP-002', name: 'Alex Smith', role: 'Cashier', status: 'Active', shift: 'Evening' },
  { id: 'EMP-003', name: 'Maria K.', role: 'Cashier', status: 'Active', shift: 'Morning' },
  { id: 'EMP-004', name: 'John Doe', role: 'Kitchen', status: 'On Leave', shift: 'None' },
]

function ManagerScreen() {
  const [activeTab, setActiveTab] = useState('Inventory')
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [userRole, setUserRole] = useState('')
  
  // Dynamic API State
  const [products, setProducts] = useState([])
  const [customers, setCustomers] = useState([])
  const [transactions, setTransactions] = useState([])
  const [users, setUsers] = useState([])
  const [reportData, setReportData] = useState({
    revenueByDate: [],
    categorySales: [],
    topProducts: [],
    paymentMethods: [],
    allTimeStats: { totalRevenue: 0, orderCount: 0, avgOrderValue: 0, totalCustomers: 0 }
  })
  const [userStore, setUserStore] = useState('')
  const [userName, setUserName] = useState('')

  // Derived Metrics
  const branchSales = transactions.filter(t => t.storeLocation === userStore)
  const totalRevenue = branchSales.reduce((acc, s) => acc + s.amount, 0)
  const totalOrders = branchSales.length
  const averageOrder = totalOrders > 0 ? totalRevenue / totalOrders : 0
  const activeCustomers = customers.length // Registered Customers

  const displayMetrics = [
    { label: 'Store Revenue', value: `GH₵ ${reportData.allTimeStats.totalRevenue.toLocaleString(undefined, {minimumFractionDigits: 2})}`, positive: true },
    { label: 'Total Orders', value: reportData.allTimeStats.orderCount.toString(), positive: true },
    { label: 'Average Order', value: `GH₵ ${reportData.allTimeStats.avgOrderValue.toFixed(2)}`, positive: true },
    { label: 'Reg. Customers', value: reportData.allTimeStats.totalCustomers.toString(), positive: true },
  ]

  // Form State
  const [staffList, setStaffList] = useState(INITIAL_STAFF)
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false)
  const [newStaff, setNewStaff] = useState({ name: '', role: 'Cashier', shift: 'Morning' })

  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false)
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', email: '' })
  
  const [isAddProductOpen, setIsAddProductOpen] = useState(false)
  const [newProduct, setNewProduct] = useState({ sku: '', product_name: '', category: 'drinks', price: '', quantity: '', barcode: '' })

  // Fetch Functions
  const fetchProducts = async () => {
    try {
      const res = await fetch('/api/products')
      const data = await res.json()
      if (data.products) {
        setProducts(data.products.map(p => ({
          id: p.product_id, sku: p.sku, name: p.product_name,
          category: p.category, price: p.price, stock: p.quantity,
          lowStock: p.quantity < 10
        })))
      }
    } catch(err) { console.error(err) }
  }

  const fetchCustomers = async () => {
    try {
      const res = await fetch('/api/customers')
      const data = await res.json()
      if (data.customers) {
        setCustomers(data.customers.map(c => ({
          id: c.customer_id, name: c.name, phone: c.phone, email: c.email,
          points: c.loyalty_points, lastPurchase: 'Recently'
        })))
      }
    } catch(err) { console.error(err) }
  }

  const fetchSales = async () => {
    try {
      const res = await fetch('/api/sales')
      const data = await res.json()
      if (data.sales) {
        setTransactions(data.sales.map(s => ({
          id: s.sale_id,
          date: new Date(s.date).toLocaleString(),
          cashierId: s.user_id,
          cashierName: s.cashier_name,
          storeLocation: s.store_location,
          amount: s.total_amount,
          status: 'Completed',
          method: s.payment_method
        })))
      }
    } catch(err) { console.error(err) }
  }

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/users')
      const data = await res.json()
      if (data.users) {
        setUsers(data.users.map(u => ({
          id: u.user_id,
          name: u.name,
          role: u.role,
          store: u.store_location,
          status: 'Active'
        })))
      }
    } catch (err) { console.error(err) }
  }

  const fetchReportData = async (store) => {
    try {
      const res = await fetch(`/api/reports/branch-summary?store=${encodeURIComponent(store)}`)
      const data = await res.json()
      setReportData(data)
    } catch (err) { console.error(err) }
  }

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await fetchReportData(userStore)
    setTimeout(() => setIsRefreshing(false), 600)
  }

  useEffect(() => {
    let currentStore = userStore
    try {
      const usrStr = localStorage.getItem('nexus_user')
      if (usrStr) {
        const usr = JSON.parse(usrStr)
        setUserRole(usr.role)
        setUserStore(usr.store)
        setUserName(usr.name)
        currentStore = usr.store
      }
    } catch (e) {}

    // Fetch branch-specific reports for accurate dashboard & analytics
    if (currentStore) {
        fetchReportData(currentStore)
    }
    
    Promise.all([fetchProducts(), fetchCustomers(), fetchSales(), fetchUsers()]).then(() => setIsLoading(false))
  }, [activeTab])

  // Handlers
  const exportInventoryCSV = () => {
    if (!products || products.length === 0) return
    const headers = ['SKU', 'Product Name', 'Category', 'Live Stock', 'Price (GHC)', 'Status']
    const csvRows = [headers.join(',')]
    
    for (const item of products) {
      const status = item.stock <= 0 ? 'Out of Stock' : item.stock < 15 ? 'Low Stock' : 'In Stock'
      const row = [
        `"${String(item.sku).replace(/"/g, '""').replace(/\n/g, '')}"`,
        `"${String(item.name).replace(/"/g, '""').replace(/\n/g, ' ')}"`,
        `"${item.category}"`,
        item.stock,
        item.price.toFixed(2),
        `"${status}"`
      ]
      csvRows.push(row.join(','))
    }
    
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `inventory_export_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleAddProduct = async (e) => {
    e.preventDefault()
    if (!newProduct.product_name.trim() || !newProduct.sku.trim()) return
    
    try {
      await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProduct)
      })
      await fetchProducts()
      setIsAddProductOpen(false)
      setNewProduct({ sku: '', product_name: '', category: 'drinks', price: '', quantity: '', barcode: '' })
    } catch(err) { console.error(err) }
  }

  const handleAddStaff = (e) => {
    e.preventDefault()
    if (!newStaff.name.trim()) return
    const newId = `EMP-00${staffList.length + 1}`
    setStaffList([...staffList, { id: newId, ...newStaff, status: 'Active' }])
    setIsAddStaffOpen(false)
    setNewStaff({ name: '', role: 'Cashier', shift: 'Morning' })
  }

  const handleAddCustomer = async (e) => {
    e.preventDefault()
    if (!newCustomer.name.trim() || !newCustomer.phone.trim()) return
    const newId = `CUST-10${Math.floor(Math.random() * 999)}`
    
    try {
      await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer_id: newId, ...newCustomer })
      })
      await fetchCustomers()
      setIsAddCustomerOpen(false)
      setNewCustomer({ name: '', phone: '', email: '' })
    } catch(err) { console.error(err) }
  }

  if (isLoading) {
    return <div style={{height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b0f15', color: '#00df81'}}>LOADING DASHBOARD DATA...</div>
  }

  return (
    <div className="manager-layout">
      {/* Sidebar Navigation */}
      <aside className="manager-sidebar">
        <div className="manager-logo">
          <span className="logo-nexus">NEXUS</span><br/>
          <span className="logo-pos">MANAGER</span>
        </div>
        
        <nav className="manager-nav">
          {['Dashboard', 'Inventory', 'Sales', 'Staff', 'Customers', 'Reports'].map(tab => (
            <button 
              key={tab} 
              className={`nav-btn ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </nav>
        
        <div className="manager-bottom-nav">
          <button onClick={() => { localStorage.clear(); window.location.href = '/' }} className="nav-btn logout" style={{width: '100%', textAlign: 'left'}}>
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="manager-main">
        <header className="manager-header">
          <div>
            <h1>{activeTab}</h1>
            <p className="date-display">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
          </div>
          <div className="manager-user">
            <div className="user-info">
              <span className="user-name">{userName || 'Manager'}</span>
              <span className="user-role">{userStore} • {userRole}</span>
            </div>
            <div className="user-avatar">{userName ? userName.split(' ').map(n => n[0]).join('') : 'M'}</div>
          </div>
        </header>

        <div className="manager-content">
          {activeTab === 'Dashboard' && (
            <>
              {/* Metrics Cards */}
              <section className="metrics-grid">
                {displayMetrics.map(metric => (
                  <div key={metric.label} className="metric-card">
                    <h3 className="metric-label">{metric.label}</h3>
                    <div className="metric-value">{metric.value}</div>
                    <div className={`metric-trend ${metric.positive ? 'positive' : 'negative'}`}>
                      {metric.positive ? '▲' : '▼'} 0.0% from last period
                    </div>
                  </div>
                ))}
              </section>

              <div className="dashboard-grid">
                {/* Recent Transactions */}
                <section className="dashboard-card tx-card" style={{gridColumn: 'span 2'}}>
                  <div className="card-header">
                    <h2>Recent Live Transactions</h2>
                    <button className="btn-view-all">View All</button>
                  </div>
                  <div className="tx-list">
                    <div className="tx-header">
                      <div className="tx-id">Order ID</div>
                      <div className="tx-date">Date & Time</div>
                      <div className="tx-cashier">Cashier</div>
                      <div className="tx-amount">Amount</div>
                      <div className="tx-status">Method</div>
                    </div>
                     {transactions.length === 0 ? <p style={{padding: '1rem', color: '#64748b'}}>No recent sales from database.</p> : transactions.filter(t => t.storeLocation === userStore).slice(0, 8).map(tx => (
                      <div key={tx.id} className="tx-row">
                        <div className="tx-id">{tx.id}</div>
                        <div className="tx-date" style={{fontSize: '0.8rem'}}>{tx.date}</div>
                        <div className="tx-cashier">{tx.cashierName}</div>
                        <div className="tx-amount">GH₵ {tx.amount.toFixed(2)}</div>
                        <div className="tx-status">
                          <span className="status-badge completed">{tx.method}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </>
          )}

          {activeTab === 'Inventory' && (
            <div className="module-container">
              <div className="module-header">
                <h2>Live Database Inventory</h2>
                <div style={{display: 'flex', gap: '1rem'}}>
                  <button className="btn-secondary" onClick={exportInventoryCSV}>Export CSV</button>
                  <button className="btn-primary" onClick={() => setIsAddProductOpen(true)}>+ Add Product</button>
                </div>
              </div>

              <div className="dashboard-card full-width">
                <div className="tx-list">
                  <div className="tx-header">
                    <div style={{width: '15%'}}>SKU</div>
                    <div style={{width: '35%'}}>Product Name</div>
                    <div style={{width: '15%'}}>Category</div>
                    <div style={{width: '10%'}}>Live Stock</div>
                    <div style={{width: '10%'}}>Price</div>
                    <div style={{width: '15%', textAlign: 'right'}}>Status</div>
                  </div>
                  {products.map(item => (
                    <div key={item.id} className="tx-row">
                      <div style={{width: '15%', fontFamily: 'monospace', color: '#94a3b8'}}>{item.sku.replace(/\n/g, '')}</div>
                      <div style={{width: '35%', fontWeight: '600', color: '#fff'}}>{item.name.replace(/\n/g, ' ')}</div>
                      <div style={{width: '15%', textTransform: 'capitalize'}}>{item.category}</div>
                      <div style={{width: '10%', fontWeight: '700'}}>{item.stock}</div>
                      <div style={{width: '10%', color: 'var(--primary-color)'}}>GH₵ {item.price.toFixed(2)}</div>
                      <div style={{width: '15%', display: 'flex', justifyContent: 'flex-end'}}>
                        <span className={`status-badge ${item.stock <= 0 ? 'refunded' : item.stock < 15 ? 'pending' : 'completed'}`}>
                          {item.stock <= 0 ? 'Out of Stock' : item.stock < 15 ? 'Low Stock' : 'In Stock'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Add Product Modal */}
              {isAddProductOpen && (
                <div className="overlay-backdrop">
                  <div className="modal-container">
                    <h2>Add New Product to DB</h2>
                    <form onSubmit={handleAddProduct} className="form-layout">
                      <div className="input-row split">
                        <div className="input-group">
                          <label>Product Name</label>
                          <input required value={newProduct.product_name} onChange={e => setNewProduct({...newProduct, product_name: e.target.value})} placeholder="e.g. Sprite 330ml" />
                        </div>
                        <div className="input-group">
                          <label>SKU</label>
                          <input required value={newProduct.sku} onChange={e => setNewProduct({...newProduct, sku: e.target.value})} placeholder="e.g. DRK-005" />
                        </div>
                      </div>
                      
                      <div className="input-row split">
                        <div className="input-group">
                          <label>Category</label>
                          <select value={newProduct.category} onChange={e => setNewProduct({...newProduct, category: e.target.value})}>
                            <option value="drinks">Drinks</option>
                            <option value="snacks">Snacks</option>
                            <option value="dairy">Dairy</option>
                            <option value="bakery">Bakery</option>
                          </select>
                        </div>
                        <div className="input-group">
                          <label>Barcode</label>
                          <input required value={newProduct.barcode} onChange={e => setNewProduct({...newProduct, barcode: e.target.value})} placeholder="e.g. 12345678" />
                        </div>
                      </div>

                      <div className="input-row split">
                        <div className="input-group">
                          <label>Price (GH₵)</label>
                          <input type="number" step="0.01" required value={newProduct.price} onChange={e => setNewProduct({...newProduct, price: parseFloat(e.target.value)})} placeholder="0.00" />
                        </div>
                        <div className="input-group">
                          <label>Initial Stock</label>
                          <input type="number" required value={newProduct.quantity} onChange={e => setNewProduct({...newProduct, quantity: parseInt(e.target.value)})} placeholder="0" />
                        </div>
                      </div>

                      <div className="modal-actions">
                        <button type="button" className="btn-secondary" onClick={() => setIsAddProductOpen(false)}>Cancel</button>
                        <button type="submit" className="btn-primary">Save Product</button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

           {activeTab === 'Customers' && (
            <div className="module-container">
              <div className="module-header">
                <h2>Customer Directory (Live)</h2>
                <div style={{display: 'flex', gap: '1rem'}}>
                  <button className="btn-primary" onClick={() => setIsAddCustomerOpen(true)}>+ Register Customer</button>
                </div>
              </div>

              <div className="dashboard-card full-width">
                <div className="tx-list">
                  <div className="tx-header">
                    <div style={{width: '25%'}}>Name</div>
                    <div style={{width: '20%'}}>Contact Phone</div>
                    <div style={{width: '10%'}}>Points</div>
                  </div>
                  {customers.map(customer => (
                    <div key={customer.id} className="tx-row">
                      <div style={{width: '25%', fontWeight: '600', color: '#fff'}}>{customer.name}</div>
                      <div style={{width: '20%'}}>{customer.phone}</div>
                      <div style={{width: '10%', color: '#fbbf24', fontWeight: 'bold'}}>★ {customer.points}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Sales' && (
            <div className="module-container">
              <div className="module-header">
                <h2>{userStore} Sales History</h2>
                <div style={{display: 'flex', gap: '1rem'}}>
                  <button className="btn-secondary">Download Report</button>
                </div>
              </div>

              <div className="dashboard-card full-width">
                <div className="tx-list">
                  <div className="tx-header">
                    <div style={{width: '15%'}}>Order ID</div>
                    <div style={{width: '25%'}}>Date & Time</div>
                    <div style={{width: '20%'}}>Cashier</div>
                    <div style={{width: '20%'}}>Total Amount</div>
                    <div style={{width: '20%', textAlign: 'right'}}>Method</div>
                  </div>
                  {transactions.filter(t => t.storeLocation === userStore).length === 0 ? (
                    <div style={{padding: '3rem', textAlign: 'center', color: '#64748b'}}>
                      No sales found for this branch in the database.
                    </div>
                  ) : transactions.filter(t => t.storeLocation === userStore).map(tx => (
                    <div key={tx.id} className="tx-row">
                      <div style={{width: '15%', fontFamily: 'monospace', color: '#94a3b8'}}>#S-{tx.id}</div>
                      <div style={{width: '25%', color: '#94a3b8'}}>{tx.date}</div>
                      <div style={{width: '20%', fontWeight: '600'}}>{tx.cashierName}</div>
                      <div style={{width: '20%', color: 'var(--primary-color)', fontWeight: 'bold'}}>GH₵ {tx.amount.toFixed(2)}</div>
                      <div style={{width: '20%', display: 'flex', justifyContent: 'flex-end'}}>
                        <span className="status-badge completed">{tx.method}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Reports' && (
            <div className="module-container">
              <div className="module-header">
                <h2>{userStore} Analytics & Reports</h2>
                <div style={{display: 'flex', gap: '1rem'}}>
                  <button className="btn-secondary" onClick={() => window.print()}>Export PDF</button>
                  <button className="btn-primary" onClick={handleRefresh}>
                    {isRefreshing ? 'Refreshing...' : 'Refresh Data'}
                  </button>
                </div>
              </div>

              {/* Advanced Analytics Grid */}
              <div className="dashboard-grid">
                
                {/* 1. Revenue Visualization (Last 30 Days) */}
                <section className="dashboard-card chart-card" style={{gridColumn: 'span 2'}}>
                  <div className="card-header">
                    <h2>Revenue Trend (Last 30 Days)</h2>
                    <div className="chart-filter">GHS Daily Totals</div>
                  </div>
                  <div style={{height: '300px', width: '100%', position: 'relative', padding: '1rem 0'}}>
                    {reportData.revenueByDate.length > 0 ? (
                        <svg viewBox="0 0 1000 300" style={{width: '100%', height: '100%', overflow: 'visible'}}>
                        {/* Area Gradient */}
                        <defs>
                          <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--primary-color)" stopOpacity="0.3" />
                            <stop offset="100%" stopColor="var(--primary-color)" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        
                        {/* Guides */}
                        <line x1="0" y1="0" x2="1000" y2="0" stroke="rgba(255,255,255,0.05)" />
                        <line x1="0" y1="100" x2="1000" y2="100" stroke="rgba(255,255,255,0.05)" />
                        <line x1="0" y1="200" x2="1000" y2="200" stroke="rgba(255,255,255,0.05)" />
                        
                        {/* Dynamic Polyline Path */}
                        <polyline
                          fill="url(#chartGradient)"
                          stroke="none"
                          points={`0,300 ${[...reportData.revenueByDate].reverse().map((d, i) => `${(i / (reportData.revenueByDate.length - 1)) * 1000},${300 - (d.total / Math.max(...reportData.revenueByDate.map(rv => rv.total), 1)) * 250}`).join(' ')} 1000,300`}
                        />
                        <polyline
                          fill="none"
                          stroke="var(--primary-color)"
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={[...reportData.revenueByDate].reverse().map((d, i) => `${(i / (reportData.revenueByDate.length - 1)) * 1000},${300 - (d.total / Math.max(...reportData.revenueByDate.map(rv => rv.total), 1)) * 250}`).join(' ')}
                        />
                      </svg>
                    ) : <p style={{textAlign: 'center', color: '#64748b', padding: '4rem'}}>No historical data to visualize yet.</p>}
                  </div>
                </section>

                {/* 2. Top Products Leaderboard */}
                <section className="dashboard-card">
                  <div className="card-header">
                    <h2>Top Selling Products</h2>
                  </div>
                  <div className="top-items-list">
                    {reportData.topProducts.map((p, i) => (
                      <div key={i} className="top-item">
                        <span>{p.product_name}</span>
                        <span className="item-sales">{p.total_sold} units sold</span>
                      </div>
                    ))}
                  </div>
                </section>

                {/* 3. Category Distribution */}
                <section className="dashboard-card">
                  <div className="card-header">
                    <h2>Category Performance</h2>
                  </div>
                  <div className="tx-list" style={{gap: '1rem'}}>
                    {reportData.categorySales.map((cat, i) => (
                      <div key={i} style={{marginBottom: '0.5rem'}}>
                        <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.9rem'}}>
                          <span style={{textTransform: 'capitalize'}}>{cat.category}</span>
                          <span style={{color: 'var(--primary-color)', fontWeight: 'bold'}}>GH₵ {cat.revenue.toFixed(2)}</span>
                        </div>
                        <div style={{height: '8px', background: '#1c2128', borderRadius: '4px', overflow: 'hidden'}}>
                          <div style={{
                                height: '100%', 
                                width: `${(cat.revenue / Math.max(...reportData.categorySales.map(c => c.revenue), 1)) * 100}%`,
                                background: 'linear-gradient(90deg, #38bdf8, var(--primary-color))',
                                borderRadius: '4px'
                              }}></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* 4. Payment Method Snapshot */}
                <section className="dashboard-card full-width">
                  <div className="card-header">
                    <h2>Payment Channel Insights</h2>
                  </div>
                  <div style={{display: 'flex', gap: '2rem', flexWrap: 'wrap'}}>
                    {reportData.paymentMethods.map((pm, i) => (
                      <div key={i} className="metric-card" style={{flex: 1, minWidth: '200px'}}>
                        <span style={{color: '#94a3b8', fontSize: '0.85rem'}}>{pm.payment_method} Transactions</span>
                        <div style={{fontSize: '1.5rem', fontWeight: 'bold', margin: '0.5rem 0'}}>GH₵ {pm.total.toLocaleString()}</div>
                        <div style={{fontSize: '0.8rem', color: 'var(--primary-color)'}}>{pm.count} total orders via this channel</div>
                      </div>
                    ))}
                  </div>
                </section>

              </div>
            </div>
          )}

          {activeTab === 'Staff' && (
            <div className="module-container">
              <div className="module-header">
                <h2>{userStore} Staff Directory</h2>
                <div style={{display: 'flex', gap: '1rem'}}>
                  <button className="btn-primary" onClick={() => setIsAddStaffOpen(true)}>+ Add New Staff</button>
                </div>
              </div>

              <div className="dashboard-card full-width">
                <div className="tx-list">
                  <div className="tx-header">
                    <div style={{width: '20%'}}>User ID</div>
                    <div style={{width: '30%'}}>Full Name</div>
                    <div style={{width: '25%'}}>Role</div>
                    <div style={{width: '25%', textAlign: 'right'}}>Status</div>
                  </div>
                  {users.filter(u => u.store === userStore).length === 0 ? (
                    <div style={{padding: '3rem', textAlign: 'center', color: '#64748b'}}>
                      No staff members assigned to this branch.
                    </div>
                  ) : users.filter(u => u.store === userStore).map(staff => (
                    <div key={staff.id} className="tx-row">
                      <div style={{width: '20%', fontFamily: 'monospace', color: '#94a3b8'}}>{staff.id}</div>
                      <div style={{width: '30%', fontWeight: '600', color: '#fff'}}>{staff.name}</div>
                      <div style={{width: '25%'}}>
                        <span className={`status-badge staff`} 
                              style={{ 
                                background: staff.role.toLowerCase().includes('manager') ? 'rgba(56, 189, 248, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                                color: staff.role.toLowerCase().includes('manager') ? '#38bdf8' : '#34d399',
                                padding: '0.35rem 0.85rem',
                                borderRadius: '20px',
                                fontSize: '0.8rem',
                                fontWeight: '600',
                                textTransform: 'capitalize'
                              }}>
                          {staff.role}
                        </span>
                      </div>
                      <div style={{width: '25%', display: 'flex', justifyContent: 'flex-end'}}>
                        <span className="status-badge completed" style={{background: 'rgba(16, 185, 129, 0.1)', color: '#10b981'}}>
                          {staff.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
