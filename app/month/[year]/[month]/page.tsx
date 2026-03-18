'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'

const MONTHS_FR = ['', 'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
const PAYMENT_METHODS = ['PayPal', 'Paylib', 'Lydia', 'Revolut', 'Espèce', 'Wero', 'BNP', 'CB BNP', 'Apple Pay', 'X']

type Order = {
  id: number; orderDate: string; clientName: string; description: string;
  price: number; deliveryFee: number; firstPayment: number; firstPaymentMethod: string;
  remaining: number; balancePaid: boolean; balancePaymentMethod: string;
  status: string; total: number;
  cancellationReason?: string; cancellationDate?: string; depositKept?: boolean;
  refundAmount?: number; refundDate?: string; refundMethod?: string;
}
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
  const year = Number(params.year)
  const month = Number(params.month)

  const [orders, setOrders] = useState<Order[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddOrder, setShowAddOrder] = useState(false)
  const [showAddExpense, setShowAddExpense] = useState(false)
  const [editingOrder, setEditingOrder] = useState<Order | null>(null)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [expandedChecklist, setExpandedChecklist] = useState<number | null>(null)
  const [expandedMessages, setExpandedMessages] = useState<number | null>(null)
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null)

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

  const filteredOrders = searchTerm
    ? orders.filter(o => o.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        o.description.toLowerCase().includes(searchTerm.toLowerCase()))
    : orders

  const totalCA = orders.reduce((s, o) => s + o.total, 0)
  const pendingPayments = orders.filter(o => !o.balancePaid).reduce((s, o) => s + o.remaining, 0)
  const totalExpenses = expenses.filter(e => !e.reimbursed).reduce((s, e) => s + e.amount, 0)
  const pendingCount = orders.filter(o => !o.balancePaid && o.remaining > 0).length

  const handleBalanceToggle = async (order: Order) => {
    const newPaid = !order.balancePaid
    await fetch(`/api/orders/${order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        balancePaid: newPaid,
        remaining: newPaid ? 0 : (order.price + order.deliveryFee) - order.firstPayment,
      }),
    })
    fetchData()
  }

  const handleDeleteOrder = async (id: number) => {
    if (!confirm('Supprimer cette commande ?')) return
    await fetch(`/api/orders/${id}`, { method: 'DELETE' })
    fetchData()
  }

  const handleDeleteExpense = async (id: number) => {
    if (!confirm('Supprimer cette dépense ?')) return
    await fetch(`/api/expenses/${id}`, { method: 'DELETE' })
    fetchData()
  }

  const prevMonth = month === 1 ? { y: year - 1, m: 12 } : { y: year, m: month - 1 }
  const nextMonth = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 }

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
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
          style={{ width: 220 }}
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
                  <th>Date</th>
                  <th>Client</th>
                  <th>Commande</th>
                  <th>Acompte</th>
                  <th>Reste</th>
                  <th>Soldé</th>
                  <th>Statut</th>
                  <th>Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={10} style={{ textAlign: 'center', padding: 40 }}>Chargement...</td></tr>
                ) : filteredOrders.length === 0 ? (
                  <tr><td colSpan={10} style={{ textAlign: 'center', padding: 40, color: 'var(--text-secondary)' }}>Aucune commande</td></tr>
                ) : filteredOrders.map((o, i) => (
                  <React.Fragment key={o.id}>
                  <tr className={`${o.status === 'X' || o.status === 'Annulé' ? 'cancelled status-cancelled' : o.status === 'OK' ? 'status-ok' : o.status === 'A faire' ? 'status-afaire' : ''}`} style={{
                    background: o.status === 'OK' ? 'rgba(107,158,125,0.08)' :
                      o.status === 'A faire' ? 'rgba(139,100,180,0.06)' :
                      o.status === 'X' || o.status === 'Annulé' ? 'rgba(0,0,0,0.02)' :
                      !o.balancePaid && o.remaining > 0 ? 'rgba(196,149,106,0.08)' : 'transparent',
                  }}>
                    <td style={{ color: 'var(--text-secondary)' }}>{i + 1}</td>
                    <td>{formatDateFR(o.orderDate)}</td>
                    <td
                      style={{ fontWeight: 500, cursor: 'pointer' }}
                      onDoubleClick={() => { setEditingOrder(o); setShowAddOrder(true) }}
                    >
                      {o.clientName}
                    </td>
                    <td style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.description}</td>
                    <td style={{ fontSize: '0.82rem' }}>
                      {o.firstPayment ? `${o.firstPayment} €` : '-'}
                      {o.firstPaymentMethod !== 'X' && <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block' }}>{o.firstPaymentMethod}</span>}
                    </td>
                    <td style={{ color: o.remaining > 0 ? 'var(--accent-gold)' : 'var(--accent-green)', fontWeight: 600 }}>
                      {o.remaining ? `${o.remaining} €` : '-'}
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        className="checkbox-custom"
                        checked={o.balancePaid}
                        onChange={() => handleBalanceToggle(o)}
                      />
                    </td>
                    <td>
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        padding: '2px 8px',
                        borderRadius: 6,
                        background: o.status === 'OK' ? 'rgba(107,158,125,0.15)' : o.status === 'A faire' ? 'rgba(139,100,180,0.12)' : 'transparent',
                        color: o.status === 'OK' ? 'var(--accent-green)' : o.status === 'A faire' ? '#8b64b4' : 'var(--text-secondary)',
                      }}>
                        {o.status}
                      </span>
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--accent-gold)' }}>{o.total} €</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: expandedChecklist === o.id ? 'var(--accent-brown)' : 'var(--text-secondary)', fontSize: '0.8rem' }}
                          onClick={() => setExpandedChecklist(expandedChecklist === o.id ? null : o.id)}
                          title="Checklist"
                        >
                          ☑
                        </button>
                        <button
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: expandedMessages === o.id ? 'var(--accent-brown)' : 'var(--text-secondary)', fontSize: '0.8rem' }}
                          onClick={() => setExpandedMessages(expandedMessages === o.id ? null : o.id)}
                          title="Messages"
                        >
                          ✉
                        </button>
                        <button
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '0.8rem' }}
                          onClick={() => { setEditingOrder(o); setShowAddOrder(true) }}
                          title="Modifier"
                        >
                          ✎
                        </button>
                        {o.status !== 'Annulé' && o.status !== 'X' && (
                          <button
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-red)', fontSize: '0.8rem', opacity: 0.7 }}
                            onClick={() => setCancellingOrder(o)}
                            title="Annuler"
                          >
                            ⊘
                          </button>
                        )}
                        <button
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-red)', fontSize: '0.8rem' }}
                          onClick={() => handleDeleteOrder(o.id)}
                          title="Supprimer"
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                  {expandedChecklist === o.id && (
                    <tr>
                      <td colSpan={10} style={{ padding: 0, background: 'var(--bg-primary)' }}>
                        <ChecklistPanel orderId={o.id} />
                      </td>
                    </tr>
                  )}
                  {expandedMessages === o.id && (
                    <tr>
                      <td colSpan={10} style={{ padding: 0, background: 'var(--bg-primary)' }}>
                        <MessagePanel orderId={o.id} />
                      </td>
                    </tr>
                  )}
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
  'Vanille', 'Chocolat', 'Framboise', 'Framboise-Chocolat', 'Forêt noire',
  'Spéculoos-Caramel', 'Citron', 'Pistache', 'Fruits rouges', 'Mangue-Passion',
  'Praliné', 'Café', 'Coco', 'Fraise', 'Noisette', 'Red Velvet', 'Tiramisu',
  'Oreo', 'Kinder', 'Nutella',
]

const TOPPERS = [
  'Topper Happy Birthday', 'Topper Joyeux Anniversaire', 'Topper Chiffre',
  'Topper prénom', 'Topper personnalisé', 'Figurines', 'Fleurs comestibles',
  'Macarons', 'Meringues', 'Fruits frais', 'Topper Jungle',
  'Topper Princesse', 'Topper Dinosaure', 'Topper Licorne', 'Topper Super-héros',
  'Topper Voiture', 'Topper Football', 'Topper Bébé', 'Topper Mariage',
  'Drip cake (coulant)', 'Sans topper',
]

function parseDescription(desc: string): { cakeType: string; parts: string; gout: string; topper: string; extra: string } {
  const cakeTypes = ['Bento cake', 'Layer cake', 'Bento box P', 'Bento box', 'Cupcakes x6', 'Cupcakes x12', 'Cupcakes x20', 'Cupcakes x30', 'Cupcakes x100', 'Number cake', 'Short cake', 'Entremets', 'Pièce montée', 'Wedding cake', 'Bûche de Noël', 'Box de Noël']
  let cakeType = '', parts = '', gout = '', topper = '', extra = desc

  // Find cake type
  for (const ct of cakeTypes.sort((a, b) => b.length - a.length)) {
    if (desc.toLowerCase().includes(ct.toLowerCase())) {
      cakeType = ct
      extra = desc.replace(new RegExp(ct.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').trim()
      break
    }
  }

  // Find parts
  const partsMatch = extra.match(/\(?\s*(\d+)\s*parts?\s*\)?/i)
  if (partsMatch) {
    parts = partsMatch[1]
    extra = extra.replace(partsMatch[0], '').trim()
  }

  // Find goût
  for (const g of GOUTS.sort((a, b) => b.length - a.length)) {
    if (extra.toLowerCase().includes(g.toLowerCase())) {
      gout = g
      extra = extra.replace(new RegExp(g.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').trim()
      break
    }
  }

  // Find topper
  for (const t of TOPPERS.sort((a, b) => b.length - a.length)) {
    if (extra.toLowerCase().includes(t.toLowerCase())) {
      topper = t
      extra = extra.replace(new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').trim()
      break
    }
  }

  // Clean extra from leftover separators
  extra = extra.replace(/^[\s,\-–—•|/]+|[\s,\-–—•|/]+$/g, '').trim()

  return { cakeType, parts, gout, topper, extra }
}

function buildDescription(cakeType: string, parts: string, gout: string, topper: string, extra: string): string {
  let desc = cakeType || ''
  if (parts) desc += ` (${parts} parts)`
  if (gout) desc += desc ? ` ${gout}` : gout
  if (topper && topper !== 'Sans topper') desc += desc ? ` + ${topper}` : topper
  if (extra) desc += desc ? ` — ${extra}` : extra
  return desc.trim()
}

function OrderModal({ order, year, month, onClose, onSave }: {
  order: Order | null; year: number; month: number; onClose: () => void; onSave: () => void
}) {
  const isEdit = !!order
  const today = `${year}-${String(month).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`

  // Parse existing description into structured fields
  const parsed = isEdit && order ? parseDescription(order.description) : { cakeType: '', parts: '', gout: '', topper: '', extra: '' }

  const [form, setForm] = useState({
    orderDate: order?.orderDate || today,
    clientName: order?.clientName || '',
    cakeType: parsed.cakeType,
    parts: parsed.parts,
    gout: parsed.gout,
    topper: parsed.topper,
    extraDesc: parsed.extra,
    price: order?.price || 0,
    deliveryFee: order?.deliveryFee || 0,
    firstPayment: order?.firstPayment || 0,
    firstPaymentMethod: order?.firstPaymentMethod || 'X',
    balancePaid: order?.balancePaid || false,
    balancePaymentMethod: order?.balancePaymentMethod || 'X',
    status: order?.status || 'A faire',
  })
  const [saving, setSaving] = useState(false)
  const [customGout, setCustomGout] = useState('')
  const [customTopper, setCustomTopper] = useState('')

  const total = form.price + form.deliveryFee
  const remaining = form.balancePaid ? 0 : total - form.firstPayment

  const description = buildDescription(form.cakeType, form.parts, form.gout, form.topper, form.extraDesc)

  const handleSubmit = async () => {
    if (!form.clientName) return alert('Nom du client requis')
    setSaving(true)
    const body = {
      orderDate: form.orderDate,
      clientName: form.clientName,
      description,
      price: form.price,
      deliveryFee: form.deliveryFee,
      firstPayment: form.firstPayment,
      firstPaymentMethod: form.firstPaymentMethod,
      balancePaid: form.balancePaid,
      balancePaymentMethod: form.balancePaymentMethod,
      status: form.status,
      remaining, total, month, year,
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

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-content" style={{ maxWidth: 560 }}>
        <h2 style={{ margin: '0 0 20px', fontSize: '1.3rem' }}>
          {isEdit ? 'Modifier la commande' : 'Nouvelle commande'}
        </h2>

        <div>
          <label className="form-label">Date</label>
          <input className="form-input" type="date" value={form.orderDate} onChange={e => set('orderDate', e.target.value)} />
        </div>

        <div style={{ marginTop: 12 }}>
          <label className="form-label">Client</label>
          <input className="form-input" value={form.clientName} onChange={e => set('clientName', e.target.value)} placeholder="Nom du client" />
        </div>

        <div style={{ marginTop: 12 }}>
          <label className="form-label">Type de gâteau</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            {['Bento cake', 'Layer cake', 'Cupcakes x6', 'Cupcakes x12', 'Number cake', 'Short cake', 'Entremets', 'Pièce montée', 'Wedding cake'].map(cake => (
              <button key={cake} type="button"
                style={{
                  padding: '5px 12px', borderRadius: 8, fontSize: '0.78rem', fontWeight: 500,
                  cursor: 'pointer', transition: 'all 0.2s', fontFamily: "'DM Sans', sans-serif",
                  border: form.cakeType === cake ? '1.5px solid var(--accent-brown)' : '1.5px solid var(--border-color)',
                  background: form.cakeType === cake ? 'var(--accent-brown)' : 'var(--bg-primary)',
                  color: form.cakeType === cake ? '#fff' : 'var(--text-primary)',
                }}
                onClick={() => set('cakeType', form.cakeType === cake ? '' : cake)}
              >{cake}</button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
          <div>
            <label className="form-label">Nombre de parts</label>
            <input className="form-input" type="number" placeholder="Ex: 6, 8, 12, 30..."
              value={form.parts}
              onChange={e => set('parts', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Statut</label>
            <select className="form-select" value={form.status} onChange={e => set('status', e.target.value)}>
              <option value="A faire">A faire</option>
              <option value="OK">OK</option>
              <option value="Annulé">Annulé</option>
              <option value="X">X (Annulé)</option>
            </select>
          </div>
        </div>

        {/* Goût */}
        <div style={{ marginTop: 12 }}>
          <label className="form-label">Goût</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
            {GOUTS.slice(0, 12).map(g => (
              <button key={g} type="button"
                style={{
                  padding: '4px 10px', borderRadius: 8, fontSize: '0.75rem', fontWeight: 500,
                  cursor: 'pointer', transition: 'all 0.2s', fontFamily: "'DM Sans', sans-serif",
                  border: form.gout === g ? '1.5px solid var(--accent-gold)' : '1.5px solid var(--border-color)',
                  background: form.gout === g ? 'var(--accent-gold)' : 'var(--bg-primary)',
                  color: form.gout === g ? '#fff' : 'var(--text-primary)',
                }}
                onClick={() => set('gout', form.gout === g ? '' : g)}
              >{g}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <select className="form-select" style={{ flex: 1, fontSize: '0.82rem' }}
              value={GOUTS.includes(form.gout) ? form.gout : (form.gout ? '__custom__' : '')}
              onChange={e => {
                if (e.target.value === '__custom__') { set('gout', customGout) }
                else { set('gout', e.target.value) }
              }}>
              <option value="">— Autre goût —</option>
              {GOUTS.map(g => <option key={g} value={g}>{g}</option>)}
              <option value="__custom__">Personnalisé...</option>
            </select>
            {!GOUTS.includes(form.gout) && form.gout && (
              <input className="form-input" style={{ flex: 1, fontSize: '0.82rem' }}
                value={form.gout} onChange={e => set('gout', e.target.value)}
                placeholder="Goût personnalisé" />
            )}
            {customGout !== undefined && !GOUTS.includes(form.gout) && !form.gout && (
              <input className="form-input" style={{ flex: 1, fontSize: '0.82rem' }}
                value={customGout} onChange={e => { setCustomGout(e.target.value); set('gout', e.target.value) }}
                placeholder="Goût personnalisé" />
            )}
          </div>
        </div>

        {/* Topper */}
        <div style={{ marginTop: 12 }}>
          <label className="form-label">Topper / Décoration</label>
          <div style={{ display: 'flex', gap: 6 }}>
            <select className="form-select" style={{ flex: 1, fontSize: '0.82rem' }}
              value={TOPPERS.includes(form.topper) ? form.topper : (form.topper ? '__custom__' : '')}
              onChange={e => {
                if (e.target.value === '__custom__') { set('topper', customTopper || '') }
                else { set('topper', e.target.value) }
              }}>
              <option value="">— Choisir —</option>
              {TOPPERS.map(t => <option key={t} value={t}>{t}</option>)}
              <option value="__custom__">Personnalisé...</option>
            </select>
            {((!TOPPERS.includes(form.topper) && form.topper) || customTopper) && (
              <input className="form-input" style={{ flex: 1, fontSize: '0.82rem' }}
                value={!TOPPERS.includes(form.topper) ? form.topper : customTopper}
                onChange={e => { setCustomTopper(e.target.value); set('topper', e.target.value) }}
                placeholder="Topper personnalisé" />
            )}
          </div>
        </div>

        {/* Extra description */}
        <div style={{ marginTop: 12 }}>
          <label className="form-label">Notes / détails supplémentaires</label>
          <input className="form-input" value={form.extraDesc} onChange={e => set('extraDesc', e.target.value)}
            placeholder="Ex: inscription, détails déco, thème..." />
        </div>

        {/* Preview */}
        {description && (
          <div style={{
            marginTop: 10, padding: '8px 12px', borderRadius: 8,
            background: 'rgba(196,149,106,0.08)', fontSize: '0.82rem', color: 'var(--accent-brown)',
          }}>
            <strong>Aperçu :</strong> {description}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
          <div>
            <label className="form-label">Prix (€)</label>
            <input className="form-input" type="number" value={form.price || ''} onChange={e => set('price', parseFloat(e.target.value) || 0)} />
          </div>
          <div>
            <label className="form-label">Frais de livraison (€)</label>
            <input className="form-input" type="number" value={form.deliveryFee || ''} onChange={e => set('deliveryFee', parseFloat(e.target.value) || 0)} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
          <div>
            <label className="form-label">1er paiement (€)</label>
            <input className="form-input" type="number" value={form.firstPayment || ''} onChange={e => set('firstPayment', parseFloat(e.target.value) || 0)} />
          </div>
          <div>
            <label className="form-label">Moyen 1er paiement</label>
            <select className="form-select" value={form.firstPaymentMethod} onChange={e => set('firstPaymentMethod', e.target.value)}>
              {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>

        <div style={{
          marginTop: 16, padding: 12, borderRadius: 8,
          background: 'rgba(139,111,71,0.05)', border: '1px solid var(--border-color)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <span>Total :</span>
            <span style={{ fontWeight: 700, color: 'var(--accent-gold)' }}>{fmt(total)} €</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Reste à payer :</span>
            <span style={{ fontWeight: 700, color: remaining > 0 ? 'var(--accent-gold)' : 'var(--accent-green)' }}>
              {fmt(remaining)} €
            </span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" className="checkbox-custom" checked={form.balancePaid}
              onChange={e => set('balancePaid', e.target.checked)} />
            <label className="form-label" style={{ margin: 0 }}>Solde payé</label>
          </div>
          <div>
            <label className="form-label">Moyen 2e paiement</label>
            <select className="form-select" value={form.balancePaymentMethod} onChange={e => set('balancePaymentMethod', e.target.value)}>
              {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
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

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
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

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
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
