'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { parseDescriptionShort, parseDescriptionDisplay } from '@/src/lib/descriptions'

const MONTHS_FR = ['', 'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
const PAYMENT_METHODS = ['Wero', 'PayPal', 'Lydia', 'Revolut', 'Espèce', 'X']
const MONTHS_FULL = ['', 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

// parseDescriptionDisplay imported from @/src/lib/descriptions

function shortDescription(desc: string): string {
  return parseDescriptionShort(desc)
}

type Order = {
  id: number; orderDate: string; clientName: string; description: string;
  price: number; deliveryFee: number; firstPayment: number; firstPaymentMethod: string;
  remaining: number; balancePaid: boolean; balancePaymentMethod: string;
  status: string; total: number; notes: string;
  parts?: string | null; shape?: string | null;
  cancellationReason?: string; cancellationDate?: string; depositKept?: boolean;
  refundAmount?: number; refundDate?: string; refundMethod?: string;
}

const PARTS_PRESETS = ['Bento', 'Bento XL', '6-8', '10-12', '15-18', '20']
type Expense = {
  id: number; expenseDate: string; store: string; item: string;
  paymentMethod: string; amount: number; reimbursed: boolean;
}

const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })

const MONTHS_SHORT = ['', 'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

function formatDateFR(dateStr: string): string {
  if (!dateStr) return '-'
  // Handle YYYY-MM-DD or DD/MM/YYYY
  let day: number, monthNum: number
  if (dateStr.includes('-')) {
    const parts = dateStr.split('-')
    monthNum = parseInt(parts[1])
    day = parseInt(parts[2])
  } else if (dateStr.includes('/')) {
    const parts = dateStr.split('/')
    day = parseInt(parts[0])
    monthNum = parseInt(parts[1])
  } else {
    return dateStr
  }
  return `${day} ${MONTHS_SHORT[monthNum] || ''}`
}

export default function MonthPage() {
  const params = useParams()
  const router = useRouter()
  const searchParams = useSearchParams()
  const year = Number(params.year)
  const month = Number(params.month)

  const [orders, setOrders] = useState<Order[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddOrder, setShowAddOrder] = useState(searchParams.get('add') === '1')
  const [showAddExpense, setShowAddExpense] = useState(false)
  const [editingOrder, setEditingOrder] = useState<Order | null>(null)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [expandedChecklist, setExpandedChecklist] = useState<number | null>(null)
  const [expandedMessages, setExpandedMessages] = useState<number | null>(null)
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null)
  const [paymentPopupOrder, setPaymentPopupOrder] = useState<Order | null>(null)
  const [detailOrder, setDetailOrder] = useState<Order | null>(null)
  const [messagePopupOrder, setMessagePopupOrder] = useState<Order | null>(null)
  const [sortKey, setSortKey] = useState<string>('date')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  const fetchData = useCallback(async () => {
    setLoading(true)
    const [oRes, eRes] = await Promise.all([
      fetch(`/api/orders?year=${year}&month=${month}`),
      fetch(`/api/expenses?year=${year}&month=${month}`),
    ])
    setOrders(await oRes.json())
    setExpenses(await eRes.json())
    setLoading(false)
  }, [year, month])

  useEffect(() => { fetchData() }, [fetchData])

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const parseDay = (dateStr: string): number => {
    if (dateStr.includes('-')) return parseInt(dateStr.split('-')[2], 10) || 0
    return parseInt(dateStr.split('/')[0], 10) || 0
  }

  const todayDay = new Date().getDate()
  const todayMonth = new Date().getMonth() + 1
  const todayYear = new Date().getFullYear()
  const isCurrentMonth = month === todayMonth && year === todayYear

  const filteredOrders = (searchTerm
    ? orders.filter(o => o.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        o.description.toLowerCase().includes(searchTerm.toLowerCase()))
    : orders
  ).slice().sort((a, b) => {
    let cmp = 0
    switch (sortKey) {
      case 'date': {
        const da = parseDay(a.orderDate)
        const db = parseDay(b.orderDate)
        cmp = da - db
        break
      }
      case 'client':
        cmp = a.clientName.localeCompare(b.clientName, 'fr')
        break
      case 'description':
        cmp = a.description.localeCompare(b.description, 'fr')
        break
      case 'acompte':
        cmp = a.firstPayment - b.firstPayment
        break
      case 'reste':
        cmp = a.remaining - b.remaining
        break
      case 'status':
        cmp = a.status.localeCompare(b.status, 'fr')
        break
      case 'total':
        cmp = a.total - b.total
        break
      default:
        cmp = 0
    }
    return sortDir === 'desc' ? -cmp : cmp
  })

  const totalCA = orders.reduce((s, o) => s + o.total, 0)
  const pendingPayments = orders.filter(o => !o.balancePaid).reduce((s, o) => s + o.remaining, 0)
  const totalExpenses = expenses.filter(e => !e.reimbursed).reduce((s, e) => s + e.amount, 0)
  const pendingCount = orders.filter(o => !o.balancePaid && o.remaining > 0).length

  // Helper: update a single order in local state without refetching
  const updateOrderLocal = (id: number, updates: Partial<Order>) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, ...updates } : o))
    // Also update detail order if it's open
    setDetailOrder(prev => prev && prev.id === id ? { ...prev, ...updates } : prev)
  }

  const handleBalanceToggle = (order: Order) => {
    if (order.balancePaid) {
      // Unchecking: toggle off
      const updates = {
        balancePaid: false,
        remaining: (order.price + order.deliveryFee) - order.firstPayment,
        status: 'A faire',
        balancePaymentMethod: 'X',
      }
      updateOrderLocal(order.id, updates)
      fetch(`/api/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      })
    } else {
      // Checking: show payment method popup
      setPaymentPopupOrder(order)
    }
  }

  const confirmBalancePaid = async (order: Order, method: string) => {
    const updates = {
      balancePaid: true,
      remaining: 0,
      status: 'OK',
      balancePaymentMethod: method,
    }
    updateOrderLocal(order.id, updates)
    setPaymentPopupOrder(null)
    fetch(`/api/orders/${order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    })
  }

  const handleStatusChange = async (order: Order, newStatus: string) => {
    updateOrderLocal(order.id, { status: newStatus })
    fetch(`/api/orders/${order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    })
  }

  const handleDeleteOrder = async (id: number) => {
    if (!confirm('Supprimer cette commande ?')) return
    setOrders(prev => prev.filter(o => o.id !== id))
    fetch(`/api/orders/${id}`, { method: 'DELETE' })
  }

  const handleDeleteExpense = async (id: number) => {
    if (!confirm('Supprimer cette dépense ?')) return
    setExpenses(prev => prev.filter(e => e.id !== id))
    fetch(`/api/expenses/${id}`, { method: 'DELETE' })
  }

  const prevMonth = month === 1 ? { y: year - 1, m: 12 } : { y: year, m: month - 1 }
  const nextMonth = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 }

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-secondary" onClick={() => router.push(`/month/${prevMonth.y}/${prevMonth.m}`)}>
            ←
          </button>
          <h1 style={{ margin: 0, fontSize: '1.6rem' }}>
            {MONTHS_FR[month]} {year}
            {pendingCount > 0 && (
              <span className="badge badge-gold" style={{ marginLeft: 12, fontSize: '0.7rem', verticalAlign: 'middle' }}>
                {pendingCount} en attente
              </span>
            )}
          </h1>
          <button className="btn btn-secondary" onClick={() => router.push(`/month/${nextMonth.y}/${nextMonth.m}`)}>
            →
          </button>
        </div>
        <input
          className="form-input"
          style={{ width: 220, minWidth: 0 }}
          placeholder="Rechercher un client..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Summary + Expenses Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginBottom: 20 }}>
        <div className="summary-block">
          {[
            { label: 'CA prévisionnel', value: `${fmt(totalCA)} €`, color: 'var(--text-primary)' },
            { label: 'En attente', value: `${fmt(pendingPayments)} €`, color: 'var(--accent-gold)' },
            { label: 'Dépenses', value: `${fmt(totalExpenses)} €`, color: 'var(--accent-red)' },
            { label: 'Bénéfice', value: `${fmt(totalCA - totalExpenses)} €`, color: 'var(--accent-green)' },
          ].map((row, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: i < 3 ? '1px solid var(--border-light)' : 'none' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{row.label}</span>
              <span style={{ fontWeight: 600, color: row.color }}>{row.value}</span>
            </div>
          ))}
        </div>

        <div className="card" style={{ padding: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px 8px' }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Dépenses ({expenses.length})</h3>
            <button className="btn btn-primary" style={{ padding: '5px 10px', fontSize: '0.78rem' }}
              onClick={() => { setEditingExpense(null); setShowAddExpense(true) }}>+ Ajouter</button>
          </div>
          <div style={{ maxHeight: 200, overflowY: 'auto' }}>
            <table className="data-table">
              <thead><tr><th>Date</th><th>Lieu</th><th>Quoi</th><th>Prix</th><th></th></tr></thead>
              <tbody>
                {expenses.map(e => (
                  <tr key={e.id} style={{ opacity: e.reimbursed ? 0.5 : 1 }}>
                    <td>{formatDateFR(e.expenseDate)}</td>
                    <td>{e.store}</td>
                    <td style={{ maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.item}</td>
                    <td style={{ fontWeight: 500 }}>{e.amount} €</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '0.8rem' }}
                          onClick={() => { setEditingExpense(e); setShowAddExpense(true) }}>✎</button>
                        <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-red)', fontSize: '0.8rem' }}
                          onClick={() => handleDeleteExpense(e.id)}>✕</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Orders Table - Full Width */}
      <div>
        <div className="card" style={{ overflowX: 'auto', padding: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px 12px' }}>
              <h3 style={{ margin: 0, fontSize: '1rem' }}>
                Commandes ({filteredOrders.length})
              </h3>
              <button className="btn btn-primary" onClick={() => { setEditingOrder(null); setShowAddOrder(true) }}>
                + Ajouter
              </button>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  {[
                    { key: 'date', label: 'Date' },
                    { key: 'client', label: 'Client' },
                    { key: 'description', label: 'Commande' },
                    { key: 'acompte', label: 'Acompte' },
                    { key: 'reste', label: 'Reste' },
                  ].map(col => (
                    <th
                      key={col.key}
                      onClick={() => handleSort(col.key)}
                      style={{ cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}
                    >
                      {col.label} {sortKey === col.key ? (sortDir === 'asc' ? '\u25B2' : '\u25BC') : ''}
                    </th>
                  ))}
                  <th>Soldé</th>
                  <th
                    onClick={() => handleSort('status')}
                    style={{ cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}
                  >
                    Statut {sortKey === 'status' ? (sortDir === 'asc' ? '\u25B2' : '\u25BC') : ''}
                  </th>
                  <th
                    onClick={() => handleSort('total')}
                    style={{ cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}
                  >
                    Total {sortKey === 'total' ? (sortDir === 'asc' ? '\u25B2' : '\u25BC') : ''}
                  </th>
                  <th style={{ width: 60 }}></th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={10} style={{ textAlign: 'center', padding: 40 }}>Chargement...</td></tr>
                ) : filteredOrders.length === 0 ? (
                  <tr><td colSpan={10} style={{ textAlign: 'center', padding: 40, color: 'var(--text-secondary)' }}>Aucune commande</td></tr>
                ) : filteredOrders.map((o, i) => (
                  <React.Fragment key={o.id}>
                  <tr
                    className={`${o.status === 'Annulé' ? 'cancelled status-cancelled' : o.status === 'OK' ? 'status-ok' : ''}`}
                    style={{
                      background: o.status === 'OK' ? 'rgba(107,158,125,0.08)' :
                        o.status === 'Annulé' ? 'rgba(0,0,0,0.02)' :
                        'transparent',
                      cursor: 'pointer',
                    }}
                    onClick={() => setDetailOrder(o)}
                    onDoubleClick={() => { setEditingOrder(o); setShowAddOrder(true) }}
                  >
                    <td style={{ color: 'var(--text-secondary)' }}>{i + 1}</td>
                    <td>{formatDateFR(o.orderDate)}</td>
                    <td style={{ fontWeight: 500 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {o.clientName}
                        {o.notes && o.notes.includes('@') && (
                          <a href={`https://instagram.com/${o.notes.match(/@[\w.]+/)?.[0]?.replace('@','')}`}
                            target="_blank" rel="noopener noreferrer"
                            onClick={e => e.stopPropagation()}
                            style={{ fontSize: '0.82rem', textDecoration: 'none', lineHeight: 1 }}
                            title={o.notes.match(/@[\w.]+/)?.[0]}
                          >📱</a>
                        )}
                      </span>
                    </td>
                    <td style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {shortDescription(o.description)}
                    </td>
                    <td style={{ fontSize: '0.82rem' }}>
                      {o.firstPayment ? `${o.firstPayment} €` : '-'}
                      {o.firstPaymentMethod !== 'X' && <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block' }}>{o.firstPaymentMethod}</span>}
                    </td>
                    <td style={{ color: o.remaining > 0 ? 'var(--accent-gold)' : 'var(--accent-green)', fontWeight: 600 }}>
                      {o.remaining ? `${o.remaining} €` : '-'}
                    </td>
                    <td onClick={e => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="checkbox-custom"
                        checked={o.balancePaid}
                        onChange={() => handleBalanceToggle(o)}
                      />
                    </td>
                    <td onClick={e => e.stopPropagation()}>
                      <select
                        value={o.status}
                        onChange={e => handleStatusChange(o, e.target.value)}
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          padding: '3px 6px',
                          borderRadius: 6,
                          border: 'none',
                          cursor: 'pointer',
                          fontFamily: "'DM Sans', sans-serif",
                          background: o.status === 'OK' ? 'rgba(107,158,125,0.15)' : o.status === 'A faire' ? 'rgba(196,149,106,0.12)' : 'rgba(0,0,0,0.05)',
                          color: o.status === 'OK' ? 'var(--accent-green)' : o.status === 'A faire' ? 'var(--accent-brown)' : 'var(--text-secondary)',
                        }}
                      >
                        <option value="A faire">A faire</option>
                        <option value="OK">OK</option>
                        <option value="Annulé">Annulé</option>
                      </select>
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--accent-gold)' }}>{o.total} €</td>
                    <td onClick={e => e.stopPropagation()}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          style={{
                            background: 'rgba(196,149,106,0.12)', border: 'none', cursor: 'pointer',
                            color: 'var(--accent-brown)', fontSize: '0.85rem', borderRadius: 6,
                            width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center',
                          }}
                          onClick={() => setMessagePopupOrder(o)}
                          title="Messages"
                        >
                          💬
                        </button>
                        <button
                          style={{
                            background: 'rgba(139,111,71,0.08)', border: 'none', cursor: 'pointer',
                            color: 'var(--text-secondary)', fontSize: '0.8rem', borderRadius: 6,
                            width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center',
                          }}
                          onClick={() => { setEditingOrder(o); setShowAddOrder(true) }}
                          title="Modifier"
                        >
                          ✎
                        </button>
                        <button
                          style={{
                            background: 'rgba(196,122,106,0.1)', border: 'none', cursor: 'pointer',
                            color: 'var(--accent-red)', fontSize: '0.8rem', borderRadius: 6,
                            width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center',
                          }}
                          onClick={() => handleDeleteOrder(o.id)}
                          title="Supprimer"
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                  </React.Fragment>
                ))}
                {!loading && filteredOrders.length > 0 && (
                  <tr style={{ background: 'rgba(139,111,71,0.05)' }}>
                    <td colSpan={8} style={{ fontWeight: 700, textAlign: 'right' }}>TOTAL</td>
                    <td style={{ fontWeight: 700, color: 'var(--accent-gold)' }}>{fmt(totalCA)} €</td>
                    <td></td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      {/* Modals */}
      {showAddOrder && (
        <OrderModal
          order={editingOrder}
          year={year} month={month}
          onClose={() => { setShowAddOrder(false); setEditingOrder(null) }}
          onSave={fetchData}
        />
      )}
      {showAddExpense && (
        <ExpenseModal
          expense={editingExpense}
          year={year} month={month}
          onClose={() => { setShowAddExpense(false); setEditingExpense(null) }}
          onSave={fetchData}
        />
      )}
      {cancellingOrder && (
        <CancellationModal
          order={cancellingOrder}
          onClose={() => setCancellingOrder(null)}
          onSave={fetchData}
        />
      )}

      {/* Payment method popup for soldé */}
      {paymentPopupOrder && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setPaymentPopupOrder(null)}>
          <div className="modal-content" style={{ maxWidth: 360, textAlign: 'center' }}>
            <h2 style={{ margin: '0 0 6px', fontSize: '1.15rem' }}>Moyen de paiement</h2>
            <p style={{ margin: '0 0 16px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              {paymentPopupOrder.clientName} — {fmt(paymentPopupOrder.remaining)} €
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              {PAYMENT_METHODS.filter(m => m !== 'X').map(m => (
                <button key={m}
                  className="btn btn-secondary"
                  style={{ minWidth: 90, fontSize: '0.88rem' }}
                  onClick={() => confirmBalancePaid(paymentPopupOrder, m)}
                >
                  {m}
                </button>
              ))}
            </div>
            <button className="btn btn-secondary" style={{ marginTop: 16, fontSize: '0.78rem' }}
              onClick={() => setPaymentPopupOrder(null)}>
              Annuler
            </button>
          </div>
        </div>
      )}

      {/* Message templates popup */}
      {messagePopupOrder && (
        <MessageTemplatePopup
          order={messagePopupOrder}
          onClose={() => setMessagePopupOrder(null)}
        />
      )}

      {/* Order detail modal */}
      {detailOrder && (
        <div
          onClick={() => setDetailOrder(null)}
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 1000, backdropFilter: 'blur(4px)',
          }}
          onKeyDown={e => { if (e.key === 'Escape') setDetailOrder(null) }}
        >
          <div onClick={e => e.stopPropagation()} style={{
            background: 'var(--bg-card)', borderRadius: 18, padding: 28,
            maxWidth: 480, width: '90%', boxShadow: '0 24px 64px rgba(0,0,0,0.25)',
            fontFamily: 'var(--font-dm-sans), sans-serif', maxHeight: '85vh', overflowY: 'auto',
          }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <div>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Commande #{detailOrder.id}
                </div>
                <h3 style={{ margin: 0, fontSize: '1.2rem' }}>{detailOrder.clientName}</h3>
                {detailOrder.notes && detailOrder.notes.includes('@') && (
                  <a href={`https://instagram.com/${detailOrder.notes.match(/@[\w.]+/)?.[0]?.replace('@','')}`}
                    target="_blank" rel="noopener noreferrer"
                    style={{ fontSize: '0.78rem', color: 'var(--accent-gold)', textDecoration: 'none' }}>
                    📱 {detailOrder.notes.match(/@[\w.]+/)?.[0]}
                  </a>
                )}
              </div>
              <button onClick={() => setDetailOrder(null)} style={{
                background: 'none', border: 'none', cursor: 'pointer',
                fontSize: '1.4rem', color: 'var(--text-secondary)', padding: '0 4px',
              }}>&times;</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Parsed description */}
              {(() => {
                const p = parseDescriptionDisplay(detailOrder.description)
                const labelStyle = { fontSize: '0.68rem', color: 'var(--text-secondary)', marginBottom: 4, textTransform: 'uppercase' as const, letterSpacing: '0.5px' }
                const cellStyle = { padding: '10px 14px', background: 'rgba(139,111,71,0.05)', borderRadius: 10 }
                const accentCellStyle = { ...cellStyle, background: 'rgba(196,149,106,0.08)' }
                const tagStyle = { padding: '3px 10px', borderRadius: 20, fontSize: '0.8rem', fontWeight: 500 as const, background: 'rgba(139,111,71,0.1)' }

                return (
                  <>
                    {/* === GÂTEAU PRINCIPAL === */}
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
                              {p.flavors.map((f, fi) => (
                                <span key={fi} style={tagStyle}>{f}</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* === CUPCAKES (séparés) === */}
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
                            {p.cupcakes.flavors.map((f, fi) => (
                              <span key={fi} style={tagStyle}>{f}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* === EXTRAS === */}
                    {p.extras.length > 0 && (
                      <div style={cellStyle}>
                        <div style={labelStyle}>Extras</div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {p.extras.map((e, ei) => (
                            <span key={ei} style={{ ...tagStyle, background: 'rgba(196,149,106,0.12)', color: 'var(--accent-brown)' }}>{e}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* === THÈME === */}
                    {p.theme && (
                      <div style={{ ...cellStyle, background: 'rgba(107,158,125,0.08)' }}>
                        <div style={labelStyle}>Thème</div>
                        <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--accent-green)' }}>{p.theme}</div>
                      </div>
                    )}
                  </>
                )
              })()}

              {/* Date + Status */}
              <div style={{ display: 'flex', gap: 10 }}>
                <div style={{ flex: 1, padding: '10px 14px', background: 'rgba(139,111,71,0.05)', borderRadius: 10 }}>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Date</div>
                  <div style={{ fontSize: '0.88rem' }}>{formatDateFR(detailOrder.orderDate)}</div>
                </div>
                <div style={{ flex: 1, padding: '10px 14px', background: 'rgba(139,111,71,0.05)', borderRadius: 10 }}>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Statut</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>{detailOrder.status}</div>
                </div>
              </div>

              {/* Payment — 3 columns same style */}
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 1, padding: '10px 14px', background: 'rgba(139,111,71,0.05)', borderRadius: 10 }}>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Prix</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600 }}>{detailOrder.price.toFixed(0)} &euro;</div>
                </div>
                <div style={{ flex: 1, padding: '10px 14px', background: 'rgba(139,111,71,0.05)', borderRadius: 10 }}>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Acompte{detailOrder.firstPaymentMethod !== 'X' ? ` (${detailOrder.firstPaymentMethod})` : ''}
                  </div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600, color: detailOrder.firstPayment > 0 ? 'var(--accent-green)' : 'inherit' }}>
                    {detailOrder.firstPayment.toFixed(0)} &euro;
                  </div>
                </div>
                <div style={{ flex: 1, padding: '10px 14px', background: 'rgba(139,111,71,0.05)', borderRadius: 10 }}>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Reste</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600, color: detailOrder.balancePaid ? 'var(--accent-green)' : detailOrder.remaining > 0 ? 'var(--accent-red)' : 'inherit' }}>
                    {detailOrder.remaining.toFixed(0)} &euro;
                    {detailOrder.balancePaid && <span style={{ fontSize: '0.65rem', display: 'block', color: 'var(--accent-green)', marginTop: 2 }}>Payé{detailOrder.balancePaymentMethod !== 'X' ? ` (${detailOrder.balancePaymentMethod})` : ''}</span>}
                  </div>
                </div>
              </div>
              {detailOrder.deliveryFee > 0 && (
                <div style={{ padding: '8px 14px', background: 'rgba(139,111,71,0.03)', borderRadius: 8, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Dont livraison : <strong>{detailOrder.deliveryFee.toFixed(0)} &euro;</strong>
                </div>
              )}

              {/* Total */}
              <div style={{ padding: '12px 14px', borderRadius: 10, background: 'rgba(139,111,71,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--accent-gold)', fontFamily: "'Playfair Display', serif" }}>
                  {detailOrder.total.toFixed(0)} &euro;
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function MessageTemplatePopup({ order, onClose }: { order: Order; onClose: () => void }) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)

  const messages = [
    {
      label: 'Confirmation commande',
      text: `Coucou \u{1F60A}\nTa commande est bien valid\u{00E9}e, merci beaucoup \u{1F64C}\n\nPour la suite, il faudra juste me confirmer l'heure de retrait au maximum 2 jours avant, pour que je puisse m'organiser au mieux.\n\n\u{1F449} Les retraits se font uniquement entre 14h et 19h\n\n\u{1F4CD} Adresse :\n111 All\u{00E9}e de Boutaut, Bordeaux (\u{00E0} c\u{00F4}t\u{00E9} de l'arr\u{00EA}t de tram Cracovie)\n\n\u{00C0} bient\u{00F4}t :)`,
    },
    {
      label: 'Heure de retrait',
      text: `Coucou \u{1F60A}\n\nDu coup, \u{00E0} quelle heure tu souhaiterais venir r\u{00E9}cup\u{00E9}rer ton g\u{00E2}teau ?\n\n\u{1F449} Petit point important : merci d'\u{00EA}tre bien \u{00E0} l'heure \u{1F64F}\nComme plusieurs personnes viennent r\u{00E9}cup\u{00E9}rer leurs commandes dans l'apr\u{00E8}s-midi, j'essaie de garder une organisation la plus fluide possible.\n\n\u{26A0}\u{FE0F} En cas de retard, je ne pourrai malheureusement pas garantir la remise du g\u{00E2}teau (et il pourrait \u{00EA}tre perdu).\n\nMerci pour ta compr\u{00E9}hension \u{1FAF6}`,
    },
  ]

  const handleCopy = (text: string, idx: number) => {
    navigator.clipboard.writeText(text)
    setCopiedIdx(idx)
    setTimeout(() => setCopiedIdx(null), 2000)
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-content" style={{ maxWidth: 520 }}>
        <h2 style={{ margin: '0 0 4px', fontSize: '1.15rem' }}>
          Messages pour {order.clientName}
        </h2>
        <p style={{ margin: '0 0 16px', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
          Clique pour copier le message, puis colle-le dans ta conversation.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {messages.map((msg, idx) => (
            <div key={idx} style={{
              border: '1px solid var(--border-color)', borderRadius: 12, overflow: 'hidden',
              transition: 'all 0.2s',
            }}>
              <div style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '10px 14px', background: 'var(--bg-primary)',
                borderBottom: '1px solid var(--border-light)',
              }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--accent-brown)' }}>
                  {msg.label}
                </span>
                <button
                  className="btn btn-primary"
                  style={{ padding: '4px 14px', fontSize: '0.75rem' }}
                  onClick={() => handleCopy(msg.text, idx)}
                >
                  {copiedIdx === idx ? '\u2713 Copi\u00E9 !' : '\u{1F4CB} Copier'}
                </button>
              </div>
              <div style={{
                padding: '10px 14px', fontSize: '0.8rem', lineHeight: 1.5,
                whiteSpace: 'pre-wrap', color: 'var(--text-primary)',
                maxHeight: 180, overflowY: 'auto',
                background: 'var(--bg-card)',
              }}>
                {msg.text}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <button className="btn btn-secondary" onClick={onClose}>Fermer</button>
        </div>
      </div>
    </div>
  )
}

function ChecklistPanel({ orderId }: { orderId: number }) {
  const [items, setItems] = useState<Array<{ id: number; step: string; completed: boolean; completedAt: string | null }>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/orders/${orderId}/checklist`)
      .then(r => r.json())
      .then(data => { setItems(data); setLoading(false) })
      .catch(() => setLoading(false))
  }, [orderId])

  const toggleItem = async (item: { id: number; completed: boolean }) => {
    const newCompleted = !item.completed
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, completed: newCompleted, completedAt: newCompleted ? new Date().toISOString() : null } : i))
    await fetch(`/api/orders/${orderId}/checklist`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ checklistItemId: item.id, completed: newCompleted }),
    })
  }

  const completedCount = items.filter(i => i.completed).length
  const progress = items.length > 0 ? (completedCount / items.length) * 100 : 0

  if (loading) return <div style={{ padding: '12px 20px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Chargement...</div>

  return (
    <div style={{ padding: '12px 20px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
        <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent-brown)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Suivi commande
        </span>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
          {completedCount}/{items.length}
        </span>
        <div style={{ flex: 1, height: 4, background: 'var(--border-light)', borderRadius: 2 }}>
          <div style={{ height: '100%', width: `${progress}%`, background: progress === 100 ? 'var(--accent-green)' : 'var(--accent-brown)', borderRadius: 2, transition: 'width 0.3s' }} />
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {items.map(item => (
          <button
            key={item.id}
            onClick={() => toggleItem(item)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '5px 12px', borderRadius: 8,
              border: '1px solid',
              borderColor: item.completed ? 'var(--accent-green)' : 'var(--border-color)',
              background: item.completed ? 'rgba(107,158,125,0.1)' : 'var(--bg-card)',
              color: item.completed ? 'var(--accent-green)' : 'var(--text-primary)',
              fontSize: '0.78rem', cursor: 'pointer',
              textDecoration: item.completed ? 'line-through' : 'none',
              opacity: item.completed ? 0.7 : 1,
              transition: 'all 0.2s',
            }}
          >
            <span style={{ fontSize: '0.9rem' }}>{item.completed ? '✓' : '○'}</span>
            {item.step}
          </button>
        ))}
      </div>
    </div>
  )
}

type MessageTemplate = {
  id: number; name: string; trigger: string; template: string; position: number
}
type OrderMessageItem = {
  id: number; orderId: number; templateId: number; content: string;
  status: string; createdAt: string; templateName: string
}

function MessagePanel({ orderId }: { orderId: number }) {
  const [templates, setTemplates] = useState<MessageTemplate[]>([])
  const [messages, setMessages] = useState<OrderMessageItem[]>([])
  const [loading, setLoading] = useState(true)
  const [generatedContent, setGeneratedContent] = useState('')
  const [activeTemplateId, setActiveTemplateId] = useState<number | null>(null)
  const [activeMessageId, setActiveMessageId] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    Promise.all([
      fetch('/api/templates').then(r => r.json()),
      fetch(`/api/orders/${orderId}/messages`).then(r => r.json()),
    ]).then(([t, m]) => {
      setTemplates(t)
      setMessages(m)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [orderId])

  const generateMessage = async (templateId: number) => {
    const res = await fetch(`/api/orders/${orderId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ templateId }),
    })
    const msg = await res.json()
    setGeneratedContent(msg.content)
    setActiveTemplateId(templateId)
    setActiveMessageId(msg.id)
    setCopied(false)
    // Refresh messages list
    const updated = await fetch(`/api/orders/${orderId}/messages`).then(r => r.json())
    setMessages(updated)
  }

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(generatedContent)
      setCopied(true)
      // Mark as sent
      if (activeMessageId) {
        await fetch(`/api/orders/${orderId}/messages`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messageId: activeMessageId, status: 'sent' }),
        })
        const updated = await fetch(`/api/orders/${orderId}/messages`).then(r => r.json())
        setMessages(updated)
      }
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement('textarea')
      textarea.value = generatedContent
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const sentMessages = messages.filter(m => m.status === 'sent')

  if (loading) return <div style={{ padding: '12px 20px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Chargement...</div>

  return (
    <div style={{ padding: '12px 20px 16px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
        <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent-brown)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Messages
        </span>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
          {sentMessages.length} envoyé{sentMessages.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Template buttons */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: generatedContent ? 12 : 0 }}>
        {templates.map(t => (
          <button
            key={t.id}
            onClick={() => generateMessage(t.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '5px 12px', borderRadius: 8,
              border: '1px solid',
              borderColor: activeTemplateId === t.id ? 'var(--accent-brown)' : 'var(--border-color)',
              background: activeTemplateId === t.id ? 'rgba(139,111,71,0.1)' : 'var(--bg-card)',
              color: activeTemplateId === t.id ? 'var(--accent-brown)' : 'var(--text-primary)',
              fontSize: '0.78rem', cursor: 'pointer',
              fontWeight: activeTemplateId === t.id ? 600 : 400,
              transition: 'all 0.2s',
            }}
          >
            {t.name}
          </button>
        ))}
      </div>

      {/* Generated message area */}
      {generatedContent && (
        <div style={{ marginTop: 8 }}>
          <textarea
            value={generatedContent}
            onChange={e => setGeneratedContent(e.target.value)}
            style={{
              width: '100%', minHeight: 80, padding: '10px 12px',
              borderRadius: 8, border: '1px solid var(--border-color)',
              background: 'var(--bg-card)', color: 'var(--text-primary)',
              fontSize: '0.82rem', fontFamily: "'DM Sans', sans-serif",
              resize: 'vertical', lineHeight: 1.5,
            }}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button
              onClick={copyToClipboard}
              style={{
                padding: '6px 16px', borderRadius: 8, fontSize: '0.78rem',
                fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
                border: 'none',
                background: copied ? 'var(--accent-green)' : 'var(--accent-brown)',
                color: '#fff',
              }}
            >
              {copied ? 'Copié !' : 'Copier'}
            </button>
          </div>
        </div>
      )}

      {/* Previously sent messages */}
      {sentMessages.length > 0 && (
        <div style={{ marginTop: 12, borderTop: '1px solid var(--border-light)', paddingTop: 10 }}>
          <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Historique
          </span>
          <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {sentMessages.map(m => (
              <div key={m.id} style={{
                padding: '8px 12px', borderRadius: 8,
                background: 'rgba(107,158,125,0.06)',
                border: '1px solid rgba(107,158,125,0.15)',
                fontSize: '0.76rem', color: 'var(--text-secondary)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontWeight: 600, color: 'var(--accent-green)' }}>{m.templateName}</span>
                  <span style={{ fontSize: '0.68rem' }}>
                    {new Date(m.createdAt).toLocaleDateString('fr-FR')}
                  </span>
                </div>
                <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.4 }}>{m.content}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const GOUTS = [
  // Crèmes intérieur
  'Vanille', 'Chocolat blanc', 'Chocolat lait', 'Chocolat noir', 'Nutella',
  // Gourmandises / garnitures
  'Kinder Bueno', 'Caramel', 'Spéculoos', 'Coulis spéculoos',
  'Framboises', 'Fruits rouges', 'Fraises',
  // Créations signatures
  'Snickers', 'Forêt noire', 'Kinder',
  // Autres classiques
  'Citron', 'Pistache', 'Mangue-Passion',
  'Praliné', 'Café', 'Coco', 'Noisette', 'Red Velvet', 'Tiramisu', 'Oreo',
]

const CAKE_TYPES = ['Bento Cake', 'Layer Cake', 'Bento Box', 'Pièce-montée', 'Cupcakes', 'Autres']

function parseDescription(desc: string): {
  cakeTypes: string[]; parts: string; genoise: string[]; gouts: string[]; decoAvancee: boolean; extra: string
} {
  let cakeTypes: string[] = []
  let parts = '', extra = desc
  let genoise: string[] = []
  let gouts: string[] = []
  let decoAvancee = false

  // Find cake types (multi)
  for (const ct of CAKE_TYPES) {
    if (desc.toLowerCase().includes(ct.toLowerCase())) {
      cakeTypes.push(ct)
      extra = extra.replace(new RegExp(ct.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '').trim()
    }
  }

  // Find parts
  const partsMatch = extra.match(/\(?\s*(\d+)\s*parts?\s*\)?/i)
  if (partsMatch) {
    parts = partsMatch[1]
    extra = extra.replace(partsMatch[0], '').trim()
  }

  // Find genoise
  if (/génoise vanille/i.test(extra) || /genoise vanille/i.test(extra)) {
    genoise.push('Vanille')
    extra = extra.replace(/génoise vanille/gi, '').replace(/genoise vanille/gi, '').trim()
  }
  if (/génoise chocolat/i.test(extra) || /genoise chocolat/i.test(extra)) {
    genoise.push('Chocolat')
    extra = extra.replace(/génoise chocolat/gi, '').replace(/genoise chocolat/gi, '').trim()
  }

  // Find déco avancée
  if (/déco avancée/i.test(extra) || /deco avancee/i.test(extra)) {
    decoAvancee = true
    extra = extra.replace(/déco avancée/gi, '').replace(/deco avancee/gi, '').trim()
  }

  // Find goûts (multi) — sorted longest first to avoid partial matches
  for (const g of GOUTS.sort((a, b) => b.length - a.length)) {
    if (extra.toLowerCase().includes(g.toLowerCase())) {
      gouts.push(g)
      extra = extra.replace(new RegExp(g.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').trim()
    }
  }

  // Clean extra — remove leftover separators
  extra = extra.replace(/^[\s,\-–—•|/+]+|[\s,\-–—•|/+]+$/g, '').trim()

  return { cakeTypes, parts, genoise, gouts, decoAvancee, extra }
}

function buildDescription(
  cakeTypes: string[], parts: string, genoise: string[], gouts: string[], decoAvancee: boolean, extra: string,
  cupcakeFlavors?: string[], shape?: string
): string {
  // Separate cupcake types (already formatted as "Cupcakes x6") from others
  const cupcakeTypes = cakeTypes.filter(ct => ct.toLowerCase().startsWith('cupcakes'))
  const otherTypes = cakeTypes.filter(ct => !ct.toLowerCase().startsWith('cupcakes'))

  // Format parts: pure number → "10pt", label preset → as is
  const partsLabel = (() => {
    const p = (parts || '').trim()
    if (!p) return ''
    return /^\d+$/.test(p) ? `${p}pt` : p
  })()

  // Build other types with parts and optional shape suffix
  const shapeSuffix = shape ? ` ${shape === 'coeur' ? '❤️' : '⭕'}` : ''
  const otherParts = otherTypes.map(ct => {
    const base = partsLabel ? `${ct} ${partsLabel}` : ct
    return base + shapeSuffix
  })

  // Build cupcake part with flavors in parentheses
  const cupcakeStr = cupcakeTypes.map(ct => {
    if (cupcakeFlavors && cupcakeFlavors.length > 0) {
      return `${ct} (${cupcakeFlavors.join(' / ')})`
    }
    return ct
  })

  // Combine: "Layer Cake 10pt + Cupcakes x6 (3 Kinder Bueno / 3 Pistache)"
  const allParts = [...otherParts, ...cupcakeStr]
  let desc = allParts.join(' + ')

  if (genoise.length && genoise.some(g => g)) desc += ` génoise ${genoise.filter(g => g).join('/')}`
  if (gouts.length) {
    const goutsStr = gouts.join(' / ')
    desc += genoise.length ? ` | ${goutsStr}` : ` ${goutsStr}`
  }
  if (decoAvancee) desc += ' Déco+'
  if (extra) desc += desc ? ` — ${extra}` : extra
  return desc.trim()
}

function OrderModal({ order, year, month, onClose, onSave }: {
  order: Order | null; year: number; month: number; onClose: () => void; onSave: () => void
}) {
  const isEdit = !!order
  const today = `${year}-${String(month).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`

  // Load flavors from API
  const [availableGouts, setAvailableGouts] = useState<string[]>(GOUTS)
  useEffect(() => {
    fetch('/api/flavors').then(r => r.json()).then((flavors: { name: string }[]) => {
      if (flavors.length > 0) setAvailableGouts(flavors.map(f => f.name))
    }).catch(() => {})
  }, [])

  const parsed = isEdit && order ? parseDescription(order.description) : {
    cakeTypes: [] as string[], parts: '', genoise: [] as string[], gouts: [] as string[], decoAvancee: false, extra: ''
  }

  const [form, setForm] = useState({
    orderDate: order?.orderDate || today,
    clientName: order?.clientName || '',
    instagram: (() => {
      if (!order?.notes) return ''
      const match = order.notes.match(/@[\w.]+/)
      return match ? match[0] : ''
    })(),
    cakeTypes: parsed.cakeTypes,
    parts: order?.parts ?? parsed.parts,
    shape: order?.shape ?? '',
    genoise: parsed.genoise,
    gouts: parsed.gouts,
    decoAvancee: parsed.decoAvancee,
    extraDesc: parsed.extra,
    price: order?.price || 0,
    deliveryFee: order?.deliveryFee || 0,
    hasDelivery: (order?.deliveryFee || 0) > 0,
    firstPayment: order?.firstPayment || 0,
    firstPaymentMethod: order?.firstPaymentMethod || 'Wero',
    balancePaid: order?.balancePaid || false,
    balancePaymentMethod: order?.balancePaymentMethod || 'X',
    status: order?.status || 'A faire',
  })
  const [allPaid, setAllPaid] = useState(() => {
    if (!isEdit || !order) return false
    const t = (order.price || 0) + (order.deliveryFee || 0)
    return t > 0 && order.firstPayment >= t && order.balancePaid
  })
  const [saving, setSaving] = useState(false)
  const [customCakeType, setCustomCakeType] = useState('')

  // Cupcake lines: each line has a quantity and a flavor
  const [cupcakeLines, setCupcakeLines] = useState<{ qty: number; flavor: string }[]>(() => {
    // Parse existing cupcake description if editing
    if (isEdit && order?.description?.includes('Cupcakes')) {
      const cupcakeMatch = order.description.match(/Cupcakes\s*x?(\d+)/i)
      if (cupcakeMatch) {
        // Try to parse lines like "6 Vanille / 6 Chocolat"
        return [{ qty: parseInt(cupcakeMatch[1]) || 6, flavor: '' }]
      }
    }
    return [{ qty: 6, flavor: '' }]
  })

  const isCupcakeSelected = form.cakeTypes.some(ct => ct === 'Cupcakes')
  const totalCupcakes = cupcakeLines.reduce((s, l) => s + l.qty, 0)

  const total = form.price + (form.hasDelivery ? form.deliveryFee : 0)
  const remaining = form.balancePaid ? 0 : total - form.firstPayment

  // When "Tout payé" is on, keep firstPayment synced with the total and balance flagged
  useEffect(() => {
    if (!allPaid) return
    setForm(f => (f.firstPayment === total && f.balancePaid ? f : { ...f, firstPayment: total, balancePaid: true }))
  }, [allPaid, total])

  // Replace "Autres" with the custom text, and Cupcakes with detailed qty
  const descCakeTypes = form.cakeTypes.map(ct => {
    if (ct === 'Autres' && customCakeType) return customCakeType
    if (ct === 'Cupcakes') return `Cupcakes x${totalCupcakes}`
    return ct
  })

  // Cupcake flavors separate from main cake flavors
  const cupcakeFlavorParts = isCupcakeSelected
    ? cupcakeLines.filter(l => l.flavor).map(l => `${l.qty} ${l.flavor}`)
    : []

  const description = buildDescription(
    descCakeTypes, form.parts, form.genoise, form.gouts,
    form.decoAvancee, form.extraDesc, cupcakeFlavorParts, form.shape
  )

  const handleSubmit = async () => {
    if (!form.clientName) return alert('Nom du client requis')
    setSaving(true)
    const body = {
      orderDate: form.orderDate,
      clientName: form.clientName,
      description,
      price: form.price,
      deliveryFee: form.hasDelivery ? form.deliveryFee : 0,
      firstPayment: form.firstPayment,
      firstPaymentMethod: form.firstPaymentMethod,
      balancePaid: form.balancePaid,
      balancePaymentMethod: form.balancePaymentMethod,
      status: form.status,
      remaining, total,
      parts: form.parts || null,
      shape: form.shape || null,
      notes: form.instagram ? `IG: ${form.instagram}` : '',
      month: (() => { const d = form.orderDate; if (d.includes('-')) return parseInt(d.split('-')[1], 10); return parseInt(d.split('/')[1], 10) })(),
      year: (() => { const d = form.orderDate; if (d.includes('-')) return parseInt(d.split('-')[0], 10); return parseInt(d.split('/')[2], 10) })(),
    }

    if (isEdit) {
      await fetch(`/api/orders/${order!.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    } else {
      await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    }
    setSaving(false)
    onSave()
    onClose()
  }

  const set = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }))

  const toggleCakeType = (ct: string) => {
    setForm(f => ({
      ...f,
      cakeTypes: f.cakeTypes.includes(ct)
        ? f.cakeTypes.filter(t => t !== ct)
        : [...f.cakeTypes, ct],
    }))
  }

  const toggleGenoise = (g: string) => {
    setForm(f => ({
      ...f,
      genoise: f.genoise.includes(g)
        ? f.genoise.filter(x => x !== g)
        : [...f.genoise, g],
    }))
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-content" style={{ maxWidth: 560 }}>
        <h2 style={{ margin: '0 0 20px', fontSize: '1.3rem' }}>
          {isEdit ? 'Modifier la commande' : 'Nouvelle commande'}
        </h2>

        {/* Date + Client */}
        <div className="modal-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label className="form-label">Date</label>
            <input className="form-input" type="date" value={form.orderDate} onChange={e => set('orderDate', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Client</label>
            <input className="form-input" value={form.clientName} onChange={e => set('clientName', e.target.value)} placeholder="Nom du client" />
          </div>
          <div>
            <label className="form-label">Instagram</label>
            <div style={{ position: 'relative' }}>
              <input className="form-input" value={form.instagram}
                onChange={e => {
                  let v = e.target.value.trim()
                  // Auto-extract handle from URL or add @
                  if (v.includes('instagram.com/')) {
                    const match = v.match(/instagram\.com\/([^/?]+)/)
                    v = match ? `@${match[1]}` : v
                  } else if (v && !v.startsWith('@')) {
                    v = `@${v}`
                  }
                  set('instagram', v)
                }}
                placeholder="@pseudo"
                style={{ paddingRight: form.instagram ? 32 : undefined }}
              />
              {form.instagram && (
                <a href={`https://instagram.com/${form.instagram.replace('@', '')}`}
                  target="_blank" rel="noopener noreferrer"
                  style={{
                    position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
                    fontSize: '1rem', textDecoration: 'none', lineHeight: 1,
                  }}
                  title="Ouvrir le profil Instagram"
                >📱</a>
              )}
            </div>
          </div>
        </div>

        {/* Type de gâteau (multi-select) */}
        <div style={{ marginTop: 14 }}>
          <label className="form-label">Type de gâteau</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {CAKE_TYPES.map(ct => (
              <button key={ct} type="button"
                style={{
                  padding: '6px 14px', borderRadius: 8, fontSize: '0.82rem', fontWeight: 500,
                  cursor: 'pointer', transition: 'all 0.2s', fontFamily: "'DM Sans', sans-serif",
                  border: form.cakeTypes.includes(ct) ? '1.5px solid var(--accent-brown)' : '1.5px solid var(--border-color)',
                  background: form.cakeTypes.includes(ct) ? 'var(--accent-brown)' : 'var(--bg-primary)',
                  color: form.cakeTypes.includes(ct) ? '#fff' : 'var(--text-primary)',
                }}
                onClick={() => toggleCakeType(ct)}
              >{ct}</button>
            ))}
          </div>
          {form.cakeTypes.includes('Autres') && (
            <input className="form-input" style={{ marginTop: 8, fontSize: '0.85rem' }}
              placeholder="Preciser le type..."
              value={customCakeType}
              onChange={e => setCustomCakeType(e.target.value)} />
          )}
        </div>

        {/* Cupcakes detail */}
        {isCupcakeSelected && (
          <div style={{
            marginTop: 12, padding: 14, borderRadius: 12,
            background: 'rgba(196,149,106,0.06)', border: '1px solid var(--border-light)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <label className="form-label" style={{ margin: 0 }}>🧁 Cupcakes — Total : {totalCupcakes}</label>
              <button type="button" className="btn btn-secondary" style={{ padding: '3px 10px', fontSize: '0.72rem' }}
                onClick={() => setCupcakeLines([...cupcakeLines, { qty: 6, flavor: '' }])}
              >+ Ajouter un goût</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {cupcakeLines.map((line, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <div style={{ width: 70 }}>
                    <input className="form-input" type="number" value={line.qty || ''} style={{ textAlign: 'center' }}
                      onChange={e => {
                        const updated = [...cupcakeLines]
                        updated[i].qty = parseInt(e.target.value) || 0
                        setCupcakeLines(updated)
                      }}
                    />
                  </div>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>×</span>
                  <select className="form-select" style={{ flex: 1 }} value={line.flavor}
                    onChange={e => {
                      const updated = [...cupcakeLines]
                      updated[i].flavor = e.target.value
                      setCupcakeLines(updated)
                    }}>
                    <option value="">— Goût —</option>
                    {availableGouts.map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                  {cupcakeLines.length > 1 && (
                    <button type="button" style={{ background: 'none', border: 'none', color: 'var(--accent-red)', cursor: 'pointer', fontSize: '1rem' }}
                      onClick={() => setCupcakeLines(cupcakeLines.filter((_, j) => j !== i))}>✕</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Détails si un type est sélectionné */}
        {form.cakeTypes.length > 0 && (
          <div style={{
            marginTop: 12, padding: 14, borderRadius: 12,
            background: 'rgba(139,111,71,0.04)', border: '1px solid var(--border-light)',
          }}>
            {/* Nombre de parts */}
            <div>
              <label className="form-label">Nombre de parts</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
                {PARTS_PRESETS.map(p => {
                  const selected = form.parts === p
                  return (
                    <button key={p} type="button"
                      style={{
                        padding: '5px 12px', borderRadius: 8, fontSize: '0.78rem', fontWeight: 500,
                        cursor: 'pointer', transition: 'all 0.2s', fontFamily: "'DM Sans', sans-serif",
                        border: selected ? '1.5px solid var(--accent-brown)' : '1.5px solid var(--border-color)',
                        background: selected ? 'var(--accent-brown)' : 'var(--bg-primary)',
                        color: selected ? '#fff' : 'var(--text-primary)',
                      }}
                      onClick={() => set('parts', selected ? '' : p)}
                    >{p}</button>
                  )
                })}
              </div>
              <input className="form-input" type="text"
                placeholder="Ou nombre spécifique (ex: 12, 25, 30...)"
                value={PARTS_PRESETS.includes(form.parts) ? '' : form.parts}
                onChange={e => set('parts', e.target.value)} />
            </div>

            {/* Forme */}
            <div style={{ marginTop: 10 }}>
              <label className="form-label">Forme</label>
              <div style={{ display: 'flex', gap: 8 }}>
                {[
                  { val: 'rond', icon: '⭕', label: 'Rond' },
                  { val: 'coeur', icon: '❤️', label: 'Cœur' },
                ].map(s => {
                  const selected = form.shape === s.val
                  return (
                    <button key={s.val} type="button"
                      style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        padding: '7px 14px', borderRadius: 10, fontSize: '0.85rem', fontWeight: 500,
                        cursor: 'pointer', transition: 'all 0.2s', fontFamily: "'DM Sans', sans-serif",
                        border: selected ? '1.5px solid var(--accent-brown)' : '1.5px solid var(--border-color)',
                        background: selected ? 'var(--accent-brown)' : 'var(--bg-primary)',
                        color: selected ? '#fff' : 'var(--text-primary)',
                      }}
                      onClick={() => set('shape', selected ? '' : s.val)}
                    >
                      <span style={{ fontSize: '1.05rem', lineHeight: 1 }}>{s.icon}</span>
                      <span>{s.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Génoise */}
            <div style={{ marginTop: 10 }}>
              <label className="form-label">Génoise</label>
              <div style={{ display: 'flex', gap: 12 }}>
                {['Vanille', 'Chocolat'].map(g => (
                  <label key={g} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '0.88rem' }}>
                    <input type="checkbox" className="checkbox-custom"
                      checked={form.genoise.includes(g)}
                      onChange={() => toggleGenoise(g)} />
                    {g}
                  </label>
                ))}
              </div>
            </div>

            {/* Goûts (multi-select) */}
            <div style={{ marginTop: 10 }}>
              <label className="form-label">Goût(s) {form.gouts.length > 0 && <span style={{ color: 'var(--accent-gold)', fontWeight: 400 }}>({form.gouts.length})</span>}</label>
              {/* En attente de goût toggle */}
              <div style={{ marginBottom: 8 }}>
                <button type="button"
                  style={{
                    padding: '5px 12px', borderRadius: 8, fontSize: '0.78rem', fontWeight: 600,
                    cursor: 'pointer', transition: 'all 0.2s', fontFamily: "'DM Sans', sans-serif",
                    border: form.gouts.includes('En attente') ? '1.5px solid var(--accent-red)' : '1.5px solid var(--border-color)',
                    background: form.gouts.includes('En attente') ? 'var(--accent-red)' : 'white',
                    color: form.gouts.includes('En attente') ? '#fff' : 'var(--text-secondary)',
                  }}
                  onClick={() => setForm(f => ({
                    ...f,
                    gouts: f.gouts.includes('En attente')
                      ? f.gouts.filter(x => x !== 'En attente')
                      : ['En attente']
                  }))}
                >⏳ En attente de goût</button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6, opacity: form.gouts.includes('En attente') ? 0.3 : 1, pointerEvents: form.gouts.includes('En attente') ? 'none' : 'auto' }}>
                {availableGouts.slice(0, 10).map(g => {
                  const selected = form.gouts.includes(g)
                  return (
                    <button key={g} type="button"
                      style={{
                        padding: '4px 10px', borderRadius: 8, fontSize: '0.75rem', fontWeight: 500,
                        cursor: 'pointer', transition: 'all 0.2s', fontFamily: "'DM Sans', sans-serif",
                        border: selected ? '1.5px solid var(--accent-gold)' : '1.5px solid var(--border-color)',
                        background: selected ? 'var(--accent-gold)' : 'white',
                        color: selected ? '#fff' : 'var(--text-primary)',
                      }}
                      onClick={() => setForm(f => ({
                        ...f,
                        gouts: f.gouts.includes(g) ? f.gouts.filter(x => x !== g) : [...f.gouts, g]
                      }))}
                    >{g}</button>
                  )
                })}
              </div>
              <select className="form-select" style={{ fontSize: '0.82rem', opacity: form.gouts.includes('En attente') ? 0.3 : 1 }}
                value=""
                disabled={form.gouts.includes('En attente')}
                onChange={e => {
                  const v = e.target.value
                  if (v && !form.gouts.includes(v)) {
                    setForm(f => ({ ...f, gouts: [...f.gouts, v] }))
                  }
                }}>
                <option value="">— Ajouter un goût —</option>
                {availableGouts.filter(g => !form.gouts.includes(g)).map(g => <option key={g} value={g}>{g}</option>)}
              </select>
              {form.gouts.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                  {form.gouts.map(g => (
                    <span key={g} style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      padding: '3px 8px', borderRadius: 6, fontSize: '0.72rem',
                      background: 'var(--accent-gold)', color: '#fff', fontWeight: 500,
                    }}>
                      {g}
                      <button type="button" onClick={() => setForm(f => ({ ...f, gouts: f.gouts.filter(x => x !== g) }))}
                        style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: 0, fontSize: '0.85rem', lineHeight: 1 }}>×</button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Déco avancée */}
            <div style={{ marginTop: 10 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.88rem' }}>
                <input type="checkbox" className="checkbox-custom"
                  checked={form.decoAvancee}
                  onChange={e => set('decoAvancee', e.target.checked)} />
                <span style={{ fontWeight: 500 }}>Déco avancée</span>
              </label>
            </div>
          </div>
        )}

        {/* Notes */}
        <div style={{ marginTop: 12 }}>
          <label className="form-label">Notes / détails</label>
          <input className="form-input" value={form.extraDesc} onChange={e => set('extraDesc', e.target.value)}
            placeholder="Ex: inscription, thème, détails..." />
        </div>

        {/* Aperçu */}
        {description && (
          <div style={{
            marginTop: 10, padding: '8px 12px', borderRadius: 8,
            background: 'rgba(196,149,106,0.08)', fontSize: '0.82rem', color: 'var(--accent-brown)',
          }}>
            <strong>Aperçu :</strong> {description}
          </div>
        )}

        {/* Prix + Acompte */}
        <div className="modal-form-grid" style={{ display: 'grid', gridTemplateColumns: allPaid ? '1fr' : '1fr 1fr', gap: 12, marginTop: 14 }}>
          <div>
            <label className="form-label">Prix (€)</label>
            <input className="form-input" type="number" value={form.price || ''} onChange={e => set('price', parseFloat(e.target.value) || 0)} />
          </div>
          {!allPaid && (
            <div>
              <label className="form-label">Acompte (€)</label>
              <input className="form-input" type="number" value={form.firstPayment || ''}
                onChange={e => set('firstPayment', parseFloat(e.target.value) || 0)} />
            </div>
          )}
        </div>

        {/* Tout payé shortcut */}
        <div style={{ marginTop: 10 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.88rem' }}>
            <input type="checkbox" className="checkbox-custom"
              checked={allPaid}
              onChange={e => {
                const v = e.target.checked
                setAllPaid(v)
                if (!v) setForm(f => ({ ...f, firstPayment: 0, balancePaid: false }))
              }} />
            <span style={{ fontWeight: 500 }}>✅ Tout payé</span>
          </label>
        </div>

        {/* Moyen de paiement (acompte ou paiement complet) */}
        {(form.firstPayment > 0 || allPaid) && (
          <div style={{ marginTop: 10 }}>
            <label className="form-label">{allPaid ? 'Payé via' : 'Moyen de paiement acompte'}</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {PAYMENT_METHODS.filter(m => m !== 'X').map(m => (
                <button key={m} type="button"
                  style={{
                    padding: '5px 12px', borderRadius: 8, fontSize: '0.78rem', fontWeight: 500,
                    cursor: 'pointer', transition: 'all 0.2s', fontFamily: "'DM Sans', sans-serif",
                    border: form.firstPaymentMethod === m ? '1.5px solid var(--accent-brown)' : '1.5px solid var(--border-color)',
                    background: form.firstPaymentMethod === m ? 'var(--accent-brown)' : 'var(--bg-primary)',
                    color: form.firstPaymentMethod === m ? '#fff' : 'var(--text-primary)',
                  }}
                  onClick={() => {
                    set('firstPaymentMethod', m)
                    if (allPaid) set('balancePaymentMethod', m)
                  }}
                >{m}</button>
              ))}
            </div>
          </div>
        )}

        {/* Livraison */}
        <div style={{ marginTop: 12 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.88rem' }}>
            <input type="checkbox" className="checkbox-custom"
              checked={form.hasDelivery}
              onChange={e => set('hasDelivery', e.target.checked)} />
            <span style={{ fontWeight: 500 }}>Livraison</span>
          </label>
          {form.hasDelivery && (
            <div style={{ marginTop: 8 }}>
              <label className="form-label">Frais de livraison (€)</label>
              <input className="form-input" type="number" value={form.deliveryFee || ''}
                onChange={e => set('deliveryFee', parseFloat(e.target.value) || 0)} />
            </div>
          )}
        </div>

        {/* Récap */}
        <div style={{
          marginTop: 14, padding: 12, borderRadius: 8,
          background: 'rgba(139,111,71,0.05)', border: '1px solid var(--border-color)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span>Total :</span>
            <span style={{ fontWeight: 700, color: 'var(--accent-gold)' }}>{fmt(total)} €</span>
          </div>
          {form.firstPayment > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span>Acompte ({form.firstPaymentMethod}) :</span>
              <span style={{ fontWeight: 600, color: 'var(--accent-green)' }}>-{fmt(form.firstPayment)} €</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Reste à payer :</span>
            <span style={{ fontWeight: 700, color: remaining > 0 ? 'var(--accent-gold)' : 'var(--accent-green)' }}>
              {fmt(remaining)} €
            </span>
          </div>
        </div>

        {/* Statut + Solde */}
        <div className="modal-form-grid" style={{ display: 'grid', gridTemplateColumns: allPaid ? '1fr' : '1fr 1fr', gap: 12, marginTop: 12 }}>
          <div>
            <label className="form-label">Statut</label>
            <select className="form-select" value={form.status} onChange={e => set('status', e.target.value)}>
              <option value="A faire">A faire</option>
              <option value="OK">OK</option>
              <option value="Annulé">Annulé</option>
              <option value="X">X (Annulé)</option>
            </select>
          </div>
          {!allPaid && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 20 }}>
              <input type="checkbox" className="checkbox-custom" checked={form.balancePaid}
                onChange={e => set('balancePaid', e.target.checked)} />
              <label className="form-label" style={{ margin: 0 }}>Solde payé</label>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
          <button className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Sauvegarde...' : isEdit ? 'Modifier' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  )
}

function ExpenseModal({ expense, year, month, onClose, onSave }: {
  expense: Expense | null; year: number; month: number; onClose: () => void; onSave: () => void
}) {
  const isEdit = !!expense
  const today = `${year}-${String(month).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`

  const [form, setForm] = useState({
    expenseDate: expense?.expenseDate || today,
    store: expense?.store || '',
    item: expense?.item || '',
    paymentMethod: expense?.paymentMethod || '',
    amount: expense?.amount || 0,
    reimbursed: expense?.reimbursed || false,
  })
  const [saving, setSaving] = useState(false)

  const stores = ['Auchan', 'Amazon', 'Temu', 'Shein', 'Cultura', 'Labo&gato', 'Alice délice', 'Aliexpress', 'Intermarché', 'Leclerc', 'Action', 'Castorama', 'IKEA', 'Autre']

  const handleSubmit = async () => {
    setSaving(true)
    const body = { ...form, month, year }
    if (isEdit) {
      await fetch(`/api/expenses/${expense!.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    } else {
      await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    }
    setSaving(false)
    onSave()
    onClose()
  }

  const set = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }))

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-content" style={{ maxWidth: 440 }}>
        <h2 style={{ margin: '0 0 20px', fontSize: '1.3rem' }}>
          {isEdit ? 'Modifier la dépense' : 'Nouvelle dépense'}
        </h2>

        <div>
          <label className="form-label">Date</label>
          <input className="form-input" type="date" value={form.expenseDate} onChange={e => set('expenseDate', e.target.value)} />
        </div>

        <div style={{ marginTop: 12 }}>
          <label className="form-label">Lieu d&apos;achat</label>
          <select className="form-select" value={stores.includes(form.store) ? form.store : 'Autre'}
            onChange={e => set('store', e.target.value === 'Autre' ? '' : e.target.value)}>
            {stores.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          {!stores.includes(form.store) && (
            <input className="form-input" style={{ marginTop: 8 }} value={form.store}
              onChange={e => set('store', e.target.value)} placeholder="Nom du magasin" />
          )}
        </div>

        <div style={{ marginTop: 12 }}>
          <label className="form-label">Quoi ?</label>
          <input className="form-input" value={form.item} onChange={e => set('item', e.target.value)}
            placeholder="Ex: Courses, Colorant, Boîtes..." />
        </div>

        <div className="modal-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
          <div>
            <label className="form-label">Moyen de paiement</label>
            <input className="form-input" value={form.paymentMethod} onChange={e => set('paymentMethod', e.target.value)}
              placeholder="Ex: Carte BNP, Paypal..." />
          </div>
          <div>
            <label className="form-label">Montant (€)</label>
            <input className="form-input" type="number" step="0.01" value={form.amount || ''}
              onChange={e => set('amount', parseFloat(e.target.value) || 0)} />
          </div>
        </div>

        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <input type="checkbox" className="checkbox-custom" checked={form.reimbursed}
            onChange={e => set('reimbursed', e.target.checked)} />
          <label className="form-label" style={{ margin: 0 }}>Remboursé</label>
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
          <button className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Sauvegarde...' : isEdit ? 'Modifier' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  )
}

function CancellationModal({ order, onClose, onSave }: {
  order: Order; onClose: () => void; onSave: () => void
}) {
  const today = new Date().toISOString().split('T')[0]

  const [form, setForm] = useState({
    cancellationReason: order.cancellationReason || '',
    cancellationDate: order.cancellationDate || today,
    depositKept: order.depositKept ?? true,
    refundAmount: order.refundAmount || 0,
    refundDate: order.refundDate || '',
    refundMethod: order.refundMethod || '',
  })
  const [saving, setSaving] = useState(false)

  const set = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }))

  const depositAmount = order.firstPayment || 0
  const totalPaid = order.firstPayment + (order.balancePaid ? order.remaining : 0)

  const handleSubmit = async () => {
    if (!form.cancellationReason) return alert('Veuillez indiquer la raison de l\'annulation')
    setSaving(true)
    await fetch(`/api/orders/${order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'Annulé',
        cancellationReason: form.cancellationReason,
        cancellationDate: form.cancellationDate,
        depositKept: form.depositKept,
        refundAmount: form.refundAmount,
        refundDate: form.refundDate || null,
        refundMethod: form.refundMethod || null,
      }),
    })
    setSaving(false)
    onSave()
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-content" style={{ maxWidth: 480 }}>
        <h2 style={{ margin: '0 0 4px', fontSize: '1.3rem', color: 'var(--accent-red)' }}>
          Annuler la commande
        </h2>
        <p style={{ margin: '0 0 20px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          {order.clientName} &mdash; {order.description} ({order.total} €)
        </p>

        <div>
          <label className="form-label">Raison d&apos;annulation *</label>
          <textarea
            className="form-input"
            rows={3}
            value={form.cancellationReason}
            onChange={e => set('cancellationReason', e.target.value)}
            placeholder="Raison de l'annulation..."
            style={{ resize: 'vertical' }}
          />
        </div>

        <div style={{ marginTop: 12 }}>
          <label className="form-label">Date d&apos;annulation</label>
          <input className="form-input" type="date" value={form.cancellationDate}
            onChange={e => set('cancellationDate', e.target.value)} />
        </div>

        <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <input type="checkbox" className="checkbox-custom" checked={form.depositKept}
            onChange={e => set('depositKept', e.target.checked)} />
          <label className="form-label" style={{ margin: 0 }}>Garder l&apos;acompte ({depositAmount} €)</label>
        </div>

        <div className="modal-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
          <div>
            <label className="form-label">Montant remboursé (€)</label>
            <input className="form-input" type="number" step="0.01" value={form.refundAmount || ''}
              onChange={e => set('refundAmount', parseFloat(e.target.value) || 0)} />
          </div>
          <div>
            <label className="form-label">Date remboursement</label>
            <input className="form-input" type="date" value={form.refundDate}
              onChange={e => set('refundDate', e.target.value)} />
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <label className="form-label">Moyen de remboursement</label>
          <select className="form-select" value={form.refundMethod}
            onChange={e => set('refundMethod', e.target.value)}>
            <option value="">-- Aucun --</option>
            {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>

        {/* Impact summary */}
        <div style={{
          marginTop: 16, padding: 12, borderRadius: 8,
          background: 'rgba(196,100,100,0.06)', border: '1px solid rgba(196,100,100,0.15)',
        }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent-red)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Résumé de l&apos;annulation
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '0.85rem' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Total commande</span>
            <span style={{ fontWeight: 600 }}>{fmt(order.total)} €</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '0.85rem' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Total encaissé</span>
            <span style={{ fontWeight: 600 }}>{fmt(totalPaid)} €</span>
          </div>
          {form.depositKept && depositAmount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '0.85rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Acompte conservé</span>
              <span style={{ fontWeight: 600, color: 'var(--accent-green)' }}>+{fmt(depositAmount)} €</span>
            </div>
          )}
          {form.refundAmount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '0.85rem', borderTop: '1px solid var(--border-light)' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Montant remboursé</span>
              <span style={{ fontWeight: 600, color: 'var(--accent-red)' }}>-{fmt(form.refundAmount)} €</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0 2px', fontSize: '0.85rem', borderTop: '1px solid var(--border-light)', marginTop: 4 }}>
            <span style={{ fontWeight: 600 }}>Impact net</span>
            <span style={{ fontWeight: 700, color: (form.depositKept ? depositAmount : 0) - form.refundAmount >= 0 ? 'var(--accent-green)' : 'var(--accent-red)' }}>
              {fmt((form.depositKept ? depositAmount : 0) - form.refundAmount)} €
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
          <button className="btn btn-secondary" onClick={onClose}>Fermer</button>
          <button className="btn btn-danger" onClick={handleSubmit} disabled={saving}
            style={{ background: 'var(--accent-red)', color: '#fff', border: 'none' }}>
            {saving ? 'Annulation...' : 'Confirmer l\'annulation'}
          </button>
        </div>
      </div>
    </div>
  )
}
