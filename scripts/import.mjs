import Database from 'better-sqlite3'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const dbPath = resolve(__dirname, '..', 'prisma', 'dev.db')
const dataPath = resolve(__dirname, '..', 'extracted_data.json')

const db = new Database(dbPath)
const data = JSON.parse(readFileSync(dataPath, 'utf-8'))

function cleanDate(raw) {
  if (!raw) return null
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  const fr = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (fr) return `${fr[3]}-${fr[2].padStart(2,'0')}-${fr[1].padStart(2,'0')}`
  return null
}

function normPM(m) {
  if (!m) return 'X'
  const l = m.trim().toLowerCase()
  if (l === 'x' || l === '' || l === 'nan') return 'X'
  if (l === 'paypal') return 'PayPal'
  if (l === 'paylib') return 'Paylib'
  if (l === 'espèce' || l === 'espece' || l === 'liquide') return 'Espèce'
  if (l === 'apple pay') return 'Apple Pay'
  return m.trim()
}

function normStatus(s) {
  if (!s) return 'A faire'
  const l = s.trim().toLowerCase()
  if (l === 'ok') return 'OK'
  if (l === 'a faire' || l === 'à faire') return 'A faire'
  if (l === 'x') return 'X'
  if (l === '0') return 'OK'
  return s.trim()
}

// Clear tables
db.exec('DELETE FROM "Order"')
db.exec('DELETE FROM "Expense"')
db.exec('DELETE FROM "DistributionCategory"')
db.exec('DELETE FROM "Recipe"')
db.exec('DELETE FROM "MoneyDistribution"')

// Import orders
const insertOrder = db.prepare(`
  INSERT INTO "Order" (orderDate, clientName, description, price, deliveryFee, firstPayment, firstPaymentMethod, remaining, balancePaid, balancePaymentMethod, status, total, month, year, createdAt, updatedAt)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
`)

let orderCount = 0
let orderSkipped = 0

for (const o of data.orders) {
  const date = cleanDate(o.order_date)
  if (!date) { orderSkipped++; continue }

  const price = Number(o.price) || 0
  const deliveryFee = Number(o.delivery_fee) || 0
  const total = (Number(o.total) > 0) ? Number(o.total) : price + deliveryFee
  const remaining = Number(o.remaining) || 0
  const balancePaid = remaining === 0 || o.balance_paid === true ? 1 : 0

  insertOrder.run(
    date,
    (o.client_name || '').trim(),
    (o.description || '').trim(),
    price,
    deliveryFee,
    Number(o.first_payment) || 0,
    normPM(o.first_payment_method),
    remaining,
    balancePaid,
    normPM(o.balance_payment_method),
    normStatus(o.status),
    total,
    o.month,
    o.year
  )
  orderCount++
}

console.log(`Imported ${orderCount} orders (skipped ${orderSkipped})`)

// Import expenses
const insertExpense = db.prepare(`
  INSERT INTO "Expense" (expenseDate, store, item, paymentMethod, amount, reimbursed, month, year, createdAt, updatedAt)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
`)

let expenseCount = 0
let expenseSkipped = 0

for (const e of data.expenses) {
  const date = cleanDate(e.expense_date)
  if (!date) { expenseSkipped++; continue }
  const amount = Number(e.amount) || 0
  if (!amount) { expenseSkipped++; continue }

  insertExpense.run(
    date,
    (e.store || '').trim(),
    (e.item || '').trim(),
    normPM(e.payment_method),
    amount,
    e.reimbursed ? 1 : 0,
    e.month,
    e.year
  )
  expenseCount++
}

console.log(`Imported ${expenseCount} expenses (skipped ${expenseSkipped})`)

// Distribution categories
const insertCat = db.prepare(`INSERT INTO "DistributionCategory" (name, percentage, "order") VALUES (?, ?, ?)`)
insertCat.run('Budget gâteau', 30, 1)
insertCat.run('Épargne', 30, 2)
insertCat.run('Pour moi', 40, 3)
console.log('Inserted 3 distribution categories')

db.close()
console.log('Import complete!')
