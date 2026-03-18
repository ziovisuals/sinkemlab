'use client'

import { useState, useEffect, useCallback } from 'react'

const MONTHS = ['Janv.', 'Fév.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']

type Category = { id: number; name: string; percentage: number; order: number }
type MonthStats = { month: number; profit: number }
type DistEntry = { id: number; month: number; year: number; category: string; percentage: number; amount: number; actualAmount: number | null }

export default function DistributionPage() {
  const [year, setYear] = useState(2025)
  const [categories, setCategories] = useState<Category[]>([])
  const [stats, setStats] = useState<MonthStats[]>([])
  const [distData, setDistData] = useState<DistEntry[]>([])
  const [editingActual, setEditingActual] = useState<{ month: number; category: string } | null>(null)
  const [actualValue, setActualValue] = useState('')

  const fetchData = useCallback(async () => {
    const [catRes, statsRes, distRes] = await Promise.all([
      fetch('/api/distribution/categories'),
      fetch(`/api/stats?year=${year}`),
      fetch(`/api/distribution?year=${year}`),
    ])
    setCategories(await catRes.json())
    const statsData = await statsRes.json()
    setStats(statsData.map((s: { month: number; revenue: number; expenses: number }) => ({ month: s.month, profit: s.revenue - s.expenses })))
    setDistData(await distRes.json())
  }, [year])

  useEffect(() => { fetchData() }, [fetchData])

  const getActual = (month: number, category: string) => {
    const entry = distData.find(d => d.month === month && d.category === category)
    return entry?.actualAmount
  }

  const saveActual = async (month: number, category: string) => {
    await fetch('/api/distribution', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ month, year, category, actualAmount: parseFloat(actualValue) || 0 }),
    })
    setEditingActual(null)
    fetchData()
  }

  const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR')

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: '1.6rem' }}>Répartition de l&apos;argent {year}</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          {[2024, 2025, 2026].map(y => (
            <button key={y} onClick={() => setYear(y)}
              className={y === year ? 'btn btn-primary' : 'btn btn-secondary'}>{y}</button>
          ))}
        </div>
      </div>

      {/* Theoretical Distribution */}
      <div className="card" style={{ marginBottom: 24, overflowX: 'auto' }}>
        <h3 style={{ margin: '0 0 16px', fontSize: '1rem' }}>Répartition théorique</h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>%</th>
              <th>Catégorie</th>
              {MONTHS.map(m => <th key={m} style={{ textAlign: 'center' }}>{m}</th>)}
              <th style={{ textAlign: 'center', color: 'var(--accent-gold)' }}>TOTAL</th>
            </tr>
          </thead>
          <tbody>
            {categories.map(cat => {
              const amounts = stats.map(m => Math.round(m.profit * cat.percentage / 100))
              const total = amounts.reduce((s, a) => s + a, 0)
              return (
                <tr key={cat.id}>
                  <td style={{ color: 'var(--accent-gold)', fontWeight: 600 }}>{cat.percentage}%</td>
                  <td style={{ fontWeight: 600 }}>{cat.name}</td>
                  {amounts.map((a, i) => (
                    <td key={i} style={{ textAlign: 'center' }}>{a || '-'}</td>
                  ))}
                  <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--accent-gold)' }}>{fmt(total)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Actual Tracking */}
      <div className="card" style={{ overflowX: 'auto' }}>
        <h3 style={{ margin: '0 0 8px', fontSize: '1rem' }}>Suivi réel</h3>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0 0 16px' }}>
          Double-cliquez sur une cellule pour noter le montant réellement viré/mis de côté.
        </p>
        <table className="data-table">
          <thead>
            <tr>
              <th>Catégorie</th>
              {MONTHS.map(m => <th key={m} style={{ textAlign: 'center' }}>{m}</th>)}
              <th style={{ textAlign: 'center' }}>TOTAL réel</th>
              <th style={{ textAlign: 'center' }}>Écart</th>
            </tr>
          </thead>
          <tbody>
            {categories.map(cat => {
              const theoreticalAmounts = stats.map(m => Math.round(m.profit * cat.percentage / 100))
              const totalTheoretical = theoreticalAmounts.reduce((s, a) => s + a, 0)

              return (
                <tr key={cat.id}>
                  <td style={{ fontWeight: 600 }}>{cat.name}</td>
                  {MONTHS.map((_, i) => {
                    const monthNum = i + 1
                    const actual = getActual(monthNum, cat.name)
                    const theoretical = theoreticalAmounts[i]
                    const isEditing = editingActual?.month === monthNum && editingActual?.category === cat.name

                    if (isEditing) {
                      return (
                        <td key={i} style={{ textAlign: 'center' }}>
                          <input
                            className="edit-input"
                            style={{ width: 60, textAlign: 'center' }}
                            type="number"
                            value={actualValue}
                            onChange={e => setActualValue(e.target.value)}
                            onKeyDown={e => {
                              if (e.key === 'Enter') saveActual(monthNum, cat.name)
                              if (e.key === 'Escape') setEditingActual(null)
                            }}
                            onBlur={() => saveActual(monthNum, cat.name)}
                            autoFocus
                          />
                        </td>
                      )
                    }

                    return (
                      <td
                        key={i}
                        style={{
                          textAlign: 'center',
                          cursor: 'pointer',
                          color: actual != null
                            ? (actual >= theoretical ? 'var(--accent-green)' : 'var(--accent-gold)')
                            : 'var(--text-secondary)',
                        }}
                        onDoubleClick={() => {
                          setEditingActual({ month: monthNum, category: cat.name })
                          setActualValue(actual?.toString() || theoretical.toString())
                        }}
                      >
                        {actual != null ? fmt(actual) : '-'}
                      </td>
                    )
                  })}
                  <td style={{ textAlign: 'center', fontWeight: 600 }}>
                    {fmt(MONTHS.reduce((s, _, i) => s + (getActual(i + 1, cat.name) || 0), 0))}
                  </td>
                  <td style={{
                    textAlign: 'center', fontWeight: 600,
                    color: (() => {
                      const totalActual = MONTHS.reduce((s, _, i) => s + (getActual(i + 1, cat.name) || 0), 0)
                      const diff = totalActual - totalTheoretical
                      return diff >= 0 ? 'var(--accent-green)' : 'var(--accent-red)'
                    })(),
                  }}>
                    {(() => {
                      const totalActual = MONTHS.reduce((s, _, i) => s + (getActual(i + 1, cat.name) || 0), 0)
                      const diff = totalActual - totalTheoretical
                      return diff >= 0 ? `+${fmt(diff)}` : fmt(diff)
                    })()}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Annual Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginTop: 24 }}>
        {categories.map(cat => {
          const totalTheoretical = stats.reduce((s, m) => s + Math.round(m.profit * cat.percentage / 100), 0)
          const totalActual = MONTHS.reduce((s, _, i) => s + (getActual(i + 1, cat.name) || 0), 0)
          return (
            <div key={cat.id} className="card" style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{cat.name}</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-gold)', fontFamily: "'Playfair Display',serif", margin: '8px 0' }}>
                {fmt(totalTheoretical)} €
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Réellement : <span style={{ color: totalActual >= totalTheoretical ? 'var(--accent-green)' : 'var(--accent-gold)', fontWeight: 600 }}>
                  {fmt(totalActual)} €
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
