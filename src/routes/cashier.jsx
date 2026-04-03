import { createFileRoute, redirect } from '@tanstack/react-router'
import { useState, useEffect, useRef } from 'react'
import './cashier.css'

export const Route = createFileRoute('/cashier')({
  beforeLoad: () => {
    const token = localStorage.getItem('nexus_token')
    const userStr = localStorage.getItem('nexus_user')
    if (!token || !userStr) throw redirect({ to: '/' })
    const user = JSON.parse(userStr)
    if (!user.user_id.includes('EMP')) {
      if (user.user_id.includes('ADM')) throw redirect({ to: '/admin' })
      if (user.user_id.includes('MGR')) throw redirect({ to: '/manager' })
    }
  },
  component: CashierScreen,
})

const CATEGORIES = ['All', 'Drinks', 'Snacks', 'Dairy', 'Bakery']

function CashierScreen() {
  const [activeCategory, setActiveCategory] = useState('All')
  const [cart, setCart] = useState([])
  
  // Dynamic API State
  const [products, setProducts] = useState([])
  const [customersList, setCustomersList] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const searchInputRef = useRef(null)
  
  const [paymentStep, setPaymentStep] = useState(null)
  const [completedOrder, setCompletedOrder] = useState(null)
  const [currentUser, setCurrentUser] = useState(null)
  
  // Paystack Payment States
  const [isProcessingPayment, setIsProcessingPayment] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [customerSearch, setCustomerSearch] = useState('')

  // Fetch Live Data
  const fetchProducts = async () => {
    try {
      const res = await fetch('/api/products')
      const data = await res.json()
      if (data.products) {
        const p = data.products.map(prod => ({
          id: prod.product_id,
          sku: prod.sku,
          name: prod.product_name,
          category: prod.category,
          price: prod.price,
          stock: prod.quantity,
          lowStock: prod.quantity < 10
        }))
        setProducts(p)
      }
    } catch (err) { console.error("Error fetching products:", err) }
  }

  const fetchCustomers = async () => {
    try {
      const res = await fetch('/api/customers')
      const data = await res.json()
      if (data.customers) {
        const c = data.customers.map(cust => ({
          id: cust.customer_id,
          name: cust.name,
          phone: cust.phone,
          points: cust.loyalty_points
        }))
        setCustomersList(c)
      }
    } catch (err) { console.error("Error fetching customers:", err) }
  }

  useEffect(() => {
    // Set current user from localStorage
    const userStr = localStorage.getItem('nexus_user')
    if (userStr) {
      setCurrentUser(JSON.parse(userStr))
    }
    
    Promise.all([fetchProducts(), fetchCustomers()]).then(() => setIsLoading(false))
  }, [])

  const filteredProducts = activeCategory === 'All' 
    ? products 
    : products.filter(p => p.category.toLowerCase() === activeCategory.toLowerCase())

  const addToCart = (product) => {
    if (product.stock <= 0) return alert("Out of stock!")
    
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id)
      if (existing) {
        if (existing.qty >= product.stock) return prev // Can't add more than stock
        return prev.map(item => item.id === product.id ? { ...item, qty: item.qty + 1 } : item)
      }
      return [...prev, { ...product, qty: 1 }]
    })
  }

  const updateQty = (id, delta) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = item.qty + delta
        if (newQty > item.stock) return item // Block exceeding stock
        return newQty > 0 ? { ...item, qty: newQty } : item
      }
      return item
    }).filter(item => item.qty > 0))
  }

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0)
  const tax = subtotal * 0.08
  const total = subtotal + tax

  const handleSearchOpen = () => {
    setIsSearchOpen(true)
    setSearchQuery('')
  }
  
  useEffect(() => {
    if (isSearchOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [isSearchOpen])

  const handleProcessPayment = async (method) => {
    if (method === 'Mobile Money') {
      // Directly redirect to Paystack for mobile money
      await handleMobileMoneyPaystack()
      return
    }

    // Handle Cash payment only
    const newOrderNumber = `ORD-${Math.floor(1000 + Math.random() * 9000)}`
    
    const saleData = {
      sale_id: newOrderNumber,
      user_id: currentUser?.user_id || 'EMP-001', 
      customer_id: selectedCustomer ? selectedCustomer.id : null,
      total_amount: total,
      payment_method: method,
      cart_items: cart.map(item => ({ product_id: item.id, qty: item.qty, price: item.price }))
    }

    try {
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(saleData)
      })
      
      const responseBody = await res.json()
      
      if (res.ok) {
        fetchProducts()
        
        setCompletedOrder({
          ...saleData,
          items: [...cart],
          date: new Date(),
          customer: selectedCustomer,
          subtotal,
          tax,
          total,
          orderNumber: newOrderNumber,
          method
        })
        setPaymentStep('receipt')
      } else {
        alert("Transaction Failed: " + responseBody.error)
      }
    } catch (err) {
      console.error(err)
      alert("Network Error recording transaction")
    }
  }

  const handleMobileMoneyPaystack = async () => {
    setIsProcessingPayment(true)
    setPaymentStep('mobile-money-processing')

    try {
      // Create the order first
      const newOrderNumber = `ORD-${Math.floor(1000 + Math.random() * 9000)}`
      
      const saleData = {
        sale_id: newOrderNumber,
        user_id: currentUser?.user_id || 'EMP-001', 
        customer_id: selectedCustomer ? selectedCustomer.id : null,
        total_amount: total,
        payment_method: 'Mobile Money',
        cart_items: cart.map(item => ({ product_id: item.id, qty: item.qty, price: item.price }))
      }

      // Process the sale
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(saleData)
      })
      
      const responseBody = await res.json()
      
      if (!res.ok) {
        throw new Error(responseBody.error || 'Failed to create order')
      }

      // Create a default email for Paystack (required field)
      const defaultEmail = `customer@nexuspos.com`

      // Initialize Paystack payment for mobile money
      const paymentResponse = await fetch('/api/paystack/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: defaultEmail,
          amount: total * 100, // Paystack expects amount in kobo/cents
          orderId: newOrderNumber,
          callback_url: `${window.location.origin}/payment/verify`,
          metadata: {
            payment_method: 'mobile_money',
            order_amount: total
          }
        })
      })

      const paymentResult = await paymentResponse.json()

      if (paymentResult.success) {
        // Redirect to Paystack payment page (which supports mobile money)
        window.location.href = paymentResult.data.authorization_url
      } else {
        throw new Error(paymentResult.message || 'Payment initialization failed')
      }

    } catch (error) {
      console.error('Mobile Money Paystack payment error:', error)
      setPaymentError(error.message || 'Payment failed. Please try again.')
      setPaymentStep(null)
    } finally {
      setIsProcessingPayment(false)
    }
  }

  const handleNewOrder = () => {
    setCart([])
    setPaymentStep(null)
    setCompletedOrder(null)
    setSelectedCustomer(null)
    setPaymentError('')
    setIsProcessingPayment(false)
  }

  const filteredCustomers = customersList.filter(c => 
    c.name.toLowerCase().includes(customerSearch.toLowerCase()) || 
    (c.phone && c.phone.includes(customerSearch))
  )

  if (isLoading) {
    return <div style={{height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b0f15', color: '#00df81'}}>INITIALIZING POS SYSTEMS...</div>
  }

  return (
    <div className="pos-layout">
      {/* Top Navigation Bar */}
      <header className="pos-header">
        <div className="pos-logo">
          <span className="logo-nexus">NEXUS</span>
          <span className="logo-pos">POS</span>
        </div>
        <div className="pos-status">
          <span className="status-dot"></span>
          <span className="status-text">REGISTER 02 &mdash; OPEN</span>
        </div>
        <div className="pos-user" style={{display: 'flex', gap: '1rem', alignItems: 'center'}}>
          <span className="user-name">Terminal Logged In</span>
          <button onClick={() => { localStorage.clear(); window.location.href = '/' }} style={{background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', border: 'none', padding: '0.4rem 1rem', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold'}}>Logout</button>
        </div>
      </header>

      <div className="pos-main">
        {/* Left Side - Product List View */}
        <section className="pos-menu">
          
          <div className="pos-filters-row">
            <button className="search-btn" onClick={handleSearchOpen}>
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            </button>
            <div className="category-pills">
              {CATEGORIES.map(cat => (
                <button 
                  key={cat} 
                  className={`category-pill ${activeCategory === cat ? 'active' : ''}`}
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="product-table-header">
            <div className="col-sku">SKU</div>
            <div className="col-product">PRODUCT</div>
            <div className="col-category">CATEGORY</div>
            <div className="col-stock">STOCK</div>
            <div className="col-price">UNIT<br/>PRICE</div>
            <div className="col-action"></div>
          </div>

          <div className="product-list">
            {filteredProducts.map(product => (
              <div key={product.id} className={`product-row ${product.stock <= 0 ? 'out-of-stock' : ''}`}>
                <div className="col-sku">{product.sku}</div>
                <div className="col-product">{product.name}</div>
                <div className="col-category">
                  <span className={`badge category-${product.category}`}>{product.category}</span>
                </div>
                <div className="col-stock">
                  {product.stock <= 0 ? <span className="stock-empty">0</span> : product.lowStock ? (
                    <span className="stock-low">
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                      {product.stock}
                    </span>
                  ) : (
                    product.stock
                  )}
                </div>
                <div className="col-price">
                  <span className="currency">GH₵</span>
                  <span className="amount">{product.price.toFixed(2)}</span>
                </div>
                <div className="col-action">
                  <button className="btn-add" disabled={product.stock <= 0} onClick={() => addToCart(product)}>+<br/>Add</button>
                </div>
              </div>
            ))}
          </div>

          {/* Search Overlay Product */}
          {isSearchOpen && (
            <div className="search-overlay" onClick={(e) => { if(e.target === e.currentTarget) setIsSearchOpen(false) }}>
              <div className="search-overlay-content">
                <div className="search-input-wrapper">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="search-icon"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                  <input 
                    ref={searchInputRef}
                    className="search-input" 
                    placeholder="Search products by name or SKU..." 
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Escape') setIsSearchOpen(false) }}
                  />
                  <button className="close-search-btn" onClick={() => setIsSearchOpen(false)}>&times;</button>
                </div>
                
                <div className="search-results">
                  {(() => {
                    const results = products.filter(p => 
                      p.name.replace(/\n/g, ' ').toLowerCase().includes(searchQuery.toLowerCase()) || 
                      p.sku.replace(/\n/g, '').toLowerCase().includes(searchQuery.toLowerCase())
                    );
                    
                    if (results.length === 0) {
                      return <div className="no-results">No products found matching "{searchQuery}"</div>;
                    }
                    
                    return results.map(product => (
                      <div key={product.id} className="search-result-item" onClick={() => { addToCart(product); setIsSearchOpen(false); }}>
                        <div className="search-item-sku">{product.sku.replace(/\n/g, '')}</div>
                        <div className="search-item-name">{product.name.replace(/\n/g, ' ')}</div>
                        <div className="search-item-price">GH₵ {product.price.toFixed(2)}</div>
                      </div>
                    ))
                  })()}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right Side - Cart */}
        <section className="pos-sidebar">
          
          <div className="cart-customer-section">
            {selectedCustomer ? (
              <div className="selected-customer">
                 <div className="cust-info">
                   <div className="cust-name">👤 {selectedCustomer.name} (★ {selectedCustomer.points})</div>
                   <div className="cust-phone">{selectedCustomer.phone}</div>
                 </div>
                 <button className="btn-remove-cust" onClick={() => setSelectedCustomer(null)}>✕</button>
              </div>
            ) : (
              <button className="btn-attach-customer" onClick={() => setIsCustomerModalOpen(true)}>
                + Add Customer to Order
              </button>
            )}
          </div>

          <div className="cart-header">
            <h3>Current Order</h3>
          </div>

          <div className="cart-items">
            {cart.length === 0 ? (
              <div className="empty-cart">Select items to start an order</div>
            ) : (
              cart.map(item => (
                <div key={item.id} className="cart-item">
                  <div className="item-details">
                    <h5 className="item-name">{item.name.replace(/\n/g, ' ')}</h5>
                    <span className="item-price">GH₵ {item.price.toFixed(2)}</span>
                  </div>
                  <div className="item-actions">
                    <button className="qty-btn" onClick={() => updateQty(item.id, -1)}>-</button>
                    <span className="item-qty">{item.qty}</span>
                    <button className="qty-btn" onClick={() => updateQty(item.id, 1)}>+</button>
                  </div>
                  <div className="item-total">
                    GH₵ {(item.price * item.qty).toFixed(2)}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="cart-summary">
            <div className="summary-row">
              <span>Subtotal</span>
              <span>GH₵ {subtotal.toFixed(2)}</span>
            </div>
            <div className="summary-row">
              <span>Tax (8%)</span>
              <span>GH₵ {tax.toFixed(2)}</span>
            </div>
            <div className="summary-row divider"></div>
            <div className="summary-row total">
              <span>Total</span>
              <span>GH₵ {total.toFixed(2)}</span>
            </div>
          </div>

          <div className="cart-checkout">
            <button className="btn-discount">Add Discount</button>
            <button className="btn-pay" disabled={cart.length === 0} onClick={() => setPaymentStep('payment')}>
              Charge GH₵ {total.toFixed(2)}
            </button>
          </div>
        </section>
      </div>

      {/* Customer Modal Overlay */}
      {isCustomerModalOpen && (
        <div className="overlay-backdrop" onClick={(e) => { if(e.target === e.currentTarget) setIsCustomerModalOpen(false) }}>
          <div className="customer-modal">
            <div className="modal-header">
              <h2>Select Customer</h2>
              <button className="btn-close" onClick={() => setIsCustomerModalOpen(false)}>✕</button>
            </div>
            <div className="search-input-wrapper">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="search-icon"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              <input 
                autoFocus
                className="search-input" 
                placeholder="Search by name or phone..." 
                value={customerSearch}
                onChange={e => setCustomerSearch(e.target.value)}
              />
            </div>
            <div className="customer-results">
               {filteredCustomers.length === 0 ? (
                 <div className="no-results">
                   No customers found. <br/><br/>
                   <button className="btn-link">View CRM in Manager tab</button>
                 </div>
               ) : (
                 filteredCustomers.map(cust => (
                   <div key={cust.id} className="search-result-item" onClick={() => { setSelectedCustomer(cust); setIsCustomerModalOpen(false); }}>
                     <div className="search-item-name">{cust.name}</div>
                     <div className="search-item-sku">{cust.phone}</div>
                     <div className="search-item-price" style={{color: '#fbbf24', fontSize: '0.9rem'}}>★ {cust.points}</div>
                   </div>
                 ))
               )}
            </div>
          </div>
        </div>
      )}

      {/* Payment Selection Modal */}
      {paymentStep === 'payment' && (
        <div className="overlay-backdrop">
          <div className="payment-modal">
            <h2>Select Payment Method</h2>
            <h3>Total Due: GH₵ {total.toFixed(2)}</h3>
            <div className="payment-options">
              <button onClick={() => handleProcessPayment('Cash')}>💵 Cash</button>
              <button onClick={() => handleProcessPayment('Mobile Money')}>📱 Mobile Money</button>
            </div>
            <button className="btn-cancel" onClick={() => setPaymentStep(null)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Mobile Money Processing Modal */}
      {paymentStep === 'mobile-money-processing' && (
        <div className="overlay-backdrop">
          <div className="payment-modal processing-modal">
            <div className="processing-content">
              <div className="loading-spinner"></div>
              <h2>Redirecting to Payment...</h2>
              <p>Initializing mobile money payment via Paystack</p>
              <div className="payment-details">
                <p><strong>Amount:</strong> GH₵ {total.toFixed(2)}</p>
                <p><strong>Method:</strong> Mobile Money</p>
              </div>
              <div className="processing-steps">
                <div className="step completed">
                  <span className="step-icon">✓</span>
                  <span>Order Created</span>
                </div>
                <div className="step active">
                  <span className="step-icon">⏳</span>
                  <span>Initializing Payment</span>
                </div>
                <div className="step">
                  <span className="step-icon">○</span>
                  <span>Redirecting to Paystack</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {paymentStep === 'receipt' && completedOrder && (
        <div className="overlay-backdrop">
          <div className="receipt-modal">
            <div className="receipt-paper" id="printable-receipt">
              <div className="receipt-header">
                <h2>NEXUSPOS STORE</h2>
                <p>123 Commerce Avenue</p>
                <p>Adum, Ghana</p>
                <p>Tel: +233 55 123 4567</p>
                <p className="receipt-date">{new Date().toLocaleString()}</p>
              </div>

              <div className="receipt-divider"></div>

              <div className="receipt-order-info">
                <h3>ORDER INFO</h3>
                <p><strong>Order #: </strong>{completedOrder.orderNumber}</p>
                <p><strong>Cashier: </strong>{currentUser?.name || 'Employee'}</p>
                <p><strong>Payment: </strong>{completedOrder.method}</p>
                {completedOrder.customer && (
                  <p><strong>Customer: </strong>{completedOrder.customer.name || completedOrder.customer.phone}</p>
                )}
              </div>

              <div className="receipt-divider"></div>

              <div className="receipt-items">
                <h3>ITEMS</h3>
                {completedOrder.items.map((item, index) => (
                  <div key={index} className="receipt-item">
                    <span className="item-name">{item.name}</span>
                    <span className="item-qty">x{item.qty}</span>
                    <span className="item-price">GH₵{(item.price * item.qty).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="receipt-divider"></div>

              <div className="receipt-totals">
                <div className="total-row">
                  <span>Subtotal:</span>
                  <span>GH₵{completedOrder.subtotal.toFixed(2)}</span>
                </div>
                <div className="total-row">
                  <span>Tax (VAT 12.5%):</span>
                  <span>GH₵{completedOrder.tax.toFixed(2)}</span>
                </div>
                <div className="total-row grand-total">
                  <span><strong>TOTAL:</strong></span>
                  <span><strong>GH₵{completedOrder.total.toFixed(2)}</strong></span>
                </div>
              </div>

              <div className="receipt-divider"></div>

              <div className="receipt-footer">
                <p>Thank you for your purchase!</p>
                <p>Please come again</p>
                {completedOrder.method === 'Mobile Money' && completedOrder.transactionId && (
                  <p className="transaction-id">
                    <strong>Transaction ID:</strong> {completedOrder.transactionId}
                  </p>
                )}
              </div>
            </div>

            <div className="receipt-actions">
              <button onClick={handlePrintReceipt} className="btn-print">
                🖨️ Print Receipt
              </button>
              <button onClick={handleNewOrder} className="btn-new-order">
                🛒 New Order
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
