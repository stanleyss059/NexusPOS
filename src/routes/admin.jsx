import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { useState, useEffect } from 'react'
import './admin.css'

export const Route = createFileRoute('/admin')({
  beforeLoad: () => {
    const token = localStorage.getItem('nexus_token')
    const userStr = localStorage.getItem('nexus_user')
    if (!token || !userStr) throw redirect({ to: '/' })
    const user = JSON.parse(userStr)
    if (!user.user_id.includes('ADM')) {
      if (user.user_id.includes('MGR')) throw redirect({ to: '/manager' })
      throw redirect({ to: '/cashier' })
    }
  },
  component: AdminScreen,
})

function AdminScreen() {
  const [activeTab, setActiveTab] = useState('System Overview')
  const [users, setUsers] = useState([])
  const [products, setProducts] = useState([])
  const [sales, setSales] = useState([])
  const [adminStats, setAdminStats] = useState({ 
    globalRevenue: 0, totalSales: 0, branchStats: [],
    revenueByDate: [], monthlySales: [], categorySales: [], topProducts: [], paymentMethods: []
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [adminName, setAdminName] = useState('Root Admin')
  
  const [isAddUserOpen, setIsAddUserOpen] = useState(false)
  const [newUser, setNewUser] = useState({ name: '', role: 'Store Manager', store_location: 'NEXUS-01 (Adum)' })

  const [isAddProductOpen, setIsAddProductOpen] = useState(false)
  const [newProduct, setNewProduct] = useState({ sku: '', product_name: '', category: 'drinks', price: '', quantity: '', barcode: '' })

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
          status: 'Active',
          lastLogin: 'Never'
        })))
      }
    } catch (err) { console.error(err) }
  }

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

  const fetchSales = async () => {
    try {
      const res = await fetch('/api/sales/full')
      const data = await res.json()
      if (data.sales) setSales(data.sales)
    } catch (err) { console.error(err) }
  }

  const fetchAdminStats = async () => {
    try {
      const res = await fetch('/api/reports/admin-summary')
      const data = await res.json()
      setAdminStats(data)
    } catch (err) { console.error(err) }
  }

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await fetchAdminStats()
    setTimeout(() => setIsRefreshing(false), 600)
  }

  useEffect(() => {
    try {
      const usrStr = localStorage.getItem('nexus_user')
      if (usrStr) {
        const usr = JSON.parse(usrStr)
        setAdminName(usr.name || 'Root Admin')
      }
    } catch(e) {}
    Promise.all([fetchUsers(), fetchProducts(), fetchSales(), fetchAdminStats()]).then(() => setIsLoading(false))
  }, [])

  const handleAddUser = async (e) => {
    e.preventDefault()
    if (!newUser.name) return
    const prefix = newUser.role.includes('Manager') ? 'MGR' : newUser.role.includes('Admin') ? 'ADM' : 'EMP'
    const num = users.length + 1
    const padNum = num < 10 ? `00${num}` : num < 100 ? `0${num}` : num
    const newId = `${prefix}-${padNum}`
    try {
      await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: newId, ...newUser })
      })
      await fetchUsers()
      setIsAddUserOpen(false)
      setNewUser({ name: '', role: 'Store Manager', store_location: 'NEXUS-01 (Adum)' })
    } catch (err) { console.error(err) }
  }

  const handleDeleteUser = async (id) => {
    try {
      await fetch(`/api/users/${id}`, { method: 'DELETE' })
      fetchUsers()
    } catch (err) { console.error(err) }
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

  if (isLoading) {
    return <div style={{height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#050505', color: '#00df81'}}>LOADING SYSTEM ADMIN OVERVIEW...</div>
  }

  const adminCount = users.filter(u => u.role.includes('Admin')).length
  const managerCount = users.filter(u => u.role.includes('Manager')).length
  const staffCount = users.filter(u => !u.role.includes('Manager') && !u.role.includes('Admin')).length
  const totalRevenue = sales.reduce((acc, sale) => acc + sale.total_amount, 0)
  const activeBranches = adminStats.branchStats.filter(b => b.store_location && !b.store_location.includes('Global'))
  const lowStockProducts = products
    .filter(p => Number(p.stock) < 30)
    .sort((a, b) => Number(a.stock) - Number(b.stock))

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-logo">
          <span className="logo-nexus">NEXUS</span><br/>
          <span className="logo-admin">ADMIN PORTAL</span>
        </div>
        
        <nav className="admin-nav">
          {['System Overview', 'User Management', 'Product Management', 'Sales', 'Store Locations', 'Reports'].map(tab => (
            <button 
              key={tab} 
              className={`nav-btn ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </nav>
        
        <div className="admin-bottom-nav">
          <button onClick={() => { localStorage.clear(); window.location.href = '/' }} className="nav-btn logout" style={{width: '100%', textAlign: 'left'}}>
            Logout System
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-header">
          <div>
            <h1>{activeTab}</h1>
            <p className="subtitle">Global administrative settings and configurations.</p>
          </div>
          <div className="admin-user">
            <div className="user-info">
              <span className="user-name">{adminName}</span>
              <span className="user-role">Super Administrator</span>
            </div>
            <div className="user-avatar root-avatar">⚡</div>
          </div>
        </header>

        <div className="admin-content">
          {activeTab === 'System Overview' && (
            <>
              <section className="metrics-grid">
                <div className="metric-card">
                  <h3 className="metric-label">Global Revenue</h3>
                  <div className="metric-value">GH₵ {(adminStats.globalRevenue || 0).toLocaleString(undefined, {minimumFractionDigits: 2})}</div>
                  <div className="metric-trend positive">▲ All-time across all branches</div>
                </div>
                <div className="metric-card">
                  <h3 className="metric-label">Total Transactions</h3>
                  <div className="metric-value">{adminStats.totalSales || 0}</div>
                  <div className="metric-trend positive">▲ All-time global count</div>
                </div>
                <div className="metric-card">
                  <h3 className="metric-label">Product SKUs</h3>
                  <div className="metric-value">{products.length}</div>
                  <div className="metric-trend negative">▼ {products.filter(p => p.stock < 10).length} Low Stock</div>
                </div>
                <div className="metric-card">
                  <h3 className="metric-label">System Users</h3>
                  <div className="metric-value">{users.length}</div>
                  <div className="metric-trend positive">● {users.filter(u => u.store !== 'Global (All Stores)').length} Branch Staff</div>
                </div>
              </section>

              <div className="dashboard-grid">
                <section className="dashboard-card" style={{gridColumn: 'span 2'}}>
                  <div className="card-header">
                    <h2 style={{color: '#fff', fontSize: '1.25rem', fontWeight: 600, marginBottom: '1rem'}}>Recent Global Activity</h2>
                  </div>
                  <div className="tx-list">
                    <div className="tx-header" style={{display: 'flex', padding: '0.75rem 1rem', color: '#64748b', fontSize: '0.85rem', fontWeight: 600, textTransform: 'uppercase', borderBottom: '1px solid rgba(255,255,255,0.05)'}}>
                      <div style={{width: '20%'}}>ID</div>
                      <div style={{width: '30%'}}>Timestamp</div>
                      <div style={{width: '25%'}}>Cashier</div>
                      <div style={{width: '25%', textAlign: 'right'}}>Amount</div>
                    </div>
                    {sales.slice(0, 8).map(sale => (
                      <div key={sale.sale_id} className="tx-row" style={{display: 'flex', padding: '1rem', background: '#161b22', borderRadius: '10px', marginTop: '0.5rem'}}>
                        <div style={{width: '20%', fontFamily: 'monospace', color: '#94a3b8'}}>#S-{sale.sale_id}</div>
                        <div style={{width: '30%', color: '#94a3b8'}}>{new Date(sale.date).toLocaleString()}</div>
                        <div style={{width: '25%', fontWeight: 500}}>{sale.cashier_name || sale.user_id}</div>
                        <div style={{width: '25%', textAlign: 'right', fontWeight: 700, color: '#00df81'}}>GH₵ {sale.total_amount.toFixed(2)}</div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="dashboard-card">
                  <div className="card-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.75rem'}}>
                    <h2 style={{color: '#fff', fontSize: '1.1rem', fontWeight: 700, margin: 0}}>Low Stock Products</h2>
                    <span style={{color: '#64748b', fontSize: '0.85rem', fontWeight: 600}}>
                      &lt; 30 units ({lowStockProducts.length})
                    </span>
                  </div>

                  <div style={{display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '1rem'}}>
                    {lowStockProducts.length === 0 ? (
                      <p style={{color: '#64748b', margin: 0}}>All products are sufficiently stocked.</p>
                    ) : (
                      lowStockProducts.slice(0, 10).map(p => (
                        <div
                          key={p.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '0.75rem 0.85rem',
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid rgba(255,255,255,0.06)',
                            borderRadius: '10px',
                            gap: '0.75rem'
                          }}
                        >
                          <div style={{minWidth: 0}}>
                            <div style={{fontWeight: 700, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
                              {p.name}
                            </div>
                            <div style={{color: '#64748b', fontSize: '0.8rem', fontFamily: 'monospace'}}>
                              {p.sku}
                            </div>
                          </div>

                          <div style={{textAlign: 'right'}}>
                            <div style={{fontWeight: 900, color: Number(p.stock) < 10 ? '#ef4444' : '#fbbf24'}}>
                              {p.stock}
                            </div>
                            <div style={{color: '#64748b', fontSize: '0.75rem'}}>units</div>
                          </div>
                        </div>
                      ))
                    )}

                    {lowStockProducts.length > 10 && (
                      <p style={{color: '#64748b', margin: '0.25rem 0 0', fontSize: '0.85rem'}}>
                        Showing 10 of {lowStockProducts.length}. See “Product Management” for full catalog.
                      </p>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}

          {activeTab === 'User Management' && (
            <div className="admin-module">
              <div className="module-header">
                <div className="stats-row">
                  <div className="stat-pill"><span className="dot admin"></span> {adminCount} Super Admin</div>
                  <div className="stat-pill"><span className="dot manager"></span> {managerCount} Managers</div>
                  <div className="stat-pill"><span className="dot staff"></span> {staffCount} Staff Members</div>
                </div>
                <button className="btn-primary" onClick={() => setIsAddUserOpen(true)}>+ Add New User Staff</button>
              </div>

              <div className="data-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>User ID</th>
                      <th>Full Name</th>
                      <th>Assigned Role</th>
                      <th>Location</th>
                      <th className="action-col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(user => (
                      <tr key={user.id}>
                        <td className="cell-id">{user.id}</td>
                        <td className="cell-name">{user.name}</td>
                        <td>
                          <span className={`role-badge ${user.role.replace(' ', '-').toLowerCase()}`}>
                            {user.role}
                          </span>
                        </td>
                        <td className="cell-store">{user.store}</td>
                        <td className="action-col">
                          <button className="btn-icon delete" onClick={() => handleDeleteUser(user.id)} disabled={user.role === 'Super Admin'}>🗑</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'Product Management' && (
            <div className="admin-module">
              <div className="module-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #333', paddingBottom: '1rem'}}>
                <h2>Global Product Catalog</h2>
                <button className="btn-primary" onClick={() => setIsAddProductOpen(true)}>+ Add New Global Product</button>
              </div>

              <div className="data-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Product Name</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Global Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map(item => (
                      <tr key={item.id}>
                        <td className="cell-id">{item.sku.replace(/\n/g, '')}</td>
                        <td className="cell-name">{item.name.replace(/\n/g, ' ')}</td>
                        <td style={{textTransform: 'capitalize'}}>{item.category}</td>
                        <td style={{color: '#00df81', fontWeight: 'bold'}}>GH₵ {item.price.toFixed(2)}</td>
                        <td style={{fontWeight: '700'}}>{item.stock} Units</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'Sales' && (
            <div className="admin-module">
              <div className="module-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #333', paddingBottom: '1rem'}}>
                <h2>Global Sales Transactions</h2>
                <div className="stats-row">
                  <div className="stat-pill">Total: {sales.length} transactions</div>
                  <div className="stat-pill" style={{color: '#00df81'}}>GH₵ {(adminStats.globalRevenue||0).toLocaleString(undefined,{minimumFractionDigits:2})} Revenue</div>
                </div>
              </div>

              <div className="data-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Sale ID</th>
                      <th>Date</th>
                      <th>Cashier</th>
                      <th>Branch</th>
                      <th>Total Amount</th>
                      <th>Method</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sales.map(sale => (
                      <tr key={sale.sale_id}>
                        <td className="cell-id">TXN-{sale.sale_id}</td>
                        <td className="cell-time">{new Date(sale.date).toLocaleString()}</td>
                        <td>{sale.cashier_name || sale.user_id}</td>
                        <td style={{color: '#94a3b8', fontSize: '0.8rem'}}>{sale.store_location}</td>
                        <td style={{color: '#00df81', fontWeight: 'bold'}}>GH₵ {sale.total_amount.toFixed(2)}</td>
                        <td>
                          <span className="role-badge cashier" style={{textTransform: 'uppercase', fontSize: '0.7rem'}}>
                            {sale.payment_method}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'Store Locations' && (
            <div className="admin-module">
              <div className="module-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #333', paddingBottom: '1rem'}}>
                <h2>Registered Store Branches</h2>
                <div className="stats-row" style={{gap: '0.75rem'}}>
                  <div className="stat-pill"><span className="dot" style={{background: '#22c55e'}}></span> {activeBranches.length} Active</div>
                </div>
              </div>

              <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.5rem'}}>
                {/* Dynamic Branch Cards from DB */}
                {activeBranches.map((branch, i) => (
                  <div key={i} style={{background: 'rgba(20, 25, 33, 0.8)', border: '1px solid rgba(0, 223, 129, 0.2)', borderRadius: '16px', padding: '1.75rem', position: 'relative', overflow: 'hidden'}}>
                    <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: '4px', background: 'linear-gradient(90deg, #00df81, #00c06d)'}}></div>
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem'}}>
                      <div>
                        <h3 style={{fontSize: '1.2rem', fontWeight: 700, color: '#fff', marginBottom: '0.25rem'}}>{branch.store_location?.split('(')[0]?.trim()}</h3>
                        <p style={{color: '#8b949e', fontSize: '0.85rem'}}>{branch.store_location?.match(/\(([^)]+)\)/)?.[1] || 'Main'} Branch</p>
                      </div>
                      <span style={{background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', padding: '0.3rem 0.8rem', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 600}}>● Active</span>
                    </div>
                    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem'}}>
                      <div style={{background: 'rgba(15, 18, 24, 0.6)', padding: '0.75rem', borderRadius: '10px'}}>
                        <p style={{color: '#64748b', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.25rem'}}>Managers</p>
                        <p style={{color: '#fff', fontWeight: 600, fontSize: '0.9rem'}}>{branch.manager_count} Assigned</p>
                      </div>
                      <div style={{background: 'rgba(15, 18, 24, 0.6)', padding: '0.75rem', borderRadius: '10px'}}>
                        <p style={{color: '#64748b', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.25rem'}}>Cashiers</p>
                        <p style={{color: '#fff', fontWeight: 600, fontSize: '0.9rem'}}>{branch.cashier_count} Staff</p>
                      </div>
                      <div style={{background: 'rgba(15, 18, 24, 0.6)', padding: '0.75rem', borderRadius: '10px'}}>
                        <p style={{color: '#64748b', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.25rem'}}>Total Sales</p>
                        <p style={{color: '#00df81', fontWeight: 600, fontSize: '0.9rem'}}>{branch.sales_count} Orders</p>
                      </div>
                      <div style={{background: 'rgba(15, 18, 24, 0.6)', padding: '0.75rem', borderRadius: '10px'}}>
                        <p style={{color: '#64748b', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.25rem'}}>Revenue</p>
                        <p style={{color: '#00df81', fontWeight: 700, fontSize: '0.9rem'}}>GH₵ {(branch.revenue || 0).toLocaleString(undefined, {minimumFractionDigits: 2})}</p>
                      </div>
                    </div>
                    <div style={{borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                      <span style={{color: '#64748b', fontSize: '0.8rem'}}>📍 {branch.store_location}</span>
                      <span style={{color: '#00df81', fontSize: '0.8rem', fontWeight: 600}}>● Operational</span>
                    </div>
                  </div>
                ))}

              </div>
            </div>
          )}

          {activeTab === 'Reports' && (
            <div className="admin-module">
              <div className="module-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #333', paddingBottom: '1rem'}}>
                <h2>Global System Analytics & Reports</h2>
                <div style={{display: 'flex', gap: '1rem'}}>
                  <button className="btn-primary" onClick={handleRefresh}>
                    {isRefreshing ? 'Refreshing...' : 'Refresh Data'}
                  </button>
                </div>
              </div>

              <div className="dashboard-grid">
                <section className="dashboard-card chart-card" style={{gridColumn: 'span 2'}}>
                  <div className="card-header">
                    <h2>Global Revenue Trend (Last 30 Days)</h2>
                    <div className="chart-filter">GHS Daily Totals</div>
                  </div>
                  <div style={{height: '300px', width: '100%', position: 'relative', padding: '1rem 0'}}>
                    {adminStats.revenueByDate?.length > 0 ? (
                        <svg viewBox="0 0 1000 300" style={{width: '100%', height: '100%', overflow: 'visible'}}>
                        <defs>
                          <linearGradient id="chartGradientGlobal" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#00df81" stopOpacity="0.3" />
                            <stop offset="100%" stopColor="#00df81" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <line x1="0" y1="0" x2="1000" y2="0" stroke="rgba(255,255,255,0.05)" />
                        <line x1="0" y1="100" x2="1000" y2="100" stroke="rgba(255,255,255,0.05)" />
                        <line x1="0" y1="200" x2="1000" y2="200" stroke="rgba(255,255,255,0.05)" />
                        <polyline
                          fill="url(#chartGradientGlobal)"
                          stroke="none"
                          points={`0,300 ${[...adminStats.revenueByDate].reverse().map((d, i) => `${(i / (adminStats.revenueByDate.length - 1)) * 1000},${300 - (d.total / Math.max(...adminStats.revenueByDate.map(rv => rv.total), 1)) * 250}`).join(' ')} 1000,300`}
                        />
                        <polyline
                          fill="none"
                          stroke="#00df81"
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={[...adminStats.revenueByDate].reverse().map((d, i) => `${(i / (adminStats.revenueByDate.length - 1)) * 1000},${300 - (d.total / Math.max(...adminStats.revenueByDate.map(rv => rv.total), 1)) * 250}`).join(' ')}
                        />
                      </svg>
                    ) : <p style={{textAlign: 'center', color: '#64748b', padding: '4rem'}}>No historical data to visualize yet.</p>}
                  </div>
                </section>

                <section className="dashboard-card">
                  <div className="card-header">
                    <h2>Monthly Sales (From January)</h2>
                  </div>
                  <div style={{marginTop: '1rem'}}>
                    {adminStats.monthlySales?.length > 0 ? (
                      <>
                        {/* Bar chart */}
                        <div style={{height: '220px', width: '100%', position: 'relative', padding: '0.25rem 0 0.75rem'}}>
                          {(() => {
                            const rows = adminStats.monthlySales.map((m) => ({
                              month: String(m.month),
                              total: Number(m.total) || 0,
                              count: Number(m.count) || 0,
                            }))
                            const maxTotal = Math.max(...rows.map((r) => r.total), 1)
                            const n = Math.max(rows.length, 1)
                            const chartW = 1000
                            const chartH = 220
                            const bottomPad = 28
                            const innerH = chartH - bottomPad
                            const gap = 14
                            const barW = Math.max(10, Math.floor((chartW - gap * (n + 1)) / n))

                            const monthLabel = (yyyyMm) => {
                              const mm = yyyyMm.slice(5, 7)
                              const map = {
                                '01': 'Jan',
                                '02': 'Feb',
                                '03': 'Mar',
                                '04': 'Apr',
                                '05': 'May',
                                '06': 'Jun',
                                '07': 'Jul',
                                '08': 'Aug',
                                '09': 'Sep',
                                '10': 'Oct',
                                '11': 'Nov',
                                '12': 'Dec',
                              }
                              return map[mm] || yyyyMm
                            }

                            return (
                              <svg viewBox={`0 0 ${chartW} ${chartH}`} style={{width: '100%', height: '100%', overflow: 'visible'}}>
                                <line x1="0" y1={innerH} x2={chartW} y2={innerH} stroke="rgba(255,255,255,0.06)" />
                                <line x1="0" y1={Math.round(innerH * 0.66)} x2={chartW} y2={Math.round(innerH * 0.66)} stroke="rgba(255,255,255,0.03)" />
                                <line x1="0" y1={Math.round(innerH * 0.33)} x2={chartW} y2={Math.round(innerH * 0.33)} stroke="rgba(255,255,255,0.03)" />

                                {rows.map((r, i) => {
                                  const h = Math.max(2, Math.round((r.total / maxTotal) * (innerH - 8)))
                                  const x = gap + i * (barW + gap)
                                  const y = innerH - h
                                  const label = monthLabel(r.month)
                                  return (
                                    <g key={r.month}>
                                      <rect
                                        x={x}
                                        y={y}
                                        width={barW}
                                        height={h}
                                        rx="10"
                                        fill="rgba(0,223,129,0.85)"
                                        stroke="rgba(0,223,129,0.35)"
                                      >
                                        <title>{`${r.month} • GH₵ ${r.total.toLocaleString(undefined, { minimumFractionDigits: 2 })} • ${r.count} tx`}</title>
                                      </rect>
                                      <text
                                        x={x + barW / 2}
                                        y={innerH + 18}
                                        textAnchor="middle"
                                        fill="rgba(148,163,184,0.9)"
                                        fontSize="20"
                                        fontWeight="700"
                                      >
                                        {label}
                                      </text>
                                    </g>
                                  )
                                })}
                              </svg>
                            )
                          })()}
                        </div>

                        {/* Monthly list */}
                        <div className="tx-list" style={{gap: '0.75rem', marginTop: '0.25rem'}}>
                          {adminStats.monthlySales.map((m, i) => (
                            <div key={i} style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem', background: 'rgba(255,255,255,0.03)', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.06)'}}>
                              <div>
                                <div style={{fontWeight: 800, color: '#fff'}}>{m.month}</div>
                                <div style={{color: '#64748b', fontSize: '0.85rem'}}>{m.count} transactions</div>
                              </div>
                              <div style={{textAlign: 'right'}}>
                                <div style={{color: '#00df81', fontWeight: 900}}>GH₵ {(Number(m.total) || 0).toLocaleString(undefined, {minimumFractionDigits: 2})}</div>
                                <div style={{color: '#64748b', fontSize: '0.75rem'}}>revenue</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <p style={{textAlign: 'center', color: '#64748b', padding: '2.5rem 1rem'}}>No monthly sales data yet.</p>
                    )}
                  </div>
                </section>

                <section className="dashboard-card">
                  <div className="card-header">
                    <h2>Global Top Selling Products</h2>
                  </div>
                  <div className="top-items-list" style={{display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '1rem'}}>
                    {adminStats.topProducts?.map((p, i) => (
                      <div key={i} className="top-item" style={{display: 'flex', justifyContent: 'space-between', padding: '0.75rem', background: 'rgba(255,255,255,0.03)', borderRadius: '8px'}}>
                        <span>{p.product_name}</span>
                        <span style={{color: '#94a3b8'}}>{p.total_sold} units sold</span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="dashboard-card">
                  <div className="card-header">
                    <h2>Global Category Performance</h2>
                  </div>
                  <div className="tx-list" style={{gap: '1rem', marginTop: '1rem'}}>
                    {adminStats.categorySales?.map((cat, i) => (
                      <div key={i} style={{marginBottom: '0.8rem'}}>
                        <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.9rem'}}>
                          <span style={{textTransform: 'capitalize'}}>{cat.category}</span>
                          <span style={{color: '#00df81', fontWeight: 'bold'}}>GH₵ {cat.revenue.toFixed(2)}</span>
                        </div>
                        <div style={{height: '8px', background: '#1c2128', borderRadius: '4px', overflow: 'hidden'}}>
                          <div style={{
                                height: '100%', 
                                width: `${(cat.revenue / Math.max(...adminStats.categorySales.map(c => c.revenue), 1)) * 100}%`,
                                background: 'linear-gradient(90deg, #38bdf8, #00df81)',
                                borderRadius: '4px'
                              }}></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {activeTab !== 'User Management' && activeTab !== 'Product Management' && activeTab !== 'Store Locations' && activeTab !== 'Sales' && activeTab !== 'System Overview' && activeTab !== 'Reports' && (
            <div className="placeholder-screen">
              <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="placeholder-icon"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
              <h2>{activeTab}</h2>
              <p>System configuration panel is locked or under construction.</p>
            </div>
          )}
        </div>
      </main>

      {/* Add User Modal */}
      {isAddUserOpen && (
        <div className="overlay-backdrop">
          <div className="modal-container">
            <h2>Add New User Staff Account</h2>
            <form onSubmit={handleAddUser} className="form-layout">
              <div className="input-group">
                <label>Full Name</label>
                <input required value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})} placeholder="e.g. Michael Scott" />
              </div>
              <div className="input-row split">
                <div className="input-group">
                  <label>Role</label>
                  <select value={newUser.role} onChange={e => setNewUser({...newUser, role: e.target.value})}>
                    <option>Store Manager</option>
                    <option>Cashier</option>
                    <option>Super Admin</option>
                  </select>
                </div>
                <div className="input-group">
                  <label>Store Location</label>
                  <select value={newUser.store_location} onChange={e => setNewUser({...newUser, store_location: e.target.value})}>
                    <option>NEXUS-01 (Adum)</option>
                    <option>NEXUS-02 (Tech)</option>
                    <option>Global (All Stores)</option>
                  </select>
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setIsAddUserOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Create Account</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {isAddProductOpen && (
        <div className="overlay-backdrop">
          <div className="modal-container" style={{maxWidth: '550px'}}>
            <h2>Add Global Product</h2>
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
                  <label>Barcode ID</label>
                  <input required value={newProduct.barcode} onChange={e => setNewProduct({...newProduct, barcode: e.target.value})} placeholder="e.g. 12345678" />
                </div>
              </div>

              <div className="input-row split">
                <div className="input-group">
                  <label>Retail Price (GH₵)</label>
                  <input type="number" step="0.01" required value={newProduct.price} onChange={e => setNewProduct({...newProduct, price: parseFloat(e.target.value)})} placeholder="0.00" />
                </div>
                <div className="input-group">
                  <label>Initial Stock Count</label>
                  <input type="number" required value={newProduct.quantity} onChange={e => setNewProduct({...newProduct, quantity: parseInt(e.target.value)})} placeholder="0" />
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setIsAddProductOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Append to Database</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
