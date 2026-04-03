import db from './database.js'

db.serialize(() => {
  db.run('BEGIN TRANSACTION')

  db.run(
    "UPDATE Users SET store_location = 'NEXUS-01 (Adum)' WHERE store_location = 'NEXUS-01 (Accra)'",
    function (err) {
      if (err) {
        console.error(err.message)
        db.run('ROLLBACK')
        process.exit(1)
      }
      console.log('Updated to NEXUS-01 (Adum):', this.changes)
    },
  )

  db.run(
    "UPDATE Users SET store_location = 'NEXUS-02 (Tech)' WHERE store_location = 'NEXUS-02 (Kumasi)'",
    function (err) {
      if (err) {
        console.error(err.message)
        db.run('ROLLBACK')
        process.exit(1)
      }
      console.log('Updated to NEXUS-02 (Tech):', this.changes)
      db.run('COMMIT')
    },
  )

  db.all(
    "SELECT store_location, COUNT(*) AS users FROM Users WHERE store_location IS NOT NULL AND store_location != '' GROUP BY store_location ORDER BY store_location",
    [],
    (err, rows) => {
      if (err) {
        console.error(err.message)
        process.exit(1)
      }
      console.log('Current store_location values:')
      rows.forEach((r) => console.log(`- ${r.store_location}: ${r.users} users`))
    },
  )
})

