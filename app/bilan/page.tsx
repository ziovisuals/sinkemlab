'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line
} from 'recharts'

const MONTHS = ['Janv.', 'Fév.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']

type MonthStats = {
  month: number
  orderCount: number
  revenue: number
  expenses: number
  profit: number
}

type Category = {
  id: number
  name: string
  percentage: number
  order: number
}

export default function BilanPage() {
  const [year, setYear] = useState(new Date().getFullYear())
  const [stats, setStats] = useState<MonthStats[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [showDistModal, setShowDistModal] = useState(false)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [statsRes, catRes] = await Promise.all([
        fetch(`/api/stats?year=${year}`),
        fetch('/api/distribution/categories'),
      ])
      const statsData = await statsRes.json()
      const catData = await catRes.json()
      setStats(statsData)
      setCategories(catData)
    } catch (e) {
      console.error(e)
    }
    setLoading(false)
  }, [year])

  useEffect(() => { fetchData() }, [fetchData])

  const totalOrders = stats.reduce((s, m) => s + m.orderCount, 0)
  const totalCA = stats.reduce((s, m) => s + m.revenue, 0)
  const totalExpenses = stats.reduce((s, m) => s + m.expenses, 0)
  const totalProfit = stats.reduce((s, m) => s + m.profit, 0)
  const activeMonths = stats.filter(m => m.orderCount > 0).length
  const avgOrders = activeMonths ? totalOrders / activeMonths : 0
  const avgCA = activeMonths ? totalCA / activeMonths : 0

  const chartData = stats.map(m => ({
    name: MONTHS[m.month - 1],
    CA: m.revenue,
    Dépenses: m.expenses,
    Bénéfice: m.profit,
  }))

  const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })
  const fmtDec = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ margin: 0, fontSize: '1.8rem' }}>Bilan {year}</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          {[2024, 2025, 2026].map(y => (
            <button
              key={y}
              onClick={() => setYear(y)}
              className={y === year ? 'btn btn-primary' : 'btn btn-secondary'}
            >
              {y}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid-4-cols" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
        {[
          { label: 'Commandes', value: fmt(totalOrders), sub: `moy. ${fmtDec(avgOrders)}/mois`, color: 'var(--accent-brown)' },
          { label: "Chiffre d'affaires", value: `${fmt(totalCA)} €`, sub: `moy. ${fmt(avgCA)} €/mois`, color: 'var(--accent-gold)' },
          { label: 'Dépenses', value: `${fmt(totalExpenses)} €`, sub: `${totalCA > 0 ? ((totalExpenses / totalCA) * 100).toFixed(0) : 0}% du CA`, color: 'var(--accent-red)' },
          { label: 'Bénéfice', value: `${fmt(totalProfit)} €`, sub: `${totalCA > 0 ? ((totalProfit / totalCA) * 100).toFixed(0) : 0}% de marge`, color: 'var(--accent-green)' },
        ].map(kpi => (
          <div key={kpi.label} className="card">
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              {kpi.label}
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 700, color: kpi.color, fontFamily: "'Playfair Display', serif", margin: '4px 0' }}>
              {loading ? '...' : kpi.value}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
              {loading ? '' : kpi.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Annual Table */}
      <div className="card" style={{ marginBottom: 24, overflowX: 'auto' }}>
        <h3 style={{ margin: '0 0 16px', fontSize: '1.1rem' }}>Récapitulatif Annuel</h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>Mois</th>
              {MONTHS.map(m => <th key={m} style={{ textAlign: 'center' }}>{m}</th>)}
              <th style={{ textAlign: 'center', color: 'var(--accent-gold)' }}>TOTAL</th>
              <th style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>Moyenne</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ fontWeight: 600 }}>Nb commandes</td>
              {stats.map(m => (
                <td key={m.month} style={{ textAlign: 'center' }}>
                  <Link href={`/month/${year}/${m.month}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                    {m.orderCount || '-'}
                  </Link>
                </td>
              ))}
              <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--accent-gold)' }}>{fmt(totalOrders)}</td>
              <td style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>{fmtDec(avgOrders)}</td>
            </tr>
            <tr>
              <td style={{ fontWeight: 600 }}>Chiffre d&apos;aff.</td>
              {stats.map(m => (
                <td key={m.month} style={{ textAlign: 'center' }}>
                  <Link href={`/month/${year}/${m.month}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                    {m.revenue ? fmt(m.revenue) : '-'}
                  </Link>
                </td>
              ))}
              <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--accent-gold)' }}>{fmt(totalCA)}</td>
              <td style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>{fmt(avgCA)}</td>
            </tr>
            <tr>
              <td style={{ fontWeight: 600 }}>Dépenses</td>
              {stats.map(m => (
                <td key={m.month} style={{ textAlign: 'center', color: m.expenses > 0 ? 'var(--accent-red)' : 'inherit' }}>
                  {m.expenses ? fmt(m.expenses) : '-'}
                </td>
              ))}
              <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--accent-red)' }}>{fmt(totalExpenses)}</td>
              <td style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>{fmt(activeMonths ? totalExpenses / activeMonths : 0)}</td>
            </tr>
            <tr style={{ background: 'rgba(107,158,125,0.06)' }}>
              <td style={{ fontWeight: 700, color: 'var(--accent-green)' }}>Bénéfice</td>
              {stats.map(m => (
                <td key={m.month} style={{ textAlign: 'center', fontWeight: 600, color: m.profit > 0 ? 'var(--accent-green)' : m.profit < 0 ? 'var(--accent-red)' : 'inherit' }}>
                  {m.profit ? fmt(m.profit) : '-'}
                </td>
              ))}
              <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--accent-green)' }}>{fmt(totalProfit)}</td>
              <td style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>{fmt(activeMonths ? totalProfit / activeMonths : 0)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Distribution Table */}
      <div className="card" style={{ marginBottom: 24, overflowX: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Répartition de l&apos;argent</h3>
          <button className="btn btn-gold" onClick={() => setShowDistModal(true)}>
            Gérer la répartition
          </button>
        </div>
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

      {/* Charts */}
      <div className="grid-2-cols" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
        <div className="card">
          <h3 style={{ margin: '0 0 16px', fontSize: '1rem' }}>Évolution mensuelle</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="name" tick={{ fill: '#8a7a6d', fontSize: 11 }} />
              <YAxis tick={{ fill: '#8a7a6d', fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: '#fff', border: '1px solid #e8dfd4', borderRadius: 10, color: '#2d1f14', boxShadow: '0 4px 20px rgba(45,31,20,0.1)' }}
              />
              <Legend />
              <Bar dataKey="CA" fill="#c4956a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Dépenses" fill="#c47a6a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Bénéfice" fill="#6b9e7d" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3 style={{ margin: '0 0 16px', fontSize: '1rem' }}>Tendance du bénéfice</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="name" tick={{ fill: '#8a7a6d', fontSize: 11 }} />
              <YAxis tick={{ fill: '#8a7a6d', fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: '#fff', border: '1px solid #e8dfd4', borderRadius: 10, color: '#2d1f14', boxShadow: '0 4px 20px rgba(45,31,20,0.1)' }}
              />
              <Line type="monotone" dataKey="Bénéfice" stroke="#6b9e7d" strokeWidth={3} dot={{ fill: '#4ecca3', r: 5 }} />
              <Line type="monotone" dataKey="CA" stroke="#c4956a" strokeWidth={2} dot={{ fill: '#f5c542', r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Distribution Modal */}
      {showDistModal && (
        <DistributionModal
          categories={categories}
          onClose={() => { setShowDistModal(false); fetchData() }}
        />
      )}
    </div>
  )
}

function DistributionModal({ categories: initial, onClose }: { categories: Category[], onClose: () => void }) {
  const [cats, setCats] = useState(initial.map(c => ({ ...c })))
  const [saving, setSaving] = useState(false)

  const totalPct = cats.reduce((s, c) => s + c.percentage, 0)

  const handleSave = async () => {
    if (Math.abs(totalPct - 100) > 0.01) return alert('Les pourcentages doivent totaliser 100%')
    setSaving(true)
    await fetch('/api/distribution/categories', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cats),
    })
    setSaving(false)
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content">
        <h2 style={{ margin: '0 0 20px', fontSize: '1.3rem' }}>Gérer la répartition</h2>

        {cats.map((cat, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center' }}>
            <input
              className="form-input"
              style={{ flex: 2 }}
              value={cat.name}
              onChange={e => { const c = [...cats]; c[i].name = e.target.value; setCats(c) }}
              placeholder="Nom"
            />
            <input
              className="form-input"
              style={{ flex: 1 }}
              type="number"
              value={cat.percentage}
              onChange={e => { const c = [...cats]; c[i].percentage = parseFloat(e.target.value) || 0; setCats(c) }}
            />
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>%</span>
            <button
              className="btn btn-danger"
              style={{ padding: '6px 10px', fontSize: '0.75rem' }}
              onClick={() => setCats(cats.filter((_, j) => j !== i))}
            >
              ✕
            </button>
          </div>
        ))}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 20 }}>
          <button
            className="btn btn-secondary"
            onClick={() => setCats([...cats, { id: 0, name: '', percentage: 0, order: cats.length }])}
          >
            + Ajouter
          </button>
          <span style={{
            fontSize: '0.85rem',
            fontWeight: 600,
            color: Math.abs(totalPct - 100) < 0.01 ? 'var(--accent-green)' : 'var(--accent-red)',
          }}>
            Total : {totalPct}%
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Sauvegarde...' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  )
}
