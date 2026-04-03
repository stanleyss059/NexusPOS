import db from './database.js'
import bcrypt from 'bcryptjs'

const newUsers = [
  { id: 'MGR-002', name: 'Kwame Mensah', role: 'Store Manager', store: 'NEXUS-02 (Kumasi)', password: 'KwameManager789!' },
  { id: 'EMP-004', name: 'Ama Serwaa', role: 'Cashier', store: 'NEXUS-02 (Kumasi)', password: 'AmaCashier321#' }
]

db.serialize(() => {
  const insertUser = db.prepare(`INSERT INTO Users (user_id, name, role, password_hash, store_location) VALUES (?, ?, ?, ?, ?)`)
  
  newUsers.forEach(u => {
    const hash = bcrypt.hashSync(u.password, 10)
    insertUser.run([u.id, u.name, u.role, hash, u.store], (err) => {
      if (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
          console.log(`User ${u.id} already exists. Skipping.`)
        } else {
          console.error(`Error inserting user ${u.id}:`, err.message)
        }
      } else {
        console.log(`User ${u.id} (${u.name}) added successfully.`)
      }
    })
  })
  
  insertUser.finalize(() => {
    console.log("Finished adding Kumasi staff.")
    db.close()
  })
})
