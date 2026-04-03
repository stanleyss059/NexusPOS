import db from './database.js'
import bcrypt from 'bcryptjs'

const additionalStaff = [
  // 📍 Accra Cashiers
  { id: 'EMP-005', name: 'Kofi Mensah', role: 'Cashier', store: 'NEXUS-01 (Accra)', password: 'KofiAccra123!' },
  { id: 'EMP-006', name: 'Efua Appiah', role: 'Cashier', store: 'NEXUS-01 (Accra)', password: 'EfuaAccra456#' },
  { id: 'EMP-007', name: 'Yaw Boateng', role: 'Cashier', store: 'NEXUS-01 (Accra)', password: 'YawAccra789$' },
  { id: 'EMP-008', name: 'Akua Osei', role: 'Cashier', store: 'NEXUS-01 (Accra)', password: 'AkuaAccra000@' },

  // 📍 Kumasi Cashiers
  { id: 'EMP-009', name: 'Kwadwo Asare', role: 'Cashier', store: 'NEXUS-02 (Kumasi)', password: 'KwadwoKumasi1#' },
  { id: 'EMP-010', name: 'Abena Fosua', role: 'Cashier', store: 'NEXUS-02 (Kumasi)', password: 'AbenaKumasi2#' },
  { id: 'EMP-011', name: 'Kofi Antwi', role: 'Cashier', store: 'NEXUS-02 (Kumasi)', password: 'KofiKumasi3#' },
  { id: 'EMP-012', name: 'Yaa Konadu', role: 'Cashier', store: 'NEXUS-02 (Kumasi)', password: 'YaaKumasi4#' },
]

db.serialize(() => {
  const insertUser = db.prepare(`INSERT OR IGNORE INTO Users (user_id, name, role, password_hash, store_location) VALUES (?, ?, ?, ?, ?)`)
  
  additionalStaff.forEach(u => {
    const hash = bcrypt.hashSync(u.password, 10)
    insertUser.run([u.id, u.name, u.role, hash, u.store], (err) => {
      if (err) console.error(`Error adding ${u.name}:`, err.message)
      else console.log(`Successfully added: ${u.name} (${u.id}) to ${u.store}`)
    })
  })
  
  insertUser.finalize()
})
