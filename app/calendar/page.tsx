'use client'

import { useState, useEffect, useCallback } from 'react'

const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const MONTHS_FR_CAP = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
const DAYS_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

type Order = {
  id: number
  orderDate: string
  clientName: string
  description: string
  status: string
  total: number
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

function getOrderStatusType(status: string): 'completed' | 'pending' | 'cancelled' {
  const s = status.trim().toLowerCase()
  if (s.includes('terminé') || s.includes('termine') || s.includes('livré') || s.includes('livre')) return 'completed'
  if (s === 'x' || s.includes('annulé') || s.includes('annule')) return 'cancelled'
  return 'pending'
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

function getFirstDayOfWeek(year: number, month: number): number {
  // Returns 0=Mon, 1=Tue, ..., 6=Sun
  const d = new Date(year, month - 1, 1).getDay()
  return d === 0 ? 6 : d - 1
}

export default function CalendarPage() {
  const today = new Date()
  const [currentMonth, setCurrentMonth] = useState(today.getMonth() + 1)
  const [currentYear, setCurrentYear] = useState(today.getFullYear())
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month')
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() => {
    const d = new Date()
    const day = d.getDay()
    const diff = d.getDate() - (day === 0 ? 6 : day - 1)
    return new Date(d.getFullYear(), d.getMonth(), diff)
  })

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/orders?year=${currentYear}&month=${currentMonth}`)
      if (res.ok) {
        setOrders(await res.json())
      }
    } catch {
      console.error('Failed to fetch orders')
    }
    setLoading(false)
  }, [currentYear, currentMonth])

  useEffect(() => { fetchOrders() }, [fetchOrders])

  const goToPrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentMonth(12)
      setCurrentYear(y => y - 1)
    } else {
      setCurrentMonth(m => m - 1)
    }
  }

  const goToNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1)
      setCurrentYear(y => y + 1)
    } else {
      setCurrentMonth(m => m + 1)
    }
  }

  const goToToday = () => {
    setCurrentMonth(today.getMonth() + 1)
    setCurrentYear(today.getFullYear())
    const d = new Date()
    const day = d.getDay()
    const diff = d.getDate() - (day === 0 ? 6 : day - 1)
    setCurrentWeekStart(new Date(d.getFullYear(), d.getMonth(), diff))
  }

  const goToPrevWeek = () => {
    const prev = new Date(currentWeekStart)
    prev.setDate(prev.getDate() - 7)
    setCurrentWeekStart(prev)
    // Update month/year if needed for data fetching
    if (prev.getMonth() + 1 !== currentMonth || prev.getFullYear() !== currentYear) {
      setCurrentMonth(prev.getMonth() + 1)
      setCurrentYear(prev.getFullYear())
    }
  }

  const goToNextWeek = () => {
    const next = new Date(currentWeekStart)
    next.setDate(next.getDate() + 7)
    setCurrentWeekStart(next)
    if (next.getMonth() + 1 !== currentMonth || next.getFullYear() !== currentYear) {
      setCurrentMonth(next.getMonth() + 1)
      setCurrentYear(next.getFullYear())
    }
  }

  // Get week days for week view
  const weekDays: Date[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(currentWeekStart)
    d.setDate(d.getDate() + i)
    weekDays.push(d)
  }

  // Group orders by day
  const ordersByDay: Record<number, Order[]> = {}
  orders.forEach(order => {
    const parsed = parseOrderDate(order.orderDate)
    if (parsed && parsed.month === currentMonth && parsed.year === currentYear) {
      if (!ordersByDay[parsed.day]) ordersByDay[parsed.day] = []
      ordersByDay[parsed.day].push(order)
    }
  })

  const daysInMonth = getDaysInMonth(currentYear, currentMonth)
  const firstDay = getFirstDayOfWeek(currentYear, currentMonth)
  const isToday = (day: number) =>
    day === today.getDate() && currentMonth === today.getMonth() + 1 && currentYear === today.getFullYear()

  const getDayCellBg = (day: number): string => {
    const count = ordersByDay[day]?.length || 0
    if (count >= 5) return 'rgba(196,106,106,0.1)'
    if (count >= 3) return 'rgba(196,149,106,0.1)'
    return ''
  }

  const handleOrderClick = (order: Order) => {
    const parsed = parseOrderDate(order.orderDate)
    const dateStr = parsed ? `${parsed.day} ${MONTHS_FR[parsed.month - 1]} ${parsed.year}` : order.orderDate
    alert(`Commande #${order.id}\n${order.clientName}\n${order.description}\nDate: ${dateStr}\nStatut: ${order.status}\nTotal: ${order.total.toFixed(2)} \u20ac`)
  }

  const handleEmptyDayClick = (day: number) => {
    console.log(`Add order for ${day} ${MONTHS_FR[currentMonth - 1]} ${currentYear}`)
  }

  // Build grid cells: leading blanks + days
  const cells: (number | null)[] = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.8rem', marginBottom: 16 }}>
          Calendrier <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>&mdash; {
            viewMode === 'week'
              ? `${weekDays[0].getDate()}-${weekDays[6].getDate()} ${MONTHS_FR[weekDays[0].getMonth()]} ${weekDays[0].getFullYear()}`
              : `${MONTHS_FR_CAP[currentMonth - 1]} ${currentYear}`
          }</span>
        </h1>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          {/* Navigation */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              onClick={viewMode === 'week' ? goToPrevWeek : goToPrevMonth}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 8,
                padding: '6px 12px',
                cursor: 'pointer',
                fontSize: '0.9rem',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-dm-sans), sans-serif',
              }}
            >
              &laquo;
            </button>
            <button
              onClick={goToToday}
              className="btn btn-primary"
              style={{ fontSize: '0.82rem', padding: '6px 16px' }}
            >
              Aujourd&apos;hui
            </button>
            <button
              onClick={viewMode === 'week' ? goToNextWeek : goToNextMonth}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 8,
                padding: '6px 12px',
                cursor: 'pointer',
                fontSize: '0.9rem',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-dm-sans), sans-serif',
              }}
            >
              &raquo;
            </button>
          </div>

          {/* View Toggle */}
          <div style={{
            display: 'flex',
            background: 'var(--bg-primary)',
            borderRadius: 8,
            border: '1px solid var(--border-color)',
            overflow: 'hidden',
          }}>
            <button
              onClick={() => setViewMode('month')}
              style={{
                padding: '6px 14px',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.82rem',
                fontFamily: 'var(--font-dm-sans), sans-serif',
                fontWeight: viewMode === 'month' ? 600 : 400,
                background: viewMode === 'month' ? 'var(--accent-brown)' : 'transparent',
                color: viewMode === 'month' ? '#fff' : 'var(--text-secondary)',
                transition: 'all 0.2s',
              }}
            >
              Mois
            </button>
            <button
              onClick={() => setViewMode('week')}
              style={{
                padding: '6px 14px',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.82rem',
                fontFamily: 'var(--font-dm-sans), sans-serif',
                fontWeight: viewMode === 'week' ? 600 : 400,
                background: viewMode === 'week' ? 'var(--accent-brown)' : 'transparent',
                color: viewMode === 'week' ? '#fff' : 'var(--text-secondary)',
                transition: 'all 0.2s',
              }}
            >
              Semaine
            </button>
          </div>

          {loading && (
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', marginLeft: 8 }}>
              Chargement...
            </span>
          )}
        </div>
      </div>

      {viewMode === 'month' ? (
        /* Month View */
        <div className="card" style={{ borderRadius: 16, overflow: 'hidden' }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            background: 'var(--bg-primary)',
            borderBottom: '2px solid var(--border-color)',
          }}>
            {DAYS_FR.map(day => (
              <div key={day} style={{
                padding: '10px 8px',
                textAlign: 'center',
                fontWeight: 600,
                fontSize: '0.72rem',
                textTransform: 'uppercase',
                letterSpacing: '0.8px',
                color: 'var(--accent-brown)',
                fontFamily: 'var(--font-dm-sans), sans-serif',
              }}>
                {day}
              </div>
            ))}
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
          }}>
            {cells.map((day, idx) => {
              if (day === null) {
                return (
                  <div key={`empty-${idx}`} style={{
                    minHeight: 100,
                    borderRight: '1px solid var(--border-light)',
                    borderBottom: '1px solid var(--border-light)',
                    background: 'var(--bg-primary)',
                    opacity: 0.5,
                  }} />
                )
              }

              const dayOrders = ordersByDay[day] || []
              const bgColor = getDayCellBg(day)
              const todayHighlight = isToday(day)

              return (
                <div
                  key={day}
                  onClick={() => dayOrders.length === 0 && handleEmptyDayClick(day)}
                  style={{
                    minHeight: 100,
                    borderRight: '1px solid var(--border-light)',
                    borderBottom: '1px solid var(--border-light)',
                    padding: 4,
                    cursor: dayOrders.length === 0 ? 'pointer' : 'default',
                    background: bgColor || 'var(--bg-card)',
                    borderTop: todayHighlight ? '3px solid var(--accent-brown)' : 'none',
                    transition: 'background 0.15s',
                    position: 'relative',
                  }}
                  onMouseEnter={e => {
                    if (!bgColor) (e.currentTarget as HTMLDivElement).style.background = 'var(--bg-card-hover)'
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLDivElement).style.background = bgColor || 'var(--bg-card)'
                  }}
                >
                  <div style={{
                    fontSize: '0.82rem',
                    fontWeight: todayHighlight ? 700 : 500,
                    color: todayHighlight ? 'var(--accent-brown)' : 'var(--text-primary)',
                    padding: '2px 4px',
                    marginBottom: 2,
                    display: 'inline-block',
                    borderRadius: todayHighlight ? '50%' : 0,
                    background: todayHighlight ? 'rgba(139,111,71,0.12)' : 'transparent',
                    minWidth: todayHighlight ? 24 : 'auto',
                    textAlign: 'center',
                  }}>
                    {day}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {dayOrders.map(order => {
                      const statusType = getOrderStatusType(order.status)
                      const borderColor = statusType === 'completed'
                        ? 'var(--accent-green)'
                        : statusType === 'cancelled'
                          ? 'var(--text-secondary)'
                          : 'var(--accent-gold)'

                      return (
                        <div
                          key={order.id}
                          onClick={e => { e.stopPropagation(); handleOrderClick(order) }}
                          style={{
                            fontSize: '0.72rem',
                            lineHeight: 1.3,
                            padding: '2px 6px',
                            borderRadius: 4,
                            borderLeft: `3px solid ${borderColor}`,
                            background: statusType === 'cancelled' ? 'rgba(138,122,109,0.08)' : 'rgba(139,111,71,0.05)',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            color: statusType === 'cancelled' ? 'var(--text-secondary)' : 'var(--text-primary)',
                            textDecoration: statusType === 'cancelled' ? 'line-through' : 'none',
                            transition: 'background 0.15s',
                            fontFamily: 'var(--font-dm-sans), sans-serif',
                          }}
                          onMouseEnter={e => {
                            (e.currentTarget as HTMLDivElement).style.background = 'rgba(139,111,71,0.12)'
                          }}
                          onMouseLeave={e => {
                            (e.currentTarget as HTMLDivElement).style.background =
                              statusType === 'cancelled' ? 'rgba(138,122,109,0.08)' : 'rgba(139,111,71,0.05)'
                          }}
                        >
                          {order.clientName.split(' ')[0]} &mdash; {order.description}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        /* Week View */
        <div className="card" style={{ borderRadius: 16, overflow: 'hidden' }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            background: 'var(--bg-primary)',
            borderBottom: '2px solid var(--border-color)',
          }}>
            {weekDays.map((d, i) => {
              const isTodayCol = d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear()
              return (
                <div key={i} style={{
                  padding: '10px 8px',
                  textAlign: 'center',
                  fontFamily: 'var(--font-dm-sans), sans-serif',
                  borderTop: isTodayCol ? '3px solid var(--accent-brown)' : '3px solid transparent',
                }}>
                  <div style={{
                    fontWeight: 600,
                    fontSize: '0.72rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.8px',
                    color: isTodayCol ? 'var(--accent-brown)' : 'var(--text-secondary)',
                  }}>
                    {DAYS_FR[i]}
                  </div>
                  <div style={{
                    fontSize: '1.1rem',
                    fontWeight: isTodayCol ? 700 : 500,
                    color: isTodayCol ? 'var(--accent-brown)' : 'var(--text-primary)',
                    marginTop: 2,
                  }}>
                    {d.getDate()}
                  </div>
                  <div style={{
                    fontSize: '0.68rem',
                    color: 'var(--text-secondary)',
                  }}>
                    {MONTHS_FR[d.getMonth()].slice(0, 4)}.
                  </div>
                </div>
              )
            })}
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            minHeight: 400,
          }}>
            {weekDays.map((d, i) => {
              // Find orders for this specific day
              const dayNum = d.getDate()
              const monthNum = d.getMonth() + 1
              const yearNum = d.getFullYear()
              const dayOrders = orders.filter(o => {
                const parsed = parseOrderDate(o.orderDate)
                return parsed && parsed.day === dayNum && parsed.month === monthNum && parsed.year === yearNum
              })
              const isTodayCol = d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear()

              return (
                <div key={i} style={{
                  borderRight: '1px solid var(--border-light)',
                  padding: 6,
                  background: isTodayCol ? 'rgba(139,111,71,0.03)' : 'var(--bg-card)',
                }}>
                  {dayOrders.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px 4px', color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                      —
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {dayOrders.map(order => {
                        const statusType = getOrderStatusType(order.status)
                        const borderColor = statusType === 'completed'
                          ? 'var(--accent-green)'
                          : statusType === 'cancelled'
                            ? 'var(--text-secondary)'
                            : 'var(--accent-gold)'

                        return (
                          <div
                            key={order.id}
                            onClick={() => handleOrderClick(order)}
                            style={{
                              padding: '6px 8px',
                              borderRadius: 6,
                              borderLeft: `3px solid ${borderColor}`,
                              background: statusType === 'cancelled' ? 'rgba(138,122,109,0.08)' : 'rgba(139,111,71,0.06)',
                              cursor: 'pointer',
                              color: statusType === 'cancelled' ? 'var(--text-secondary)' : 'var(--text-primary)',
                              textDecoration: statusType === 'cancelled' ? 'line-through' : 'none',
                              fontFamily: 'var(--font-dm-sans), sans-serif',
                              transition: 'background 0.15s',
                            }}
                          >
                            <div style={{ fontSize: '0.78rem', fontWeight: 600, marginBottom: 2 }}>
                              {order.clientName}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.3 }}>
                              {order.description}
                            </div>
                            <div style={{ fontSize: '0.68rem', color: 'var(--accent-gold)', fontWeight: 600, marginTop: 3 }}>
                              {order.total.toFixed(2)} &euro;
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Legend */}
      <div style={{
        marginTop: 16,
        display: 'flex',
        gap: 20,
        fontSize: '0.75rem',
        color: 'var(--text-secondary)',
        fontFamily: 'var(--font-dm-sans), sans-serif',
        flexWrap: 'wrap',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 12, height: 12, borderLeft: '3px solid var(--accent-green)', background: 'rgba(139,111,71,0.05)', borderRadius: 2 }} />
          Terminé / Livré
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 12, height: 12, borderLeft: '3px solid var(--accent-gold)', background: 'rgba(139,111,71,0.05)', borderRadius: 2 }} />
          A faire / En cours
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 12, height: 12, borderLeft: '3px solid var(--text-secondary)', background: 'rgba(138,122,109,0.08)', borderRadius: 2 }} />
          Annulé
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 12, height: 12, background: 'rgba(196,149,106,0.1)', borderRadius: 2, border: '1px solid var(--border-light)' }} />
          3-4 commandes
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 12, height: 12, background: 'rgba(196,106,106,0.1)', borderRadius: 2, border: '1px solid var(--border-light)' }} />
          5+ commandes
        </div>
      </div>
    </div>
  )
}
