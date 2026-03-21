'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { parseDescriptionShort, parseDescriptionDisplay } from '@/src/lib/descriptions'

const DAYS_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const DAYS_FULL = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

type Order = {
  id: number
  orderDate: string
  clientName: string
  description: string
  price: number
  deliveryFee: number
  firstPayment: number
  firstPaymentMethod: string
  remaining: number
  balancePaid: boolean
  balancePaymentMethod: string
  status: string
  total: number
  notes: string
}

type MonthStats = {
  month: number
  orderCount: number
  revenue: number
  expenses: number
  profit: number
}

type ShoppingItem = {
  ingredient: string
  purchaseLabel: string
  estimatedCost: number
  orders: string[]
}

type ShoppingData = {
  shoppingList: ShoppingItem[]
  totalEstimatedCost: number
  upcomingOrders: Order[]
}

type ReminderAlert = {
  id: number
  orderId: number
  ruleName: string
  clientName: string
  description: string
  orderDate: string
  daysUntil: number
  message: string
  status: string
}

function parseOrderDate(dateStr: string): { day: number; month: number; year: number } | null {
  if (dateStr.includes('-')) {
    const parts = dateStr.split('-')
    if (parts.length !== 3) return null
    return { year: parseInt(parts[0], 10), month: parseInt(parts[1], 10), day: parseInt(parts[2], 10) }
  }
  const parts = dateStr.split('/')
  if (parts.length !== 3) return null
  return { day: parseInt(parts[0], 10), month: parseInt(parts[1], 10), year: parseInt(parts[2], 10) }
}

function shortDescription(desc: string): string {
  return parseDescriptionShort(desc)
}

function getStatusColor(status: string): string {
  const s = status.trim().toLowerCase()
  if (s.includes('terminé') || s.includes('termine') || s.includes('livré') || s.includes('livre') || s === 'ok') return 'var(--accent-green)'
  if (s === 'x' || s.includes('annulé') || s.includes('annule')) return 'var(--text-secondary)'
  return 'var(--accent-gold)'
}

export default function DashboardPage() {
  const today = new Date()
  const todayDay = today.getDate()
  const todayMonth = today.getMonth() + 1
  const todayYear = today.getFullYear()

  const [orders, setOrders] = useState<Order[]>([])
  const [prevMonthOrders, setPrevMonthOrders] = useState<Order[]>([])
  const [nextMonthOrders, setNextMonthOrders] = useState<Order[]>([])
  const [stats, setStats] = useState<MonthStats[]>([])
  const [shoppingData, setShoppingData] = useState<ShoppingData | null>(null)
  const [alerts, setAlerts] = useState<ReminderAlert[]>([])
  const [reminderTemplates, setReminderTemplates] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [selectedDayPopup, setSelectedDayPopup] = useState<number | null>(null)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])
  const [animReady, setAnimReady] = useState(false)

  // Calculate prev month params
  const prevMonth = todayMonth === 1 ? 12 : todayMonth - 1
  const prevMonthYear = todayMonth === 1 ? todayYear - 1 : todayYear
  // Calculate next month params
  const nextMonth = todayMonth === 12 ? 1 : todayMonth + 1
  const nextMonthYear = todayMonth === 12 ? todayYear + 1 : todayYear

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [ordersRes, prevRes, nextRes, statsRes, shopRes, alertsRes, tplRes] = await Promise.all([
        fetch(`/api/orders?year=${todayYear}&month=${todayMonth}`),
        fetch(`/api/orders?year=${prevMonthYear}&month=${prevMonth}`),
        fetch(`/api/orders?year=${nextMonthYear}&month=${nextMonth}`),
        fetch(`/api/stats?year=${todayYear}`),
        fetch('/api/shopping-list?period=week'),
        fetch('/api/reminders/check'),
        fetch('/api/reminders/templates'),
      ])
      const [ordersData, prevData, nextData, statsData, shopData, alertsData, tplData] = await Promise.all([
        ordersRes.json(), prevRes.json(), nextRes.json(), statsRes.json(), shopRes.json(), alertsRes.json(), tplRes.json(),
      ])
      setOrders(ordersData)
      setPrevMonthOrders(prevData)
      setNextMonthOrders(nextData)
      setStats(statsData)
      setShoppingData(shopData)
      setAlerts(Array.isArray(alertsData) ? alertsData.filter((a: ReminderAlert) => a.status === 'pending') : [])
      if (Array.isArray(tplData)) {
        const tplMap: Record<string, string> = {}
        tplData.forEach((t: { ruleType: string; template: string }) => { tplMap[t.ruleType] = t.template })
        setReminderTemplates(tplMap)
      }
    } catch (e) {
      console.error(e)
    }
    setLoading(false)
    setTimeout(() => setAnimReady(true), 50)
  }, [todayYear, todayMonth, prevMonth, prevMonthYear, nextMonth, nextMonthYear])

  useEffect(() => { fetchData() }, [fetchData])

  // Escape key to close modals
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedOrder) setSelectedOrder(null)
        else if (selectedDayPopup !== null) setSelectedDayPopup(null)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [selectedOrder, selectedDayPopup])

  // --- Derived Data ---

  // Today's orders
  const todayOrders = orders.filter(o => {
    const p = parseOrderDate(o.orderDate)
    return p && p.day === todayDay && p.month === todayMonth && p.year === todayYear
  })

  // Upcoming orders (after today, sorted by date)
  const upcomingOrders = orders
    .filter(o => {
      const p = parseOrderDate(o.orderDate)
      return p && (p.day > todayDay || p.month > todayMonth || p.year > todayYear)
    })
    .sort((a, b) => {
      const pa = parseOrderDate(a.orderDate)
      const pb = parseOrderDate(b.orderDate)
      if (!pa || !pb) return 0
      return (pa.year * 10000 + pa.month * 100 + pa.day) - (pb.year * 10000 + pb.month * 100 + pb.day)
    })

  // Group upcoming by date label
  const upcomingGrouped: { label: string; orders: Order[] }[] = []
  for (const o of upcomingOrders) {
    const p = parseOrderDate(o.orderDate)
    if (!p) continue
    const d = new Date(p.year, p.month - 1, p.day)
    const diffDays = Math.round((d.getTime() - new Date(todayYear, today.getMonth(), todayDay).getTime()) / (1000 * 60 * 60 * 24))
    const label = diffDays === 1 ? 'Demain' : `${DAYS_FULL[d.getDay()]} ${p.day} ${MONTHS_FR[p.month - 1]}`
    const existing = upcomingGrouped.find(g => g.label === label)
    if (existing) {
      existing.orders.push(o)
    } else {
      upcomingGrouped.push({ label, orders: [o] })
    }
  }
  // Only show next 2 upcoming days max
  const upcomingToShow = upcomingGrouped.slice(0, 2)

  // Month calendar helpers
  const daysInMonth = new Date(todayYear, todayMonth, 0).getDate()
  const firstDayOfWeek = (() => {
    const d = new Date(todayYear, todayMonth - 1, 1).getDay()
    return d === 0 ? 6 : d - 1 // 0=Mon
  })()
  const calendarCells: (number | null)[] = []
  for (let i = 0; i < firstDayOfWeek; i++) calendarCells.push(null)
  for (let d = 1; d <= daysInMonth; d++) calendarCells.push(d)

  // Orders grouped by day of month
  const ordersByDay: Record<number, Order[]> = {}
  for (let d = 1; d <= daysInMonth; d++) {
    ordersByDay[d] = orders.filter(o => {
      const p = parseOrderDate(o.orderDate)
      return p && p.day === d && p.month === todayMonth && p.year === todayYear
    })
  }

  // Month KPIs
  const currentMonthStats = stats.find(s => s.month === todayMonth)
  const monthCA = currentMonthStats?.revenue || 0
  const monthExpenses = currentMonthStats?.expenses || 0
  const monthProfit = currentMonthStats?.profit || 0
  const monthOrderCount = currentMonthStats?.orderCount || 0

  // Previous month CA at same day for comparison
  const prevMonthCAAtSameDay = prevMonthOrders
    .filter(o => {
      const p = parseOrderDate(o.orderDate)
      return p && p.day <= todayDay
    })
    .reduce((s, o) => s + o.total, 0)
  const currentMonthCAAtSameDay = orders
    .filter(o => {
      const p = parseOrderDate(o.orderDate)
      return p && p.day <= todayDay
    })
    .reduce((s, o) => s + o.total, 0)

  const caProgression = prevMonthCAAtSameDay > 0
    ? ((currentMonthCAAtSameDay / prevMonthCAAtSameDay) - 1) * 100
    : null

  const nextMonthOrderCount = nextMonthOrders.length

  const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })

  // Date display
  const dateStr = `${DAYS_FULL[today.getDay()]} ${todayDay} ${MONTHS_FR[today.getMonth()]} ${todayYear}`

  const sectionStyle = (delay: number): React.CSSProperties => ({
    opacity: animReady ? 1 : 0,
    transform: animReady ? 'translateY(0)' : 'translateY(16px)',
    transition: `opacity 0.5s ease ${delay}ms, transform 0.5s ease ${delay}ms`,
  })

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28, ...sectionStyle(0) }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.8rem' }}>Dashboard</h1>
          <p style={{ margin: '6px 0 0', fontSize: '0.9rem', color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
            {dateStr}
          </p>
        </div>
        <Link href={`/month/${todayYear}/${todayMonth}?add=1`} className="btn btn-primary" style={{
          fontSize: '0.82rem', whiteSpace: 'nowrap', textDecoration: 'none',
        }}>
          + Commande
        </Link>
      </div>

      {/* Today's Orders + KPI Cards side by side */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 14, marginBottom: 16, ...sectionStyle(80) }}>
        {/* Today's Orders */}
        <div className="card" style={{ borderLeft: '4px solid var(--accent-gold)' }}>
          <h3 style={{ margin: '0 0 8px', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            À venir
            {(todayOrders.length + upcomingOrders.length) > 0 && (
              <span style={{
                background: 'var(--accent-gold)', color: '#fff', borderRadius: 12,
                padding: '1px 8px', fontSize: '0.68rem', fontWeight: 600,
              }}>
                {todayOrders.length + upcomingOrders.length}
              </span>
            )}
          </h3>

          {loading ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Chargement...</div>
          ) : todayOrders.length === 0 && upcomingOrders.length === 0 ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', padding: '4px 0' }}>
              Aucune commande à venir
            </div>
          ) : (
            <>
            {todayOrders.length > 0 && (
              <>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, marginBottom: 5 }}>
                Aujourd&apos;hui
              </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {todayOrders.map(order => (
                <div
                  key={order.id}
                  onClick={() => setSelectedOrder(order)}
                  style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '7px 10px', borderRadius: 8,
                    borderLeft: `3px solid ${getStatusColor(order.status)}`,
                    background: 'rgba(139,111,71,0.04)',
                    cursor: 'pointer', transition: 'background 0.15s',
                    fontFamily: 'var(--font-dm-sans), sans-serif',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(139,111,71,0.1)' }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(139,111,71,0.04)' }}
                >
                  <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                    <span style={{ fontWeight: 600, fontSize: '0.82rem' }}>{order.clientName}</span>
                    <span style={{ color: 'var(--text-secondary)', margin: '0 6px', fontSize: '0.78rem' }}>&mdash;</span>
                    <span style={{ fontSize: '0.78rem' }}>{shortDescription(order.description)}</span>
                  </div>
                  <span style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--accent-gold)', whiteSpace: 'nowrap', marginLeft: 8 }}>
                    {order.total.toFixed(0)} &euro;
                  </span>
                </div>
              ))}
            </div>
              </>
            )}

          {/* Upcoming orders */}
          {!loading && upcomingToShow.length > 0 && upcomingToShow.map((group, gi) => (
            <div key={gi}>
              <div style={{ borderTop: '1px solid var(--border-light)', margin: '10px 0 8px' }} />
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, marginBottom: 5, textTransform: 'capitalize' }}>
                {group.label}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {group.orders.map(order => (
                  <div
                    key={order.id}
                    onClick={() => setSelectedOrder(order)}
                    style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      padding: '5px 10px', borderRadius: 8,
                      borderLeft: `3px solid ${getStatusColor(order.status)}`,
                      background: 'rgba(139,111,71,0.03)',
                      cursor: 'pointer', transition: 'background 0.15s',
                      fontFamily: 'var(--font-dm-sans), sans-serif',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(139,111,71,0.08)' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'rgba(139,111,71,0.03)' }}
                  >
                    <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                      <span style={{ fontWeight: 600, fontSize: '0.75rem' }}>{order.clientName}</span>
                      <span style={{ color: 'var(--text-secondary)', margin: '0 6px', fontSize: '0.7rem' }}>&mdash;</span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{shortDescription(order.description)}</span>
                    </div>
                    <span style={{ fontWeight: 600, fontSize: '0.75rem', color: 'var(--accent-gold)', whiteSpace: 'nowrap', marginLeft: 8 }}>
                      {order.total.toFixed(0)} &euro;
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
            </>
          )}
        </div>

        {/* KPI Cards 2x2 grid */}
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : '1fr 1fr', gap: 10 }}>
        {/* CA du mois */}
        <div className="card" style={{ position: 'relative', overflow: 'hidden' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            CA du mois
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-gold)', fontFamily: "'Playfair Display', serif", margin: '4px 0' }}>
            {loading ? '...' : `${fmt(monthCA)} \u20ac`}
          </div>
          {!loading && caProgression !== null && (
            <div style={{
              fontSize: '0.72rem', fontWeight: 600,
              color: caProgression >= 0 ? 'var(--accent-green)' : 'var(--accent-red)',
              display: 'flex', alignItems: 'center', gap: 4,
            }}>
              {caProgression >= 0 ? '\u25B2' : '\u25BC'} {Math.abs(caProgression).toFixed(0)}% vs {MONTHS_FR[prevMonth - 1]}
            </div>
          )}
          {!loading && caProgression === null && (
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
              Pas de données {MONTHS_FR[prevMonth - 1]}
            </div>
          )}
        </div>

        {/* Dépenses */}
        <div className="card">
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Dépenses
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-red)', fontFamily: "'Playfair Display', serif", margin: '4px 0' }}>
            {loading ? '...' : `${fmt(monthExpenses)} \u20ac`}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
            {!loading && monthCA > 0 ? `${((monthExpenses / monthCA) * 100).toFixed(0)}% du CA` : ''}
          </div>
        </div>

        {/* Bénéfice */}
        <div className="card">
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Bénéfice
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-green)', fontFamily: "'Playfair Display', serif", margin: '4px 0' }}>
            {loading ? '...' : `${fmt(monthProfit)} \u20ac`}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
            {!loading && monthCA > 0 ? `${((monthProfit / monthCA) * 100).toFixed(0)}% de marge` : ''}
          </div>
        </div>

        {/* Commandes */}
        <div className="card">
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Commandes
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-brown)', fontFamily: "'Playfair Display', serif", margin: '4px 0' }}>
            {loading ? '...' : monthOrderCount}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
            {!loading ? `${nextMonthOrderCount} le mois prochain` : ''}
          </div>
        </div>
        </div>{/* close 2x2 KPI grid */}
      </div>{/* close today + KPI row */}

      {/* Reminder Alerts */}
      {alerts.length > 0 && (
        <div className="card" style={{ marginBottom: 16, borderLeft: '4px solid var(--accent-red)', ...sectionStyle(120) }}>
          <h3 style={{ margin: '0 0 10px', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            🔔 Relances
            <span style={{
              background: 'var(--accent-red)', color: '#fff', borderRadius: 12,
              padding: '1px 8px', fontSize: '0.68rem', fontWeight: 600,
            }}>
              {alerts.length}
            </span>
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {alerts.map(alert => {
              // Generate auto message from templates
              const ruleType = alert.ruleName.includes('goût') ? 'flavor_pending' : 'pickup_info'
              const dateFmt = (() => { const d = alert.orderDate.split('-'); return `${d[2]}/${d[1]}` })()
              const firstName = alert.clientName.split(' ')[0]
              const tpl = reminderTemplates[ruleType]
              const autoMessage = tpl
                ? tpl.replace(/\{client\}/g, firstName).replace(/\{date\}/g, dateFmt)
                : `Coucou ${firstName} 😊\nTa commande est prévue pour le ${dateFmt}.`

              return (
                <div key={alert.id} style={{
                  padding: '10px 12px', borderRadius: 8,
                  background: 'rgba(220,53,69,0.06)', border: '1px solid rgba(220,53,69,0.15)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{
                        fontSize: '0.68rem', fontWeight: 600, padding: '2px 8px', borderRadius: 6,
                        background: alert.ruleName.includes('goût') ? 'var(--accent-gold)' : 'var(--accent-brown)',
                        color: '#fff',
                      }}>
                        {alert.ruleName}
                      </span>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>{alert.clientName}</span>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                        — J-{alert.daysUntil}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button
                        className="btn btn-primary"
                        style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                        onClick={async () => {
                          await fetch('/api/reminders/check', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: alert.id, action: 'done' }),
                          })
                          setAlerts(alerts.filter(a => a.id !== alert.id))
                        }}
                      >
                        ✓ Fait
                      </button>
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                        onClick={async () => {
                          await fetch('/api/reminders/check', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: alert.id, action: 'dismiss' }),
                          })
                          setAlerts(alerts.filter(a => a.id !== alert.id))
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  {/* Copy message button */}
                  <div style={{ position: 'relative', display: 'inline-block' }}>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(autoMessage)
                          const el = document.getElementById(`copied-${alert.id}`)
                          if (el) { el.style.opacity = '1'; setTimeout(() => { el.style.opacity = '0' }, 1500) }
                        } catch { /* fallback */ }
                      }}
                    >
                      📋 Copier le message
                    </button>
                    <span id={`copied-${alert.id}`} style={{
                      position: 'absolute', top: -8, right: -8, fontSize: '0.68rem', fontWeight: 600,
                      color: 'var(--accent-green)', background: '#fff', padding: '2px 8px', borderRadius: 6,
                      opacity: 0, transition: 'opacity 0.3s', boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                    }}>
                      ✓ Copié !
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Month Calendar + Shopping List */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '2fr 1fr', gap: 16, marginBottom: 20, ...sectionStyle(240) }}>
        {/* Month Calendar */}
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
              {MONTHS_FR[todayMonth - 1].charAt(0).toUpperCase() + MONTHS_FR[todayMonth - 1].slice(1)} {todayYear}
            </h3>
            <Link href="/calendar" style={{
              fontSize: '0.78rem', color: 'var(--accent-brown)', textDecoration: 'none',
              fontWeight: 600, padding: '4px 12px', borderRadius: 8,
              border: '1px solid var(--border-color)', transition: 'background 0.15s',
            }}>
              Voir le calendrier &rarr;
            </Link>
          </div>

          {/* Day headers */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', marginBottom: 4 }}>
            {DAYS_FR.map(d => (
              <div key={d} style={{
                textAlign: 'center', fontSize: isMobile ? '0.65rem' : '0.65rem', fontWeight: 600,
                color: 'var(--accent-brown)', textTransform: 'uppercase',
                letterSpacing: '0.5px', padding: '4px 0',
                fontFamily: 'var(--font-dm-sans), sans-serif',
              }}>
                {isMobile ? d.charAt(0) : d}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gridAutoRows: isMobile ? 'auto' : '1fr',
            border: isMobile ? 'none' : '1px solid var(--border-light)',
            borderRadius: 8, overflow: 'hidden',
          }}>
            {calendarCells.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} style={{
                  minHeight: isMobile ? 48 : 56, padding: 3,
                  borderRight: isMobile ? 'none' : '1px solid var(--border-light)',
                  borderBottom: isMobile ? 'none' : '1px solid var(--border-light)',
                  background: isMobile ? 'transparent' : 'var(--bg-primary)', opacity: 0.5,
                }} />
              }

              const isToday = day === todayDay
              const dayOrds = ordersByDay[day] || []
              const dayTotal = dayOrds.reduce((s, o) => s + o.total, 0)
              const orderCount = dayOrds.length

              if (isMobile) {
                // iPhone-style: number + dots
                return (
                  <div
                    key={day}
                    onClick={() => { if (orderCount > 0) setSelectedDayPopup(selectedDayPopup === day ? null : day) }}
                    style={{
                      minHeight: 48,
                      display: 'flex', flexDirection: 'column',
                      alignItems: 'center', justifyContent: 'center',
                      padding: '6px 2px', cursor: orderCount > 0 ? 'pointer' : 'default',
                    }}
                  >
                    <div style={{
                      width: 30, height: 30, borderRadius: '50%',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.82rem',
                      fontWeight: isToday ? 700 : 400,
                      color: isToday ? '#fff' : 'var(--text-primary)',
                      background: isToday ? 'var(--accent-brown)' : 'transparent',
                    }}>
                      {day}
                    </div>
                    {orderCount > 0 && (
                      <div style={{ display: 'flex', gap: 3, marginTop: 3 }}>
                        {Array.from({ length: Math.min(orderCount, 3) }).map((_, i) => (
                          <div key={i} style={{
                            width: 5, height: 5, borderRadius: '50%',
                            background: 'var(--accent-gold)',
                          }} />
                        ))}
                      </div>
                    )}
                  </div>
                )
              }

              // Desktop: full cells with names
              return (
                <div
                  key={day}
                  style={{
                    minHeight: 56, padding: 3, overflow: 'hidden',
                    display: 'flex', flexDirection: 'column',
                    borderRight: '1px solid var(--border-light)',
                    borderBottom: '1px solid var(--border-light)',
                    background: isToday ? 'rgba(139,111,71,0.08)' : 'transparent',
                    transition: 'background 0.15s',
                  }}
                >
                  <div style={{
                    fontSize: '0.72rem',
                    fontWeight: isToday ? 700 : 400,
                    color: isToday ? 'var(--accent-brown)' : 'var(--text-primary)',
                    padding: '1px 4px', marginBottom: 2,
                    fontFamily: 'var(--font-dm-sans), sans-serif',
                  }}>
                    {day}
                  </div>

                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {dayOrds.slice(0, 2).map(order => (
                      <div
                        key={order.id}
                        onClick={() => setSelectedOrder(order)}
                        style={{
                          fontSize: '0.6rem', padding: '1px 4px', borderRadius: 3,
                          borderLeft: `2px solid ${getStatusColor(order.status)}`,
                          background: 'rgba(139,111,71,0.05)', cursor: 'pointer',
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          transition: 'background 0.15s',
                          fontFamily: 'var(--font-dm-sans), sans-serif',
                        }}
                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(139,111,71,0.12)' }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'rgba(139,111,71,0.05)' }}
                      >
                        {order.clientName.split(' ')[0]}
                      </div>
                    ))}
                    {dayOrds.length > 2 && (
                      <div style={{ fontSize: '0.55rem', color: 'var(--text-secondary)', padding: '0 4px' }}>
                        +{dayOrds.length - 2}
                      </div>
                    )}
                  </div>

                  {dayTotal > 0 && (
                    <div style={{
                      fontSize: '0.58rem', fontWeight: 600, color: 'var(--accent-green)',
                      textAlign: 'right', marginTop: 'auto', padding: '0 2px',
                    }}>
                      {dayTotal.toFixed(0)}&euro;
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Shopping List Preview */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Liste de courses</h3>
          </div>

          {loading ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Chargement...</div>
          ) : !shoppingData || shoppingData.shoppingList.length === 0 ? (
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', padding: '12px 0' }}>
              Aucun ingrédient nécessaire cette semaine
            </div>
          ) : (
            <>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {shoppingData.shoppingList.map((item, i) => (
                  <div key={i} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '6px 10px', borderRadius: 8,
                    background: i % 2 === 0 ? 'rgba(139,111,71,0.03)' : 'transparent',
                    fontSize: '0.8rem', fontFamily: 'var(--font-dm-sans), sans-serif',
                  }}>
                    <span>{item.purchaseLabel}</span>
                    {item.estimatedCost > 0 && (
                      <span style={{ color: 'var(--text-secondary)', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                        ~{item.estimatedCost.toFixed(0)} &euro;
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div style={{
                marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border-light)',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Estimation : <strong style={{ color: 'var(--accent-red)' }}>{shoppingData.totalEstimatedCost.toFixed(0)} &euro;</strong>
                </span>
                <Link href="/shopping-list" style={{
                  fontSize: '0.75rem', color: 'var(--accent-brown)', textDecoration: 'none',
                  fontWeight: 600,
                }}>
                  Voir tout &rarr;
                </Link>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Day Popup */}
      {selectedDayPopup !== null && ordersByDay[selectedDayPopup] && ordersByDay[selectedDayPopup].length > 0 && (
        <div
          onClick={() => setSelectedDayPopup(null)}
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 1000, backdropFilter: 'blur(4px)', padding: 16, overflowY: 'auto',
          }}
        >
          <div onClick={e => e.stopPropagation()} style={{
            background: 'var(--bg-card)', borderRadius: 18, padding: 24,
            maxWidth: 520, width: '90%', boxShadow: '0 24px 64px rgba(0,0,0,0.25)',
            fontFamily: 'var(--font-dm-sans), sans-serif', maxHeight: '80vh', overflowY: 'auto',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ fontSize: '1.1rem', margin: 0 }}>
                {selectedDayPopup} {MONTHS_FR[todayMonth - 1]} {todayYear}
              </h3>
              <button onClick={() => setSelectedDayPopup(null)} style={{
                background: 'none', border: 'none', cursor: 'pointer',
                fontSize: '1.4rem', color: 'var(--text-secondary)',
              }}>&times;</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {ordersByDay[selectedDayPopup].map(order => (
                <div key={order.id} onClick={() => { setSelectedDayPopup(null); setSelectedOrder(order) }} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '10px 14px', borderRadius: 10,
                  borderLeft: `4px solid ${getStatusColor(order.status)}`,
                  background: 'rgba(139,111,71,0.04)', cursor: 'pointer',
                  transition: 'background 0.15s',
                }}>
                  <div>
                    <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{order.clientName}</span>
                    <span style={{ color: 'var(--text-secondary)', margin: '0 8px' }}>&mdash;</span>
                    <span style={{ fontSize: '0.85rem' }}>{shortDescription(order.description)}</span>
                  </div>
                  <span style={{ fontWeight: 600, color: 'var(--accent-gold)', whiteSpace: 'nowrap', marginLeft: 12 }}>
                    {order.total.toFixed(0)} &euro;
                  </span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--border-light)', textAlign: 'right' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Total : </span>
              <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--accent-green)' }}>
                {ordersByDay[selectedDayPopup].reduce((s, o) => s + o.total, 0).toFixed(0)} &euro;
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <OrderModal
          order={selectedOrder}
          allOrders={todayOrders.length > 0 ? todayOrders : orders}
          onClose={() => setSelectedOrder(null)}
          onNavigate={setSelectedOrder}
        />
      )}
    </div>
  )
}

function OrderModal({ order, allOrders, onClose, onNavigate }: {
  order: Order
  allOrders: Order[]
  onClose: () => void
  onNavigate: (o: Order) => void
}) {
  // Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') goToPrev()
      if (e.key === 'ArrowRight') goToNext()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  })

  const idx = allOrders.findIndex(o => o.id === order.id)
  const hasPrev = idx > 0
  const hasNext = idx < allOrders.length - 1

  const goToPrev = () => { if (hasPrev) onNavigate(allOrders[idx - 1]) }
  const goToNext = () => { if (hasNext) onNavigate(allOrders[idx + 1]) }

  const parsed = parseOrderDate(order.orderDate)
  const dateStr = parsed ? `${parsed.day} ${MONTHS_FR[parsed.month - 1]} ${parsed.year}` : order.orderDate

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 1000, backdropFilter: 'blur(4px)', padding: 16, overflowY: 'auto',
        animation: 'fadeIn 0.2s ease',
      }}
    >
      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
      `}</style>
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--bg-card)', borderRadius: 18, padding: 28,
          maxWidth: 480, width: '90%', boxShadow: '0 24px 64px rgba(0,0,0,0.25)',
          fontFamily: 'var(--font-dm-sans), sans-serif',
          animation: 'slideUp 0.25s ease',
        }}
      >
        {/* Header with navigation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              onClick={goToPrev}
              disabled={!hasPrev}
              style={{
                background: 'none', border: '1px solid var(--border-color)', borderRadius: 8,
                padding: '4px 10px', cursor: hasPrev ? 'pointer' : 'default',
                opacity: hasPrev ? 1 : 0.3, fontSize: '0.9rem', color: 'var(--text-primary)',
                transition: 'background 0.15s',
              }}
            >
              &larr;
            </button>
            <div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Commande #{order.id} {allOrders.length > 1 && `\u2022 ${idx + 1}/${allOrders.length}`}
              </div>
              <h3 style={{ margin: 0, fontSize: '1.2rem' }}>{order.clientName}</h3>
            </div>
            <button
              onClick={goToNext}
              disabled={!hasNext}
              style={{
                background: 'none', border: '1px solid var(--border-color)', borderRadius: 8,
                padding: '4px 10px', cursor: hasNext ? 'pointer' : 'default',
                opacity: hasNext ? 1 : 0.3, fontSize: '0.9rem', color: 'var(--text-primary)',
                transition: 'background 0.15s',
              }}
            >
              &rarr;
            </button>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              fontSize: '1.4rem', color: 'var(--text-secondary)', padding: '0 4px',
              transition: 'color 0.15s',
            }}
          >
            &times;
          </button>
        </div>

        {(() => {
          const p = parseDescriptionDisplay(order.description)
          const labelStyle = { fontSize: '0.68rem', color: 'var(--text-secondary)', marginBottom: 4, textTransform: 'uppercase' as const, letterSpacing: '0.5px' }
          const cellStyle = { padding: '10px 14px', background: 'rgba(139,111,71,0.05)', borderRadius: 10 }
          const accentCellStyle = { ...cellStyle, background: 'rgba(196,149,106,0.08)' }
          const tagStyle = { padding: '3px 10px', borderRadius: 20, fontSize: '0.8rem', fontWeight: 500 as const, background: 'rgba(139,111,71,0.1)' }

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Instagram */}
              {order.notes && order.notes.includes('@') && (
                <a href={`https://instagram.com/${order.notes.match(/@[\w.]+/)?.[0]?.replace('@','')}`}
                  target="_blank" rel="noopener noreferrer"
                  style={{ fontSize: '0.78rem', color: 'var(--accent-gold)', textDecoration: 'none' }}>
                  📱 {order.notes.match(/@[\w.]+/)?.[0]}
                </a>
              )}

              {/* Gâteau + Parts */}
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 2, ...cellStyle }}>
                  <div style={labelStyle}>Gâteau</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600 }}>{p.type || 'Non renseigné'}</div>
                </div>
                {p.parts && (
                  <div style={{ flex: 1, ...cellStyle }}>
                    <div style={labelStyle}>Parts</div>
                    <div style={{ fontSize: '0.95rem', fontWeight: 600 }}>{p.parts}</div>
                  </div>
                )}
              </div>

              {/* Génoise + Goûts */}
              {(p.genoise || p.flavors.length > 0) && (
                <div style={{ display: 'flex', gap: 8 }}>
                  {p.genoise && (
                    <div style={{ flex: 1, ...accentCellStyle }}>
                      <div style={labelStyle}>Génoise</div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>{p.genoise}</div>
                    </div>
                  )}
                  {p.flavors.length > 0 && (
                    <div style={{ flex: 2, ...accentCellStyle }}>
                      <div style={labelStyle}>Goûts</div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {p.flavors.map((f, fi) => <span key={fi} style={tagStyle}>{f}</span>)}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Cupcakes */}
              {p.cupcakes && (
                <div style={accentCellStyle}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: p.cupcakes.flavors.length > 0 ? 8 : 0 }}>
                    <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>🧁 Cupcakes</div>
                    {p.cupcakes.qty && (
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        x<span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{p.cupcakes.qty}</span>
                      </div>
                    )}
                  </div>
                  {p.cupcakes.flavors.length > 0 && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {p.cupcakes.flavors.map((f, fi) => <span key={fi} style={tagStyle}>{f}</span>)}
                    </div>
                  )}
                </div>
              )}

              {/* Extras */}
              {p.extras.length > 0 && (
                <div style={cellStyle}>
                  <div style={labelStyle}>Extras</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {p.extras.map((e, ei) => <span key={ei} style={{ ...tagStyle, background: 'rgba(196,149,106,0.12)', color: 'var(--accent-brown)' }}>{e}</span>)}
                  </div>
                </div>
              )}

              {/* Thème */}
              {p.theme && (
                <div style={{ ...cellStyle, background: 'rgba(107,158,125,0.08)' }}>
                  <div style={labelStyle}>Thème</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--accent-green)' }}>{p.theme}</div>
                </div>
              )}

              {/* Date + Statut */}
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 1, ...cellStyle }}>
                  <div style={labelStyle}>Date</div>
                  <div style={{ fontSize: '0.88rem' }}>{dateStr}</div>
                </div>
                <div style={{ flex: 1, ...cellStyle }}>
                  <div style={labelStyle}>Statut</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 600, color: getStatusColor(order.status) }}>{order.status}</div>
                </div>
              </div>

              {/* Paiement — 3 colonnes */}
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 1, ...cellStyle }}>
                  <div style={labelStyle}>Prix</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600 }}>{order.price.toFixed(0)} &euro;</div>
                </div>
                <div style={{ flex: 1, ...cellStyle }}>
                  <div style={labelStyle}>Acompte{order.firstPaymentMethod !== 'X' ? ` (${order.firstPaymentMethod})` : ''}</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600, color: order.firstPayment > 0 ? 'var(--accent-green)' : 'inherit' }}>
                    {order.firstPayment.toFixed(0)} &euro;
                  </div>
                </div>
                <div style={{ flex: 1, ...cellStyle }}>
                  <div style={labelStyle}>Reste</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600, color: order.balancePaid ? 'var(--accent-green)' : order.remaining > 0 ? 'var(--accent-red)' : 'inherit' }}>
                    {order.remaining.toFixed(0)} &euro;
                    {order.balancePaid && <span style={{ fontSize: '0.65rem', display: 'block', color: 'var(--accent-green)', marginTop: 2 }}>Payé{order.balancePaymentMethod !== 'X' ? ` (${order.balancePaymentMethod})` : ''}</span>}
                  </div>
                </div>
              </div>

              {/* Total */}
              <div style={{ padding: '12px 14px', borderRadius: 10, background: 'rgba(139,111,71,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={labelStyle}>Total</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--accent-gold)', fontFamily: "'Playfair Display', serif" }}>
                  {order.total.toFixed(0)} &euro;
                </div>
              </div>
            </div>
          )
        })()}
      </div>
    </div>
  )
}

// QuickOrderModal removed — "+ Commande" now redirects to /month/YEAR/MONTH?add=1
/* eslint-disable @typescript-eslint/no-unused-vars */
function _OriginalQuickOrderModal({ onClose, onSave }: { onClose: () => void; onSave: () => void }) {
  const now = new Date()
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

  const [form, setForm] = useState({
    orderDate: todayStr,
    clientName: '',
    cakeType: '',
    description: '',
    price: 0,
    firstPayment: 0,
    firstPaymentMethod: 'X',
    status: 'A faire',
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const total = form.price
  const remaining = total - form.firstPayment

  const handleSubmit = async () => {
    if (!form.clientName) return
    setSaving(true)
    const desc = form.description || form.cakeType
    const d = form.orderDate
    const month = d.includes('-') ? parseInt(d.split('-')[1]) : parseInt(d.split('/')[1])
    const year = d.includes('-') ? parseInt(d.split('-')[0]) : parseInt(d.split('/')[2])

    await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderDate: form.orderDate,
        clientName: form.clientName,
        description: desc,
        price: form.price,
        deliveryFee: 0,
        firstPayment: form.firstPayment,
        firstPaymentMethod: form.firstPaymentMethod,
        balancePaid: remaining <= 0,
        balancePaymentMethod: 'X',
        status: form.status,
        remaining: Math.max(remaining, 0),
        total,
        month,
        year,
      }),
    })
    setSaving(false)
    onSave()
  }

  const set = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }))

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-content">
        <h2 style={{ margin: '0 0 18px', fontSize: '1.2rem' }}>Nouvelle commande</h2>

        <div className="modal-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label className="form-label">Date</label>
            <input className="form-input" type="date" value={form.orderDate} onChange={e => set('orderDate', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Client</label>
            <input className="form-input" value={form.clientName} onChange={e => set('clientName', e.target.value)} placeholder="Nom du client" />
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <label className="form-label">Type de gâteau</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {CAKE_TYPES.map(ct => (
              <button
                key={ct}
                type="button"
                onClick={() => set('cakeType', ct)}
                style={{
                  padding: '6px 14px', borderRadius: 20, border: '1px solid var(--border-color)',
                  background: form.cakeType === ct ? 'var(--accent-brown)' : 'var(--bg-primary)',
                  color: form.cakeType === ct ? '#fff' : 'var(--text-primary)',
                  cursor: 'pointer', fontSize: '0.82rem', fontWeight: 500,
                  transition: 'all 0.15s', fontFamily: 'var(--font-dm-sans), sans-serif',
                }}
              >
                {ct}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <label className="form-label">Description</label>
          <input className="form-input" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Ex: Layer cake 20pt Génoise Vanille..." />
        </div>

        <div className="modal-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 14 }}>
          <div>
            <label className="form-label">Prix (&euro;)</label>
            <input className="form-input" type="number" value={form.price || ''} onChange={e => set('price', parseFloat(e.target.value) || 0)} />
          </div>
          <div>
            <label className="form-label">Acompte (&euro;)</label>
            <input className="form-input" type="number" value={form.firstPayment || ''} onChange={e => set('firstPayment', parseFloat(e.target.value) || 0)} />
          </div>
        </div>

        {form.firstPayment > 0 && (
          <div style={{ marginTop: 10 }}>
            <label className="form-label">Moyen de paiement</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {PAYMENT_METHODS.filter(m => m !== 'X').map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => set('firstPaymentMethod', m)}
                  style={{
                    padding: '5px 12px', borderRadius: 20, border: '1px solid var(--border-color)',
                    background: form.firstPaymentMethod === m ? 'var(--accent-brown)' : 'var(--bg-primary)',
                    color: form.firstPaymentMethod === m ? '#fff' : 'var(--text-primary)',
                    cursor: 'pointer', fontSize: '0.78rem', fontFamily: 'var(--font-dm-sans), sans-serif',
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        )}

        <div style={{
          marginTop: 14, padding: '10px 14px', borderRadius: 10,
          background: 'rgba(139,111,71,0.06)',
          display: 'flex', justifyContent: 'space-between',
        }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Total : <strong style={{ color: 'var(--accent-gold)' }}>{total} &euro;</strong></span>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Reste : <strong style={{ color: remaining > 0 ? 'var(--accent-red)' : 'var(--accent-green)' }}>{Math.max(remaining, 0)} &euro;</strong></span>
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 18 }}>
          <button className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={saving || !form.clientName}>
            {saving ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  )
}
