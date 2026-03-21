import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

// Levenshtein distance between two strings
function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))

  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }

  return dp[m][n]
}

function stringSimilarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length)
  if (maxLen === 0) return 1
  return (maxLen - levenshtein(a, b)) / maxLen
}

function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/[^a-zà-ÿ\s]/g, '')
}

function smartSimilarity(a: string, b: string): number {
  const na = normalize(a), nb = normalize(b)
  const direct = stringSimilarity(na, nb)

  const wordsA = na.split(/\s+/).filter(Boolean)
  const wordsB = nb.split(/\s+/).filter(Boolean)
  const longer = wordsA.length >= wordsB.length ? wordsA : wordsB
  const shorter = wordsA.length < wordsB.length ? wordsA : wordsB
  const usedIndices = new Set<number>()
  let totalMatch = 0

  for (const sw of shorter) {
    let bestScore = 0, bestIdx = -1
    for (let i = 0; i < longer.length; i++) {
      if (usedIndices.has(i)) continue
      const s = stringSimilarity(sw, longer[i])
      if (s > bestScore) { bestScore = s; bestIdx = i }
    }
    if (bestIdx !== -1 && bestScore > 0.6) {
      usedIndices.add(bestIdx)
      totalMatch += bestScore
    }
  }
  let wordScore = longer.length > 0 ? totalMatch / Math.max(wordsA.length, wordsB.length) : 0
  if (shorter.length < longer.length && totalMatch >= shorter.length * 0.8) {
    wordScore = Math.max(wordScore, 0.75)
  }

  return Math.max(direct, wordScore)
}

interface ClientRow {
  id: number
  name: string
  aliases: string
  phone: string | null
  instagram: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  orderCount: number
  totalSpent: number
  lastOrderDate: string | null
}

export async function GET() {
  try {
    const rows = await prisma.$queryRawUnsafe<ClientRow[]>(`
      SELECT
        c.id,
        c.name,
        c.aliases,
        c.phone,
        c.instagram,
        c.notes,
        c.createdAt,
        c.updatedAt,
        COUNT(o.id) AS orderCount,
        COALESCE(SUM(CASE WHEN o.status NOT IN ('X', 'Annulé') THEN o.total ELSE 0 END), 0) AS totalSpent,
        MAX(o.orderDate) AS lastOrderDate
      FROM Client c
      LEFT JOIN "Order" o ON o.clientId = c.id
      GROUP BY c.id
      ORDER BY orderCount DESC
    `)

    const clients = rows.map((row) => {
      const orderCount = Number(row.orderCount)
      const totalSpent = Number(row.totalSpent)
      const avgBasket = orderCount > 0 ? totalSpent / orderCount : 0

      let tag: 'top' | 'fidele' | 'nouveau'
      if (orderCount > 10) tag = 'top'
      else if (orderCount > 5) tag = 'fidele'
      else tag = 'nouveau'

      return {
        id: row.id,
        name: row.name,
        aliases: JSON.parse(row.aliases || '[]'),
        phone: row.phone,
        instagram: row.instagram,
        notes: row.notes,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        orderCount,
        totalSpent: Math.round(totalSpent * 100) / 100,
        avgBasket: Math.round(avgBasket * 100) / 100,
        lastOrderDate: row.lastOrderDate,
        tag,
      }
    })

    return NextResponse.json(clients)
  } catch (error) {
    console.error('Failed to fetch clients:', error)
    return NextResponse.json(
      { error: 'Failed to fetch clients' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, phone, instagram, notes, force } = body

    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: 'Name is required' },
        { status: 400 }
      )
    }

    // Fuzzy matching check unless force is true
    if (!force) {
      const existingClients = await prisma.client.findMany()
      const normalizedNew = normalize(name)

      for (const client of existingClients) {
        const namesToCheck = [
          normalize(client.name),
          ...(JSON.parse(client.aliases || '[]') as string[]).map(normalize),
        ]

        for (const existing of namesToCheck) {
          if (smartSimilarity(normalizedNew, existing) > 0.7) {
            return NextResponse.json(
              {
                warning: 'Potential duplicate found',
                suggestion: client,
                similarity: smartSimilarity(normalizedNew, existing),
              },
              { status: 409 }
            )
          }
        }
      }
    }

    const client = await prisma.client.create({
      data: {
        name: name.trim(),
        aliases: JSON.stringify(body.aliases ?? []),
        phone: phone ?? null,
        instagram: instagram ?? null,
        notes: notes ?? null,
      },
    })

    return NextResponse.json(client, { status: 201 })
  } catch (error) {
    console.error('Failed to create client:', error)
    return NextResponse.json(
      { error: 'Failed to create client' },
      { status: 500 }
    )
  }
}
