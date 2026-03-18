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

export default function ClientsPage() {
  const router = useRouter()
  const [clients, setClients] = useState<Client[]>([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterType>('all')
  const [loading, setLoading] = useState(true)
  const [sortKey, setSortKey] = useState<SortKey>('orderCount')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>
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
        <div style={{ display: 'flex', gap: 6 }}>
          {filters.map(f => (
            <button
              key={f.key}
              className={filter === f.key ? 'btn btn-primary' : 'btn btn-secondary'}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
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
    </div>
  )
}
