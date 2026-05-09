'use client'

import { useState, useEffect, useCallback } from 'react'

const MONTHS_FR = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
const MONTHS_SHORT = ['Janv.', 'Fév.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']

type Category = {
  id: number; name: string; percentage: number; order: number
  amountType?: 'PCT' | 'FIXED'
  fixedAmount?: number | null
  scope?: 'ALL' | 'MONTH'
  scopeMonth?: number | null
  scopeYear?: number | null
}
type MonthStats = { month: number; orderCount: number; revenue: number; expenses: number; profit: number }

function applicableCategoriesFor(cats: Category[], month: number, year: number) {
  return cats.filter(c => {
    if ((c.scope ?? 'ALL') !== 'MONTH') return true
    return c.scopeMonth === month && c.scopeYear === year
  })
}

function computeCategoryAmount(cat: Category, profit: number, applicableSet: Category[]) {
  const totalFixed = applicableSet
    .filter(c => c.amountType === 'FIXED')
    .reduce((s, c) => s + (c.fixedAmount || 0), 0)
  if (cat.amountType === 'FIXED') return Math.round(cat.fixedAmount || 0)
  const remainingForPct = Math.max(0, profit - totalFixed)
  return Math.round(remainingForPct * (cat.percentage || 0) / 100)
}
type DistEntry = { id: number; month: number; year: number; category: string; percentage: number; amount: number; actualAmount: number | null }

type GuideData = {
  profit: number
  byMethod: Record<string, number>
  categoryNeeds: Array<{ name: string; percentage: number; amount: number }>
  instructions: Array<{ action: string; from: string; amount: number; to: string }>
  unallocated: Array<{ method: string; amount: number }>
}

export default function DistributionPage() {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1)
  const [categories, setCategories] = useState<Category[]>([])
  const [stats, setStats] = useState<MonthStats[]>([])
  const [distData, setDistData] = useState<DistEntry[]>([])
  const [guideData, setGuideData] = useState<GuideData | null>(null)
  const [guideLoading, setGuideLoading] = useState(false)
  const [editingActual, setEditingActual] = useState<string | null>(null)
  const [actualValue, setActualValue] = useState('')
  const [animReady, setAnimReady] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const fetchData = useCallback(async () => {
    const [catRes, statsRes, distRes] = await Promise.all([
      fetch('/api/distribution/categories'),
      fetch(`/api/stats?year=${year}`),
      fetch(`/api/distribution?year=${year}`),
    ])
    setCategories(await catRes.json())
    setStats(await statsRes.json())
    setDistData(await distRes.json())
    setTimeout(() => setAnimReady(true), 50)
  }, [year])

  useEffect(() => { fetchData() }, [fetchData])

  // Fetch guide for selected month
  const fetchGuide = useCallback(async () => {
    setGuideLoading(true)
    try {
      const res = await fetch(`/api/distribution/guide?year=${year}&month=${selectedMonth}`)
      setGuideData(await res.json())
    } catch { setGuideData(null) }
    setGuideLoading(false)
  }, [year, selectedMonth])

  useEffect(() => { fetchGuide() }, [fetchGuide])

  const monthStats = stats.find(s => s.month === selectedMonth)
  const monthCA = monthStats?.revenue || 0
  const monthExpenses = monthStats?.expenses || 0
  const monthProfit = monthStats?.profit || 0

  const getActual = (month: number, category: string) => {
    return distData.find(d => d.month === month && d.category === category)?.actualAmount
  }

  const saveActual = async (category: string) => {
    await fetch('/api/distribution', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ month: selectedMonth, year, category, actualAmount: parseFloat(actualValue) || 0 }),
    })
    setEditingActual(null)
    fetchData()
  }

  const goToPrevMonth = () => {
    if (selectedMonth === 1) { setSelectedMonth(12); setYear(y => y - 1) }
    else setSelectedMonth(m => m - 1)
  }
  const goToNextMonth = () => {
    if (selectedMonth === 12) { setSelectedMonth(1); setYear(y => y + 1) }
    else setSelectedMonth(m => m + 1)
  }

  const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR')
  const isCurrentMonth = selectedMonth === now.getMonth() + 1 && year === now.getFullYear()

  const sectionStyle = (delay: number): React.CSSProperties => ({
    opacity: animReady ? 1 : 0,
    transform: animReady ? 'translateY(0)' : 'translateY(12px)',
    transition: `opacity 0.4s ease ${delay}ms, transform 0.4s ease ${delay}ms`,
  })

  // Method colors for visual distinction
  const methodColor = (method: string): string => {
    const m = method.toLowerCase()
    if (m.includes('espèce') || m.includes('espece')) return '#6b9e7d'
    if (m.includes('wero')) return '#4a90d9'
    if (m.includes('paylib')) return '#9b59b6'
    if (m.includes('paypal')) return '#0070ba'
    if (m.includes('lydia')) return '#e74c3c'
    if (m.includes('revolut')) return '#0075eb'
    return 'var(--accent-brown)'
  }

  return (
    <div>
      {/* Header with month navigation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12, ...sectionStyle(0) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={goToPrevMonth} className="btn btn-secondary" style={{ padding: '6px 14px' }}>&laquo;</button>
          <h1 style={{ margin: 0, fontSize: '1.6rem' }}>
            {MONTHS_FR[selectedMonth - 1]} {year}
            {isCurrentMonth && (
              <span style={{
                fontSize: '0.7rem', background: 'var(--accent-brown)', color: '#fff',
                padding: '2px 10px', borderRadius: 12, marginLeft: 10, verticalAlign: 'middle',
              }}>
                Mois en cours
              </span>
            )}
          </h1>
          <button onClick={goToNextMonth} className="btn btn-secondary" style={{ padding: '6px 14px' }}>&raquo;</button>
        </div>

        {/* Month quick select */}
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {MONTHS_SHORT.map((m, i) => {
            const monthNum = i + 1
            const hasData = stats.find(s => s.month === monthNum)?.revenue
            return (
              <button
                key={i}
                onClick={() => setSelectedMonth(monthNum)}
                style={{
                  padding: '4px 8px', fontSize: '0.7rem', borderRadius: 6, border: 'none',
                  cursor: 'pointer', fontFamily: 'var(--font-dm-sans), sans-serif',
                  background: monthNum === selectedMonth ? 'var(--accent-brown)' : hasData ? 'rgba(139,111,71,0.1)' : 'transparent',
                  color: monthNum === selectedMonth ? '#fff' : hasData ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontWeight: monthNum === selectedMonth ? 600 : 400,
                  transition: 'all 0.15s',
                }}
              >
                {m}
              </button>
            )
          })}
        </div>
      </div>

      {/* Month KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: 14, marginBottom: 20, ...sectionStyle(80) }}>
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Chiffre d&apos;affaires
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-gold)', fontFamily: "'Playfair Display', serif", margin: '4px 0' }}>
            {fmt(monthCA)} &euro;
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Dépenses
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-red)', fontFamily: "'Playfair Display', serif", margin: '4px 0' }}>
            {fmt(monthExpenses)} &euro;
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center', background: 'rgba(107,158,125,0.06)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Bénéfice à répartir
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-green)', fontFamily: "'Playfair Display', serif", margin: '4px 0' }}>
            {fmt(monthProfit)} &euro;
          </div>
        </div>
      </div>

      {/* Distribution + Guide side by side */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 16, marginBottom: 20, ...sectionStyle(160) }}>
        {/* Theoretical distribution for this month */}
        <div className="card">
          <h3 style={{ margin: '0 0 14px', fontSize: '1rem' }}>Répartition théorique</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {applicableCategoriesFor(categories, selectedMonth, year).map((cat, _i, applicable) => {
              const theoretical = computeCategoryAmount(cat, monthProfit, applicable)
              const actual = getActual(selectedMonth, cat.name)
              const isEditing = editingActual === cat.name
              const isFixed = cat.amountType === 'FIXED'
              const isMonthScope = (cat.scope ?? 'ALL') === 'MONTH'

              return (
                <div key={cat.id} style={{
                  padding: '12px 14px', borderRadius: 10,
                  background: 'rgba(139,111,71,0.04)',
                  border: actual != null && actual >= theoretical ? '1px solid rgba(107,158,125,0.3)' : '1px solid transparent',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{cat.name}</span>
                      <span style={{ fontSize: '0.72rem', color: 'var(--accent-gold)' }}>
                        {isFixed ? `${fmt(cat.fixedAmount || 0)} € fixe` : `${cat.percentage}% du restant`}
                      </span>
                      {isMonthScope && (
                        <span style={{
                          fontSize: '0.62rem', padding: '1px 7px', borderRadius: 6,
                          background: 'rgba(196,149,106,0.15)', color: 'var(--accent-brown)', fontWeight: 600,
                          textTransform: 'uppercase', letterSpacing: '0.4px',
                        }}>Ce mois uniquement</span>
                      )}
                    </div>
                    <span style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--accent-gold)', fontFamily: "'Playfair Display', serif" }}>
                      {fmt(theoretical)} &euro;
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ flex: 1, height: 6, borderRadius: 3, background: 'rgba(139,111,71,0.1)', overflow: 'hidden' }}>
                      <div style={{
                        height: '100%', borderRadius: 3,
                        width: theoretical > 0 ? `${Math.min(((actual || 0) / theoretical) * 100, 100)}%` : '0%',
                        background: (actual || 0) >= theoretical ? 'var(--accent-green)' : 'var(--accent-gold)',
                        transition: 'width 0.5s ease',
                      }} />
                    </div>

                    {isEditing ? (
                      <input
                        className="edit-input"
                        style={{ width: 70, textAlign: 'center', fontSize: '0.78rem', padding: '3px 6px' }}
                        type="number"
                        value={actualValue}
                        onChange={e => setActualValue(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') saveActual(cat.name)
                          if (e.key === 'Escape') setEditingActual(null)
                        }}
                        onBlur={() => saveActual(cat.name)}
                        autoFocus
                      />
                    ) : (
                      <span
                        onClick={() => {
                          setEditingActual(cat.name)
                          setActualValue(actual?.toString() || theoretical.toString())
                        }}
                        style={{
                          fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer',
                          color: actual != null ? (actual >= theoretical ? 'var(--accent-green)' : 'var(--accent-gold)') : 'var(--text-secondary)',
                          minWidth: 60, textAlign: 'right',
                        }}
                        title="Cliquer pour modifier le montant réel"
                      >
                        {actual != null ? `${fmt(actual)} \u20ac` : 'Saisir'}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Smart guide - instructions */}
        <div className="card">
          <h3 style={{ margin: '0 0 14px', fontSize: '1rem' }}>Guide de répartition</h3>

          {guideLoading ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', padding: 20, textAlign: 'center' }}>Calcul en cours...</div>
          ) : !guideData || guideData.profit <= 0 ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', padding: 20, textAlign: 'center' }}>
              Pas de bénéfice à répartir ce mois
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Income by payment method */}
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8 }}>
                  Revenus par moyen de paiement
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {Object.entries(guideData.byMethod).map(([method, amount]) => (
                    <div key={method} style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      padding: '6px 10px', borderRadius: 8,
                      borderLeft: `3px solid ${methodColor(method)}`,
                      background: 'rgba(139,111,71,0.03)',
                    }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 500 }}>{method}</span>
                      <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>{fmt(amount)} &euro;</span>
                    </div>
                  ))}
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.78rem', marginTop: 6, color: 'var(--text-secondary)' }}>
                  Bénéfice à répartir : <strong style={{ color: 'var(--accent-gold)' }}>{fmt(guideData.profit)} &euro;</strong>
                </div>
              </div>

              {/* Smart instructions */}
              {guideData.instructions.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8 }}>
                    Actions à faire
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {guideData.instructions.map((inst, i) => (
                      <div key={i} style={{
                        padding: '10px 12px', borderRadius: 10,
                        background: inst.from.toLowerCase().includes('espèce') ? 'rgba(107,158,125,0.08)' : 'rgba(74,144,217,0.06)',
                        border: '1px solid rgba(139,111,71,0.1)',
                        fontFamily: 'var(--font-dm-sans), sans-serif',
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{
                            padding: '2px 8px', borderRadius: 6, fontSize: '0.68rem', fontWeight: 600,
                            background: methodColor(inst.from), color: '#fff',
                          }}>
                            {inst.from}
                          </span>
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>&rarr;</span>
                          <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{inst.to}</span>
                          <span style={{ marginLeft: 'auto', fontSize: '0.95rem', fontWeight: 700, color: 'var(--accent-gold)' }}>
                            {fmt(inst.amount)} &euro;
                          </span>
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                          {inst.action === 'Mettre de côté'
                            ? `Mettre ${fmt(inst.amount)} \u20ac d'espèces sur ${inst.to}`
                            : `Virer ${fmt(inst.amount)} \u20ac depuis ${inst.from} vers ${inst.to}`
                          }
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Unallocated */}
              {guideData.unallocated.length > 0 && (
                <div style={{
                  padding: '10px 12px', borderRadius: 10,
                  background: 'rgba(196,149,106,0.08)', borderLeft: '3px solid var(--accent-gold)',
                }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Restant (pour toi)
                  </div>
                  {guideData.unallocated.map((u, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                      <span>{u.method}</span>
                      <strong>{fmt(u.amount)} &euro;</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Annual overview table */}
      <div className="card" style={{ overflowX: 'auto', ...sectionStyle(240) }}>
        <h3 style={{ margin: '0 0 16px', fontSize: '1rem' }}>Vue annuelle {year}</h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>Catégorie</th>
              {MONTHS_SHORT.map((m, i) => (
                <th
                  key={m}
                  style={{
                    textAlign: 'center', cursor: 'pointer',
                    background: i + 1 === selectedMonth ? 'rgba(139,111,71,0.1)' : 'transparent',
                    fontWeight: i + 1 === selectedMonth ? 700 : 400,
                    color: i + 1 === selectedMonth ? 'var(--accent-brown)' : undefined,
                  }}
                  onClick={() => setSelectedMonth(i + 1)}
                >
                  {m}
                </th>
              ))}
              <th style={{ textAlign: 'center', color: 'var(--accent-gold)' }}>TOTAL</th>
            </tr>
          </thead>
          <tbody>
            {categories.map(cat => {
              const amounts = stats.map(m => {
                const monthCats = applicableCategoriesFor(categories, m.month, year)
                if (!monthCats.find(c => c.id === cat.id)) return 0
                const profit = m.profit ?? (m.revenue - m.expenses)
                return computeCategoryAmount(cat, profit, monthCats)
              })
              const total = amounts.reduce((s, a) => s + a, 0)
              const isFixed = cat.amountType === 'FIXED'
              const isMonthScope = (cat.scope ?? 'ALL') === 'MONTH'
              return (
                <tr key={cat.id}>
                  <td style={{ fontWeight: 600 }}>
                    <span style={{ color: 'var(--accent-gold)', marginRight: 6 }}>
                      {isFixed ? `${fmt(cat.fixedAmount || 0)}€` : `${cat.percentage}%`}
                    </span>
                    {cat.name}
                    {isMonthScope && cat.scopeMonth && (
                      <span style={{ marginLeft: 6, fontSize: '0.65rem', color: 'var(--text-secondary)' }}>
                        ({MONTHS_SHORT[cat.scopeMonth - 1]} {cat.scopeYear})
                      </span>
                    )}
                  </td>
                  {amounts.map((a, i) => {
                    const actual = getActual(i + 1, cat.name)
                    const isSelected = i + 1 === selectedMonth
                    return (
                      <td key={i} style={{
                        textAlign: 'center',
                        background: isSelected ? 'rgba(139,111,71,0.06)' : 'transparent',
                        fontWeight: isSelected ? 600 : 400,
                        color: actual != null && actual >= a ? 'var(--accent-green)' : undefined,
                      }}>
                        {a || '-'}
                      </td>
                    )
                  })}
                  <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--accent-gold)' }}>{fmt(total)}</td>
                </tr>
              )
            })}
            {/* Profit row */}
            <tr style={{ background: 'rgba(107,158,125,0.06)' }}>
              <td style={{ fontWeight: 700, color: 'var(--accent-green)' }}>Bénéfice</td>
              {stats.map((m, i) => (
                <td key={i} style={{
                  textAlign: 'center', fontWeight: 600,
                  color: m.profit > 0 ? 'var(--accent-green)' : m.profit < 0 ? 'var(--accent-red)' : 'inherit',
                  background: i + 1 === selectedMonth ? 'rgba(139,111,71,0.06)' : 'transparent',
                }}>
                  {m.profit ? fmt(m.profit) : '-'}
                </td>
              ))}
              <td style={{ textAlign: 'center', fontWeight: 700, color: 'var(--accent-green)' }}>
                {fmt(stats.reduce((s, m) => s + (m.profit || 0), 0))}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
