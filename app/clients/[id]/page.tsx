'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'

type Order = {
  id: number
  date: string
  orderDate: string
  description: string
  price: number
  status: string
}

type ClientDetail = {
  id: number
  name: string
  aliases: string[]
  phone: string | null
  instagram: string | null
  notes: string | null
  orderCount: number
  totalSpent: number
  averageBasket: number
  favoriteProduct: string | null
  orders: Order[]
}

function statusColor(status: string): string {
  switch (status.toLowerCase()) {
    case 'done':
    case 'termine':
    case 'livre':
      return 'var(--accent-green)'
    case 'pending':
    case 'en cours':
    case 'en attente':
      return 'var(--accent-gold)'
    case 'cancelled':
    case 'annule':
      return 'var(--accent-red)'
    default:
      return 'var(--text-secondary)'
  }
}

function statusBadgeClass(status: string): string {
  switch (status.toLowerCase()) {
    case 'done':
    case 'termine':
    case 'livre':
      return 'badge badge-green'
    case 'pending':
    case 'en cours':
    case 'en attente':
      return 'badge badge-gold'
    case 'cancelled':
    case 'annule':
      return 'badge badge-pink'
    default:
      return 'badge'
  }
}

export default function ClientDetailPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string

  const [client, setClient] = useState<ClientDetail | null>(null)
  const [loading, setLoading] = useState(true)

  const [editingPhone, setEditingPhone] = useState(false)
  const [editingInstagram, setEditingInstagram] = useState(false)
  const [editingNotes, setEditingNotes] = useState(false)

  const [phoneValue, setPhoneValue] = useState('')
  const [instagramValue, setInstagramValue] = useState('')
  const [notesValue, setNotesValue] = useState('')
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const fetchClient = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/clients/${id}`)
    if (!res.ok) {
      setLoading(false)
      return
    }
    const data = await res.json()
    setClient(data)
    setPhoneValue(data.phone || '')
    setInstagramValue(data.instagram || '')
    setNotesValue(data.notes || '')
    setLoading(false)
  }, [id])

  useEffect(() => { fetchClient() }, [fetchClient])

  const saveField = async (field: string, value: string) => {
    await fetch(`/api/clients/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: value || null }),
    })
    fetchClient()
  }

  const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const fmtDate = (d: string) => {
    if (!d) return '-'
    // Handle both YYYY-MM-DD and DD/MM/YYYY
    let date: Date
    if (d.includes('-')) {
      date = new Date(d + 'T00:00:00')
    } else if (d.includes('/')) {
      const [day, month, year] = d.split('/')
      date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
    } else {
      return d
    }
    if (isNaN(date.getTime())) return d
    return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  if (loading) {
    return (
      <div>
        <p style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 48 }}>Chargement...</p>
      </div>
    )
  }

  if (!client) {
    return (
      <div>
        <button className="btn btn-secondary" onClick={() => router.push('/clients')} style={{ marginBottom: 16 }}>
          &larr; Retour aux clients
        </button>
        <p style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 48 }}>Client introuvable.</p>
      </div>
    )
  }

  return (
    <div>
      {/* Back button */}
      <button
        className="btn btn-secondary"
        onClick={() => router.push('/clients')}
        style={{ marginBottom: 20 }}
      >
        &larr; Retour aux clients
      </button>

      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: '1.6rem', fontFamily: "var(--font-playfair), 'Playfair Display', serif" }}>
          {client.name}
        </h1>
        {client.aliases.length > 0 && (
          <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
            {client.aliases.map((alias, i) => (
              <span
                key={i}
                style={{
                  fontSize: '0.75rem',
                  padding: '2px 8px',
                  borderRadius: 12,
                  background: 'var(--border-light)',
                  color: 'var(--text-secondary)',
                }}
              >
                {alias}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Contact info */}
      <div className="card" style={{ marginBottom: 24 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: '1rem' }}>Informations de contact</h3>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 16 }}>
          {/* Phone */}
          <div>
            <label className="form-label">Telephone</label>
            {editingPhone ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="form-input"
                  type="text"
                  value={phoneValue}
                  onChange={e => setPhoneValue(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') { saveField('phone', phoneValue); setEditingPhone(false) }
                    if (e.key === 'Escape') { setPhoneValue(client.phone || ''); setEditingPhone(false) }
                  }}
                  autoFocus
                  style={{ flex: 1 }}
                />
                <button className="btn btn-primary" onClick={() => { saveField('phone', phoneValue); setEditingPhone(false) }}>
                  OK
                </button>
                <button className="btn btn-secondary" onClick={() => { setPhoneValue(client.phone || ''); setEditingPhone(false) }}>
                  Annuler
                </button>
              </div>
            ) : (
              <div
                onClick={() => setEditingPhone(true)}
                style={{
                  padding: '8px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--border-color)',
                  cursor: 'pointer',
                  minHeight: 38,
                  display: 'flex',
                  alignItems: 'center',
                  color: client.phone ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontSize: '0.9rem',
                }}
              >
                {client.phone || 'Cliquer pour ajouter...'}
              </div>
            )}
          </div>

          {/* Instagram */}
          <div>
            <label className="form-label">Instagram</label>
            {editingInstagram ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="form-input"
                  type="text"
                  value={instagramValue}
                  onChange={e => setInstagramValue(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') { saveField('instagram', instagramValue); setEditingInstagram(false) }
                    if (e.key === 'Escape') { setInstagramValue(client.instagram || ''); setEditingInstagram(false) }
                  }}
                  autoFocus
                  style={{ flex: 1 }}
                />
                <button className="btn btn-primary" onClick={() => { saveField('instagram', instagramValue); setEditingInstagram(false) }}>
                  OK
                </button>
                <button className="btn btn-secondary" onClick={() => { setInstagramValue(client.instagram || ''); setEditingInstagram(false) }}>
                  Annuler
                </button>
              </div>
            ) : (
              <div
                onClick={() => setEditingInstagram(true)}
                style={{
                  padding: '8px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--border-color)',
                  cursor: 'pointer',
                  minHeight: 38,
                  display: 'flex',
                  alignItems: 'center',
                  color: client.instagram ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontSize: '0.9rem',
                }}
              >
                {client.instagram || 'Cliquer pour ajouter...'}
              </div>
            )}
          </div>
        </div>

        {/* Notes */}
        <div style={{ marginTop: 16 }}>
          <label className="form-label">Notes</label>
          {editingNotes ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <textarea
                className="form-input"
                value={notesValue}
                onChange={e => setNotesValue(e.target.value)}
                rows={4}
                autoFocus
                style={{ resize: 'vertical' }}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary" onClick={() => { saveField('notes', notesValue); setEditingNotes(false) }}>
                  Enregistrer
                </button>
                <button className="btn btn-secondary" onClick={() => { setNotesValue(client.notes || ''); setEditingNotes(false) }}>
                  Annuler
                </button>
              </div>
            </div>
          ) : (
            <div
              onClick={() => setEditingNotes(true)}
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                border: '1px solid var(--border-color)',
                cursor: 'pointer',
                minHeight: 60,
                color: client.notes ? 'var(--text-primary)' : 'var(--text-secondary)',
                fontSize: '0.9rem',
                whiteSpace: 'pre-wrap',
              }}
            >
              {client.notes || 'Cliquer pour ajouter des notes...'}
            </div>
          )}
        </div>
      </div>

      {/* Stats grid */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
        <div className="card" style={{ textAlign: 'center', padding: '20px 16px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>
            Commandes
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-brown)', fontFamily: "var(--font-playfair), 'Playfair Display', serif" }}>
            {client.orderCount}
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: '20px 16px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>
            Total depense
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-gold)', fontFamily: "var(--font-playfair), 'Playfair Display', serif" }}>
            {fmt(client.totalSpent)} &euro;
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: '20px 16px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>
            Panier moyen
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-caramel)', fontFamily: "var(--font-playfair), 'Playfair Display', serif" }}>
            {fmt(client.averageBasket)} &euro;
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: '20px 16px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>
            Produit favori
          </div>
          <div style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: 4 }}>
            {client.favoriteProduct || '-'}
          </div>
        </div>
      </div>

      {/* Order history */}
      <div className="card" style={{ overflowX: 'auto' }}>
        <h3 style={{ margin: '0 0 16px', fontSize: '1rem' }}>Historique des commandes</h3>
        {client.orders.length === 0 ? (
          <p style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 24 }}>Aucune commande.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th style={{ textAlign: 'right' }}>Prix</th>
                <th style={{ textAlign: 'center' }}>Statut</th>
              </tr>
            </thead>
            <tbody>
              {client.orders.map(order => (
                <tr key={order.id}>
                  <td>{fmtDate(order.orderDate)}</td>
                  <td>{order.description}</td>
                  <td style={{ textAlign: 'right' }}>{fmt(order.price)} &euro;</td>
                  <td style={{ textAlign: 'center' }}>
                    <span className={statusBadgeClass(order.status)}>
                      {order.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
