import db from './database.js'

function isoDay(iso) {
  if (!iso) return null
  return String(iso).slice(0, 10)
}

db.serialize(() => {
  db.get(
    'SELECT COUNT(*) AS salesCount, MIN(date) AS minDate, MAX(date) AS maxDate FROM Sales',
    (err, row) => {
      if (err) {
        console.error(err.message)
        process.exit(1)
      }

      const minDay = isoDay(row.minDate)
      const maxDay = isoDay(row.maxDate)

      console.log('Sales count:', row.salesCount)
      console.log('Min date:', row.minDate)
      console.log('Max date:', row.maxDate)
      console.log('Min day:', minDay)
      console.log('Max day:', maxDay)
      console.log('Within Jan 01..Mar 30:', minDay >= '2026-01-01' && maxDay <= '2026-03-30')
    },
  )

  db.get('SELECT COUNT(*) AS itemsCount FROM Sales_Items', (err, row) => {
    if (err) {
      console.error(err.message)
      process.exit(1)
    }
    console.log('Sales_Items count:', row.itemsCount)
  })
})

