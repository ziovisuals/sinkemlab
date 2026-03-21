'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'

type Client = {
  id: number
  name: string
  orderCount: number
  totalSpent: number
  avgBasket: number
  lastOrderDate: string | null
  aliases: string[]
  tag: string
}

type FilterType = 'all' | 'top' | 'fidele' | 'nouveau'

function getTag(orderCount: number): { label: string; className: string } | null {
  if (orderCount > 10) return { label: 'TOP', className: 'badge badge-gold' }
  if (orderCount > 5) return { label: 'FIDELE', className: 'badge badge-green' }
  return null
}

function fuzzyMatch(text: string, query: string): boolean {
  const lower = text.toLowerCase()
  const q = query.toLowerCase()
  let qi = 0
  for (let i = 0; i < lower.length && qi < q.length; i++) {
    if (lower[i] === q[qi]) qi++
  }
  return qi === q.length
}

type SortKey = 'name' | 'orderCount' | 'totalSpent' | 'avgBasket' | 'lastOrderDate'
type SortDir = 'asc' | 'desc'

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }
  return dp[m][n]
}

function stringSimilarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length)
  if (maxLen === 0) return 1
  return (maxLen - levenshtein(a, b)) / maxLen
}

function nameSimilarity(a: string, b: string): number {
  const na = a.trim().toLowerCase().replace(/[^a-zà-ÿ\s]/g, '')
  const nb = b.trim().toLowerCase().replace(/[^a-zà-ÿ\s]/g, '')

  // 1. Direct string similarity
  const directScore = stringSimilarity(na, nb)

  // 2. Word-level comparison (handles reversed names: "Elmine Raheliarisoa" vs "Raheliarisoa Elmine")
  const wordsA = na.split(/\s+/).filter(Boolean)
  const wordsB = nb.split(/\s+/).filter(Boolean)

  // Check if words match in any order (fuzzy per-word)
  let wordMatchScore = 0
  if (wordsA.length > 0 && wordsB.length > 0) {
    const longer = wordsA.length >= wordsB.length ? wordsA : wordsB
    const shorter = wordsA.length < wordsB.length ? wordsA : wordsB
    const usedIndices = new Set<number>()
    let totalMatch = 0

    for (const sw of shorter) {
      let bestScore = 0
      let bestIdx = -1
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

    // Score = ratio of matched words weighted by similarity
    wordMatchScore = totalMatch / Math.max(wordsA.length, wordsB.length)

    // Bonus: if one name is a subset of the other (e.g. "Darine Ketia" vs "Darine Ketia Pesse")
    if (shorter.length < longer.length && totalMatch >= shorter.length * 0.8) {
      wordMatchScore = Math.max(wordMatchScore, 0.75)
    }
  }

  // 3. First-name only comparison for short names
  let firstNameScore = 0
  if (wordsA.length > 0 && wordsB.length > 0) {
    // Compare first words of each
    firstNameScore = stringSimilarity(wordsA[0], wordsB[0])
    // Only count if first names are very similar AND one has more parts
    if (firstNameScore > 0.85 && wordsA.length !== wordsB.length) {
      firstNameScore = Math.max(firstNameScore * 0.7, wordMatchScore)
    } else {
      firstNameScore = 0
    }
  }

  return Math.max(directScore, wordMatchScore, firstNameScore)
}

type DuplicatePair = { a: Client; b: Client; score: number }

function findDuplicates(clients: Client[]): DuplicatePair[] {
  const pairs: DuplicatePair[] = []
  for (let i = 0; i < clients.length; i++) {
    for (let j = i + 1; j < clients.length; j++) {
      const score = nameSimilarity(clients[i].name, clients[j].name)
      if (score > 0.65) {
        pairs.push({ a: clients[i], b: clients[j], score })
      }
    }
  }
  return pairs.sort((x, y) => y.score - x.score)
}

export default function ClientsPage() {
  const router = useRouter()
  const [clients, setClients] = useState<Client[]>([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterType>('all')
  const [loading, setLoading] = useState(true)
  const [sortKey, setSortKey] = useState<SortKey>('orderCount')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [showMerge, setShowMerge] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const fetchClients = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/clients')
    const data = await res.json()
    setClients(data)
    setLoading(false)
  }, [])

  useEffect(() => { fetchClients() }, [fetchClients])

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir(key === 'name' ? 'asc' : 'desc')
    }
  }

  const totalClients = clients.length
  const fideleClients = clients.filter(c => c.orderCount > 5).length
  const topClients = clients.filter(c => c.orderCount > 10).length

  const filtered = clients
    .filter(c => {
      if (filter === 'top') return c.orderCount > 10
      if (filter === 'fidele') return c.orderCount > 5 && c.orderCount <= 10
      if (filter === 'nouveau') return c.orderCount <= 5
      return true
    })
    .filter(c => {
      if (!search) return true
      return fuzzyMatch(c.name, search)
    })
    .sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1
      if (sortKey === 'name') return dir * a.name.localeCompare(b.name)
      if (sortKey === 'lastOrderDate') {
        const da = a.lastOrderDate || ''
        const db = b.lastOrderDate || ''
        return dir * da.localeCompare(db)
      }
      return dir * ((a[sortKey] as number) - (b[sortKey] as number))
    })

  const fmt = (n: number) => (n ?? 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const fmtDate = (d: string | null) => {
    if (!d) return '-'
    return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  const filters: { key: FilterType; label: string }[] = [
    { key: 'all', label: 'Tous' },
    { key: 'top', label: 'Top' },
    { key: 'fidele', label: 'Fidele' },
    { key: 'nouveau', label: 'Nouveau' },
  ]

  return (
    <div>
      <h1 style={{ margin: '0 0 24px', fontSize: '1.6rem', fontFamily: "var(--font-playfair), 'Playfair Display', serif" }}>
        Clients
      </h1>

      {/* Stats row */}
      <div className="grid-3-cols" style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>
        <div className="card" style={{ textAlign: 'center', padding: '20px 16px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>
            Total clients
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--accent-brown)', fontFamily: "var(--font-playfair), 'Playfair Display', serif" }}>
            {totalClients}
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: '20px 16px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>
            Clients fideles (&gt;5 cmd)
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--accent-green)', fontFamily: "var(--font-playfair), 'Playfair Display', serif" }}>
            {fideleClients}
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: '20px 16px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>
            Top clients (&gt;10 cmd)
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--accent-gold)', fontFamily: "var(--font-playfair), 'Playfair Display', serif" }}>
            {topClients}
          </div>
        </div>
      </div>

      {/* Search + Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          className="form-input"
          type="text"
          placeholder="Rechercher un client..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ flex: 1, minWidth: 200 }}
        />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {filters.map(f => (
            <button
              key={f.key}
              className={filter === f.key ? 'btn btn-primary' : 'btn btn-secondary'}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
          <button className="btn btn-gold" onClick={() => setShowMerge(true)}
            style={{ fontSize: '0.8rem' }}>
            Fusionner doublons
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="card" style={{ overflowX: 'auto' }}>
        {loading ? (
          <p style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 24 }}>Chargement...</p>
        ) : filtered.length === 0 ? (
          <p style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 24 }}>Aucun client trouve.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                {([
                  { key: 'name' as SortKey, label: 'Nom', align: 'left' },
                  { key: 'orderCount' as SortKey, label: 'Nb commandes', align: 'center' },
                  { key: 'totalSpent' as SortKey, label: 'Total dépensé', align: 'right' },
                  { key: 'avgBasket' as SortKey, label: 'Panier moyen', align: 'right' },
                  { key: 'lastOrderDate' as SortKey, label: 'Dernière commande', align: 'center' },
                ] as const).map(col => (
                  <th
                    key={col.key}
                    style={{ textAlign: col.align as 'left' | 'center' | 'right', cursor: 'pointer', userSelect: 'none' }}
                    onClick={() => toggleSort(col.key)}
                  >
                    {col.label} {sortKey === col.key ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                  </th>
                ))}
                <th style={{ textAlign: 'center' }}>Tag</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(client => {
                const tag = getTag(client.orderCount)
                return (
                  <tr
                    key={client.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => router.push(`/clients/${client.id}`)}
                  >
                    <td style={{ fontWeight: 600 }}>{client.name}</td>
                    <td style={{ textAlign: 'center' }}>{client.orderCount}</td>
                    <td style={{ textAlign: 'right' }}>{fmt(client.totalSpent)} &euro;</td>
                    <td style={{ textAlign: 'right' }}>{fmt(client.avgBasket)} &euro;</td>
                    <td style={{ textAlign: 'center' }}>{fmtDate(client.lastOrderDate)}</td>
                    <td style={{ textAlign: 'center' }}>
                      {tag ? (
                        <span className={tag.className}>{tag.label}</span>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>-</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {showMerge && (
        <MergeModal clients={clients} isMobile={isMobile} onClose={() => setShowMerge(false)} onMerged={fetchClients} />
      )}
    </div>
  )
}

function MergeModal({ clients, isMobile, onClose, onMerged }: {
  clients: Client[]; isMobile: boolean; onClose: () => void; onMerged: () => void
}) {
  const duplicates = findDuplicates(clients)
  const [merging, setMerging] = useState<string | null>(null)
  const [merged, setMerged] = useState<Set<string>>(new Set())

  const handleMerge = async (source: Client, target: Client) => {
    const key = `${source.id}-${target.id}`
    setMerging(key)
    await fetch('/api/clients/merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceId: source.id, targetId: target.id }),
    })
    setMerging(null)
    setMerged(prev => new Set(prev).add(key))
    onMerged()
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()} style={isMobile ? { padding: 16, overflowY: 'auto' } : undefined}>
      <div className="modal-content" style={{ maxWidth: 560, ...(isMobile ? { margin: 0, maxHeight: '100%' } : {}) }}>
        <h2 style={{ margin: '0 0 6px', fontSize: '1.2rem' }}>Fusionner les doublons</h2>
        <p style={{ margin: '0 0 16px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
          Noms similaires detectes. Clique pour fusionner les commandes sous un seul profil.
        </p>

        {duplicates.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-secondary)' }}>
            Aucun doublon detecte !
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 420, overflowY: 'auto' }}>
            {duplicates.map(({ a, b, score }) => {
              const key = `${a.id}-${b.id}`
              const isMerged = merged.has(key) || merged.has(`${b.id}-${a.id}`)
              if (isMerged) return null

              return (
                <div key={key} style={{
                  padding: 14, borderRadius: 10, border: '1px solid var(--border-color)',
                  background: 'var(--bg-card)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>{a.name}</span>
                      <span style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>({a.orderCount} cmd)</span>
                      <span style={{ color: 'var(--accent-gold)', fontSize: '0.78rem' }}>\u2194</span>
                      <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>{b.name}</span>
                      <span style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>({b.orderCount} cmd)</span>
                    </div>
                    <span style={{
                      fontSize: '0.7rem', padding: '2px 8px', borderRadius: 6,
                      background: score > 0.85 ? 'rgba(196,122,106,0.12)' : 'rgba(196,149,106,0.12)',
                      color: score > 0.85 ? 'var(--accent-red)' : 'var(--accent-brown)',
                      fontWeight: 600,
                    }}>
                      {Math.round(score * 100)}%
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      className="btn btn-primary"
                      style={{ fontSize: '0.75rem', padding: '5px 12px', flex: 1 }}
                      disabled={merging === key}
                      onClick={() => handleMerge(b, a)}
                    >
                      {merging === key ? 'Fusion...' : `Garder "${a.name}"`}
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '5px 12px', flex: 1 }}
                      disabled={merging === key}
                      onClick={() => handleMerge(a, b)}
                    >
                      {`Garder "${b.name}"`}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <button className="btn btn-secondary" onClick={onClose}>Fermer</button>
        </div>
      </div>
    </div>
  )
}
