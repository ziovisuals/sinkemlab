'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { parseDescriptionShort, parseDescriptionDisplay } from '@/src/lib/descriptions'

const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const MONTHS_FR_CAP = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
const DAYS_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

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
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const dayPanelRef = useRef<HTMLDivElement>(null)
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() => {
    const d = new Date()
    const day = d.getDay()
    const diff = d.getDate() - (day === 0 ? 6 : day - 1)
    return new Date(d.getFullYear(), d.getMonth(), diff)
  })

  const [isMobile, setIsMobile] = useState(false)
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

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

  // Escape key to close popups
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedOrder) setSelectedOrder(null)
        else if (selectedDay !== null) setSelectedDay(null)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [selectedOrder, selectedDay])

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
    setSelectedDay(today.getDate())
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

  const getDayCellBg = (_day: number): string => {
    return ''
  }

  const handleOrderClick = (order: Order) => {
    setSelectedOrder(order)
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
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            background: 'var(--bg-primary)',
            borderBottom: '2px solid var(--border-color)',
          }}>
            {DAYS_FR.map(day => (
              <div key={day} style={{
                padding: isMobile ? '8px 2px' : '10px 8px',
                textAlign: 'center',
                fontWeight: 600,
                fontSize: isMobile ? '0.65rem' : '0.72rem',
                textTransform: 'uppercase',
                letterSpacing: '0.8px',
                color: 'var(--accent-brown)',
                fontFamily: 'var(--font-dm-sans), sans-serif',
              }}>
                {isMobile ? day.charAt(0) : day}
              </div>
            ))}
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gridAutoRows: isMobile ? 'auto' : '1fr',
          }}>
            {cells.map((day, idx) => {
              if (day === null) {
                return (
                  <div key={`empty-${idx}`} style={{
                    minHeight: isMobile ? 48 : 90,
                    borderRight: '1px solid var(--border-light)',
                    borderBottom: '1px solid var(--border-light)',
                    background: 'var(--bg-primary)',
                    opacity: 0.5,
                  }} />
                )
              }

              const dayOrders = ordersByDay[day] || []
              const todayHighlight = isToday(day)
              const orderCount = dayOrders.length

              if (isMobile) {
                // Mobile: iPhone-style compact cells
                return (
                  <div
                    key={day}
                    onClick={() => {
                      if (orderCount > 0) setSelectedDay(selectedDay === day ? null : day)
                    }}
                    style={{
                      minHeight: 48,
                      borderRight: '1px solid var(--border-light)',
                      borderBottom: '1px solid var(--border-light)',
                      display: 'flex', flexDirection: 'column',
                      alignItems: 'center', justifyContent: 'center',
                      padding: '6px 2px',
                      cursor: orderCount > 0 ? 'pointer' : 'default',
                      background: todayHighlight ? 'rgba(139,111,71,0.08)' : 'var(--bg-card)',
                    }}
                  >
                    <div style={{
                      width: 30, height: 30, borderRadius: '50%',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.82rem',
                      fontWeight: todayHighlight ? 700 : 400,
                      color: todayHighlight ? '#fff' : 'var(--text-primary)',
                      background: todayHighlight ? 'var(--accent-brown)' : 'transparent',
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

              // Desktop: full cells with order names
              return (
                <div
                  key={day}
                  onClick={() => setSelectedDay(selectedDay === day ? null : day)}
                  style={{
                    minHeight: 90,
                    borderRight: '1px solid var(--border-light)',
                    borderBottom: '1px solid var(--border-light)',
                    padding: 4,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    cursor: 'pointer',
                    background: todayHighlight ? 'rgba(139,111,71,0.08)' : 'var(--bg-card)',
                    transition: 'background 0.15s',
                    position: 'relative',
                  }}
                  onMouseEnter={e => {
                    (e.currentTarget as HTMLDivElement).style.background = todayHighlight ? 'rgba(139,111,71,0.14)' : 'var(--bg-card-hover)'
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLDivElement).style.background = todayHighlight ? 'rgba(139,111,71,0.08)' : 'var(--bg-card)'
                  }}
                >
                  <div style={{
                    fontSize: '0.82rem',
                    fontWeight: todayHighlight ? 700 : 500,
                    color: todayHighlight ? 'var(--accent-brown)' : 'var(--text-primary)',
                    padding: '2px 4px',
                    marginBottom: 2,
                    textAlign: 'center',
                  }}>
                    {day}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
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
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            maxWidth: '100%',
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
                          {order.clientName.split(' ')[0]} &mdash; {shortDescription(order.description)}
                        </div>
                      )
                    })}
                  </div>

                  {dayOrders.length > 0 && (() => {
                    const dayTotal = dayOrders.reduce((sum, o) => sum + o.total, 0)
                    return dayTotal > 0 ? (
                      <div style={{
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        color: 'var(--accent-green)',
                        textAlign: 'right',
                        padding: '2px 4px 0',
                        marginTop: 'auto',
                        fontFamily: 'var(--font-dm-sans), sans-serif',
                      }}>
                        {dayTotal.toFixed(0)} &euro;
                      </div>
                    ) : null
                  })()}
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

      {/* Selected Day Popup */}
      {selectedDay !== null && ordersByDay[selectedDay] && ordersByDay[selectedDay].length > 0 && (
        <div
          onClick={() => setSelectedDay(null)}
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 1000, backdropFilter: 'blur(4px)',
            animation: 'calModalFadeIn 0.2s ease',
            padding: 16, overflowY: 'auto',
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: 'var(--bg-card)', borderRadius: 18, padding: 24,
              maxWidth: 520, width: '90%', boxShadow: '0 24px 64px rgba(0,0,0,0.25)',
              fontFamily: 'var(--font-dm-sans), sans-serif',
              animation: 'calModalSlideUp 0.25s ease',
              maxHeight: '80vh', overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ fontSize: '1.15rem', margin: 0 }}>
                {selectedDay} {MONTHS_FR[currentMonth - 1]} {currentYear} &mdash;{' '}
                <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>
                  {ordersByDay[selectedDay].length} commande{ordersByDay[selectedDay].length > 1 ? 's' : ''}
                </span>
              </h3>
              <button
                onClick={() => setSelectedDay(null)}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: '1.4rem', color: 'var(--text-secondary)', padding: '0 4px',
                }}
              >
                &times;
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {ordersByDay[selectedDay].map(order => {
                const statusType = getOrderStatusType(order.status)
                const borderColor = statusType === 'completed'
                  ? 'var(--accent-green)'
                  : statusType === 'cancelled'
                    ? 'var(--text-secondary)'
                    : 'var(--accent-gold)'
                return (
                  <div
                    key={order.id}
                    onClick={() => { setSelectedDay(null); handleOrderClick(order) }}
                    style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      padding: '10px 14px', borderRadius: 10,
                      borderLeft: `4px solid ${borderColor}`,
                      background: statusType === 'cancelled' ? 'rgba(138,122,109,0.06)' : 'rgba(139,111,71,0.04)',
                      cursor: 'pointer',
                      textDecoration: statusType === 'cancelled' ? 'line-through' : 'none',
                      color: statusType === 'cancelled' ? 'var(--text-secondary)' : 'var(--text-primary)',
                      transition: 'background 0.15s, transform 0.15s',
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.background = 'rgba(139,111,71,0.1)'
                      e.currentTarget.style.transform = 'translateX(4px)'
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.background = statusType === 'cancelled' ? 'rgba(138,122,109,0.06)' : 'rgba(139,111,71,0.04)'
                      e.currentTarget.style.transform = 'translateX(0)'
                    }}
                  >
                    <div>
                      <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{order.clientName}</span>
                      <span style={{ color: 'var(--text-secondary)', margin: '0 8px' }}>&mdash;</span>
                      <span style={{ fontSize: '0.85rem' }}>{order.description}</span>
                    </div>
                    <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--accent-gold)', whiteSpace: 'nowrap', marginLeft: 12 }}>
                      {order.total.toFixed(2)} &euro;
                    </span>
                  </div>
                )
              })}
            </div>
            <div style={{
              marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--border-light)',
              textAlign: 'right',
            }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Total : </span>
              <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--accent-green)' }}>
                {ordersByDay[selectedDay].reduce((s, o) => s + o.total, 0).toFixed(2)} &euro;
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <CalendarOrderModal
          order={selectedOrder}
          dayOrders={selectedDay !== null && ordersByDay[selectedDay] ? ordersByDay[selectedDay] : orders.filter(o => {
            const p = parseOrderDate(o.orderDate)
            const sp = parseOrderDate(selectedOrder.orderDate)
            return p && sp && p.day === sp.day && p.month === sp.month && p.year === sp.year
          })}
          onClose={() => setSelectedOrder(null)}
          onNavigate={setSelectedOrder}
        />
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

function CalendarOrderModal({ order, dayOrders, onClose, onNavigate }: {
  order: Order
  dayOrders: Order[]
  onClose: () => void
  onNavigate: (o: Order) => void
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft' && hasPrev) onNavigate(dayOrders[idx - 1])
      if (e.key === 'ArrowRight' && hasNext) onNavigate(dayOrders[idx + 1])
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  })

  const idx = dayOrders.findIndex(o => o.id === order.id)
  const hasPrev = idx > 0
  const hasNext = idx < dayOrders.length - 1

  const parsed = parseOrderDate(order.orderDate)
  const dateStr = parsed ? `${parsed.day} ${MONTHS_FR[parsed.month - 1]} ${parsed.year}` : order.orderDate

  const statusColor = (() => {
    const s = order.status.trim().toLowerCase()
    if (s.includes('terminé') || s.includes('termine') || s.includes('livré') || s.includes('livre') || s === 'ok') return 'var(--accent-green)'
    if (s === 'x' || s.includes('annulé') || s.includes('annule')) return 'var(--text-secondary)'
    return 'var(--accent-gold)'
  })()

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 1000, backdropFilter: 'blur(4px)',
        animation: 'calModalFadeIn 0.2s ease',
        padding: 16, overflowY: 'auto',
      }}
    >
      <style>{`
        @keyframes calModalFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes calModalSlideUp { from { opacity: 0; transform: translateY(20px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
      `}</style>
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--bg-card)', borderRadius: 18, padding: 28,
          maxWidth: 480, width: '90%', boxShadow: '0 24px 64px rgba(0,0,0,0.25)',
          fontFamily: 'var(--font-dm-sans), sans-serif',
          animation: 'calModalSlideUp 0.25s ease',
        }}
      >
        {/* Header with navigation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              onClick={() => hasPrev && onNavigate(dayOrders[idx - 1])}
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
                Commande #{order.id} {dayOrders.length > 1 && `\u2022 ${idx + 1}/${dayOrders.length}`}
              </div>
              <h3 style={{ margin: 0, fontSize: '1.2rem' }}>{order.clientName}</h3>
            </div>
            <button
              onClick={() => hasNext && onNavigate(dayOrders[idx + 1])}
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
                  <div style={{ fontSize: '0.88rem', fontWeight: 600, color: statusColor }}>{order.status}</div>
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
