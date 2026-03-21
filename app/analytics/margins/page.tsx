'use client'

import { useState, useEffect } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

type CakeAnalytics = {
  id: number
  name: string
  basePrice: number
  defaultServings: number
  nbSold: number
  avgPrice: number
  avgCost: number
  avgMargin: number
  marginRate: number
  timeMinutes: number
  eurPerHour: number
}

type Totals = {
  totalOrders: number
  totalRevenue: number
  totalEstimatedCost: number
  overallMarginRate: number
}

const fmt = (n: number) =>
  n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' \u20ac'

const fmtPct = (n: number) =>
  n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %'

function marginColor(rate: number): string {
  if (rate > 60) return 'var(--accent-green)'
  if (rate >= 40) return 'var(--accent-gold)'
  return 'var(--accent-red)'
}

export default function MarginsPage() {
  const [analytics, setAnalytics] = useState<CakeAnalytics[]>([])
  const [totals, setTotals] = useState<Totals | null>(null)
  const [loading, setLoading] = useState(true)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  useEffect(() => {
    fetch('/api/analytics/margins')
      .then((res) => res.json())
      .then((data) => {
        setAnalytics(data.analytics)
        setTotals(data.totals)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-secondary)' }}>
        Chargement...
      </div>
    )
  }

  const chartData = analytics
    .filter((a) => a.nbSold > 0)
    .map((a) => ({
      name: a.name,
      marge: Math.round(a.avgMargin * 100) / 100,
      prix: Math.round(a.avgPrice * 100) / 100,
    }))

  return (
    <div>
      <h1
        style={{
          margin: '0 0 24px',
          fontSize: '1.6rem',
          fontFamily: "var(--font-playfair), 'Playfair Display', serif",
          color: 'var(--text-primary)',
        }}
      >
        Marges &amp; Rentabilit&eacute;
      </h1>

      {/* KPI Cards */}
      {totals && (
        <div
          className="grid-4-cols"
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)',
            gap: 16,
            marginBottom: 28,
          }}
        >
          <div className="card summary-block" style={{ textAlign: 'center' }}>
            <div
              style={{
                fontSize: '0.75rem',
                color: 'var(--text-secondary)',
                textTransform: 'uppercase',
                marginBottom: 8,
              }}
            >
              Total commandes
            </div>
            <div
              style={{
                fontSize: '1.5rem',
                fontWeight: 700,
                color: 'var(--accent-brown)',
                fontFamily: "var(--font-playfair), 'Playfair Display', serif",
              }}
            >
              {totals.totalOrders}
            </div>
          </div>

          <div className="card summary-block" style={{ textAlign: 'center' }}>
            <div
              style={{
                fontSize: '0.75rem',
                color: 'var(--text-secondary)',
                textTransform: 'uppercase',
                marginBottom: 8,
              }}
            >
              CA total
            </div>
            <div
              style={{
                fontSize: '1.5rem',
                fontWeight: 700,
                color: 'var(--accent-gold)',
                fontFamily: "var(--font-playfair), 'Playfair Display', serif",
              }}
            >
              {fmt(totals.totalRevenue)}
            </div>
          </div>

          <div className="card summary-block" style={{ textAlign: 'center' }}>
            <div
              style={{
                fontSize: '0.75rem',
                color: 'var(--text-secondary)',
                textTransform: 'uppercase',
                marginBottom: 8,
              }}
            >
              Co&ucirc;t total estim&eacute;
            </div>
            <div
              style={{
                fontSize: '1.5rem',
                fontWeight: 700,
                color: 'var(--accent-red)',
                fontFamily: "var(--font-playfair), 'Playfair Display', serif",
              }}
            >
              {fmt(totals.totalEstimatedCost)}
            </div>
          </div>

          <div className="card summary-block" style={{ textAlign: 'center' }}>
            <div
              style={{
                fontSize: '0.75rem',
                color: 'var(--text-secondary)',
                textTransform: 'uppercase',
                marginBottom: 8,
              }}
            >
              Marge moyenne
            </div>
            <div
              style={{
                fontSize: '1.5rem',
                fontWeight: 700,
                color: marginColor(totals.overallMarginRate),
                fontFamily: "var(--font-playfair), 'Playfair Display', serif",
              }}
            >
              {fmtPct(totals.overallMarginRate)}
            </div>
          </div>
        </div>
      )}

      {/* Data Table */}
      <div className="card" style={{ marginBottom: 28, overflowX: 'auto' }}>
        <h3
          style={{
            margin: '0 0 16px',
            fontSize: '1rem',
            fontFamily: "var(--font-playfair), 'Playfair Display', serif",
          }}
        >
          D&eacute;tail par type de g&acirc;teau
        </h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>Type de g&acirc;teau</th>
              <th style={{ textAlign: 'center' }}>Nb vendus</th>
              <th style={{ textAlign: 'center' }}>Prix moyen</th>
              <th style={{ textAlign: 'center' }}>Co&ucirc;t moyen</th>
              <th style={{ textAlign: 'center' }}>Marge moyenne</th>
              <th style={{ textAlign: 'center' }}>Taux marge</th>
              <th style={{ textAlign: 'center' }}>Temps</th>
              <th style={{ textAlign: 'center' }}>&euro;/heure</th>
            </tr>
          </thead>
          <tbody>
            {analytics.map((row) => (
              <tr key={row.id}>
                <td style={{ fontWeight: 600 }}>{row.name}</td>
                <td style={{ textAlign: 'center' }}>
                  <span className="badge badge-gold">{row.nbSold}</span>
                </td>
                <td style={{ textAlign: 'center' }}>{fmt(row.avgPrice)}</td>
                <td style={{ textAlign: 'center' }}>{fmt(row.avgCost)}</td>
                <td style={{ textAlign: 'center' }}>{fmt(row.avgMargin)}</td>
                <td style={{ textAlign: 'center' }}>
                  <span
                    className={`badge ${
                      row.marginRate > 60
                        ? 'badge-green'
                        : row.marginRate >= 40
                          ? 'badge-gold'
                          : ''
                    }`}
                    style={{
                      color:
                        row.marginRate < 40
                          ? 'var(--accent-red)'
                          : undefined,
                      backgroundColor:
                        row.marginRate < 40
                          ? 'rgba(196, 122, 106, 0.12)'
                          : undefined,
                    }}
                  >
                    {fmtPct(row.marginRate)}
                  </span>
                </td>
                <td style={{ textAlign: 'center' }}>{row.timeMinutes} min</td>
                <td
                  style={{
                    textAlign: 'center',
                    fontWeight: 700,
                    color: 'var(--accent-gold)',
                  }}
                >
                  {fmt(row.eurPerHour)}
                </td>
              </tr>
            ))}
            {analytics.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  style={{
                    textAlign: 'center',
                    padding: 32,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Aucun type de g&acirc;teau enregistr&eacute;
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Bar Chart */}
      {chartData.length > 0 && (
        <div className="card">
          <h3
            style={{
              margin: '0 0 16px',
              fontSize: '1rem',
              fontFamily: "var(--font-playfair), 'Playfair Display', serif",
            }}
          >
            Comparaison des marges par produit
          </h3>
          <ResponsiveContainer width="100%" height={360}>
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 20, left: 0, bottom: 40 }}
            >
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12, fill: '#8a7a6d' }}
                angle={-30}
                textAnchor="end"
                interval={0}
              />
              <YAxis
                tick={{ fontSize: 12, fill: '#8a7a6d' }}
                tickFormatter={(v: number) => `${v} \u20ac`}
              />
              <Tooltip
                formatter={(value: unknown, name: unknown) => [
                  fmt(Number(value) || 0),
                  name === 'marge' ? 'Marge' : 'Prix moyen',
                ]}
                contentStyle={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #e8dfd4',
                  borderRadius: 8,
                  fontFamily: "'DM Sans', sans-serif",
                  fontSize: 13,
                }}
              />
              <Bar dataKey="marge" fill="#8b6f47" radius={[4, 4, 0, 0]} name="Marge" />
              <Bar dataKey="prix" fill="#c4956a" radius={[4, 4, 0, 0]} name="Prix moyen" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
