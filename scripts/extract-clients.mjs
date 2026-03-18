import Database from 'better-sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dbPath = path.join(__dirname, '..', 'prisma', 'dev.db')
const db = new Database(dbPath)

// Get all unique client names from orders
const orders = db.prepare("SELECT id, clientName FROM 'Order' ORDER BY id").all()

// Simple Levenshtein distance
function levenshtein(a, b) {
  const m = a.length, n = b.length
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = Math.min(
        dp[i-1][j] + 1,
        dp[i][j-1] + 1,
        dp[i-1][j-1] + (a[i-1] !== b[j-1] ? 1 : 0)
      )
  return dp[m][n]
}

function similarity(a, b) {
  const maxLen = Math.max(a.length, b.length)
  if (maxLen === 0) return 1
  return 1 - levenshtein(a, b) / maxLen
}

function normalize(name) {
  return name.trim().toLowerCase().replace(/\s+/g, ' ')
}

// Group names by similarity
const clientGroups = []
const nameToGroup = new Map()

for (const order of orders) {
  const name = order.clientName || ''
  if (!name.trim()) continue

  const normalized = normalize(name)

  // Check if already assigned
  if (nameToGroup.has(normalized)) continue

  // Find matching group
  let foundGroup = null
  for (const group of clientGroups) {
    for (const alias of group.aliases) {
      if (similarity(normalized, normalize(alias)) >= 0.8) {
        foundGroup = group
        break
      }
    }
    if (foundGroup) break
  }

  if (foundGroup) {
    if (!foundGroup.aliases.includes(name.trim())) {
      foundGroup.aliases.push(name.trim())
    }
    nameToGroup.set(normalized, foundGroup)
  } else {
    const newGroup = { name: name.trim(), aliases: [name.trim()] }
    clientGroups.push(newGroup)
    nameToGroup.set(normalized, newGroup)
  }
}

console.log(`Found ${clientGroups.length} unique clients from ${orders.length} orders`)

// Insert clients
const insertClient = db.prepare(`
  INSERT INTO Client (name, aliases, createdAt, updatedAt) VALUES (?, ?, datetime('now'), datetime('now'))
`)

const updateOrder = db.prepare(`UPDATE 'Order' SET clientId = ? WHERE id = ?`)

for (const group of clientGroups) {
  const result = insertClient.run(group.name, JSON.stringify(group.aliases))
  const clientId = result.lastInsertRowid

  // Update all orders matching any alias
  for (const order of orders) {
    const orderNorm = normalize(order.clientName || '')
    for (const alias of group.aliases) {
      if (similarity(orderNorm, normalize(alias)) >= 0.8) {
        updateOrder.run(clientId, order.id)
        break
      }
    }
  }
}

// Stats
const clientCount = db.prepare("SELECT COUNT(*) as c FROM Client").get().c
const linkedOrders = db.prepare("SELECT COUNT(*) as c FROM 'Order' WHERE clientId IS NOT NULL").get().c
console.log(`Inserted ${clientCount} clients, linked ${linkedOrders}/${orders.length} orders`)

// Show top clients
const topClients = db.prepare(`
  SELECT c.name, COUNT(o.id) as orderCount, SUM(o.total) as totalSpent
  FROM Client c
  LEFT JOIN 'Order' o ON o.clientId = c.id
  GROUP BY c.id
  ORDER BY orderCount DESC
  LIMIT 15
`).all()

console.log('\nTop 15 clients:')
for (const c of topClients) {
  console.log(`  ${c.name}: ${c.orderCount} commandes, ${Math.round(c.totalSpent)}€`)
}

db.close()
