'use client'

import { useState, useEffect, useCallback } from 'react'

type ShoppingItem = {
  ingredient: string
  totalQuantity: number
  unit: string
  purchaseLabel: string
  breakdown: string[]
  estimatedCost: number
  orders: string[]
}

type SpecialItem = {
  item: string
  forOrder: string
}

type UpcomingOrder = {
  id: number
  orderDate: string
  clientName: string
  description: string
  status: string
  total: number
}

type ApiResponse = {
  shoppingList: ShoppingItem[]
  specialItems: SpecialItem[]
  upcomingOrders: UpcomingOrder[]
  totalEstimatedCost: number
  matchedCount: number
  unmatchedCount: number
}

type Recipe = { id: number; cakeType: string; ingredient: string; quantity: number; unit: string }

const CAKE_TYPES = [
  'Bento cake', 'Layer cake', 'Bento box', 'Bento box P',
  'Cupcakes x6', 'Cupcakes x12', 'Cupcakes x20', 'Cupcakes x30', 'Cupcakes x100',
  'Number cake', 'Short cake', 'Pièce montée', 'Wedding cake',
  'Entremets', 'Bûche de Noël', 'Box de Noël',
]

const MONTHS_SHORT = ['', 'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

function formatDateFR(dateStr: string): string {
  if (!dateStr) return '-'
  if (dateStr.includes('-')) {
    const parts = dateStr.split('-')
    return `${parseInt(parts[2])} ${MONTHS_SHORT[parseInt(parts[1])] || ''}`
  }
  if (dateStr.includes('/')) {
    const parts = dateStr.split('/')
    return `${parseInt(parts[0])} ${MONTHS_SHORT[parseInt(parts[1])] || ''}`
  }
  return dateStr
}

export default function ShoppingListPage() {
  const [data, setData] = useState<ApiResponse | null>(null)
  const [checkedItems, setCheckedItems] = useState<Set<string>>(new Set())
  const [checkedSpecial, setCheckedSpecial] = useState<Set<string>>(new Set())
  const [showRecipeManager, setShowRecipeManager] = useState(false)
  const [showExport, setShowExport] = useState(false)
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [period, setPeriod] = useState<'week' | 'month' | 'all'>('week')
  const [loading, setLoading] = useState(true)
  const [expandedItem, setExpandedItem] = useState<string | null>(null)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const fetchData = useCallback(async () => {
    setLoading(true)
    const [listRes, recipeRes] = await Promise.all([
      fetch(`/api/shopping-list?period=${period}`),
      fetch('/api/recipes'),
    ])
    const listData = await listRes.json()
    setData(listData.error ? null : listData)
    setRecipes(await recipeRes.json())
    setLoading(false)
  }, [period])

  useEffect(() => { fetchData() }, [fetchData])

  const toggleCheck = (ingredient: string) => {
    setCheckedItems(prev => {
      const next = new Set(prev)
      if (next.has(ingredient)) next.delete(ingredient)
      else next.add(ingredient)
      return next
    })
  }

  const toggleSpecial = (key: string) => {
    setCheckedSpecial(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const shoppingList = data?.shoppingList || []
  const specialItems = data?.specialItems || []
  const upcomingOrders = data?.upcomingOrders || []
  const checkedCount = [...checkedItems].filter(i => shoppingList.some(s => s.ingredient === i)).length
  const totalItems = shoppingList.length + specialItems.length
  const totalChecked = checkedCount + [...checkedSpecial].filter(k => specialItems.some((_, idx) => k === `special-${idx}`)).length

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ margin: 0, fontSize: '1.6rem' }}>Liste de courses</h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[
            { value: 'week' as const, label: '7 jours' },
            { value: 'month' as const, label: 'Ce mois' },
            { value: 'all' as const, label: 'Tout' },
          ].map(p => (
            <button key={p.value}
              className={period === p.value ? 'btn btn-primary' : 'btn btn-secondary'}
              onClick={() => setPeriod(p.value)}
              style={{ fontSize: '0.8rem', padding: '6px 14px' }}
            >{p.label}</button>
          ))}
          {shoppingList.length > 0 && (
            <button className="btn btn-secondary" onClick={() => setShowExport(true)}
              style={{ fontSize: '0.8rem', padding: '6px 14px' }}>
              📋 Exporter
            </button>
          )}
          <button className="btn btn-gold" onClick={() => setShowRecipeManager(true)}
            style={{ fontSize: '0.8rem', padding: '6px 14px' }}>
            Recettes
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>Chargement...</div>
      ) : !data || (shoppingList.length === 0 && upcomingOrders.length === 0) ? (
        <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text-secondary)' }}>
          <p style={{ fontSize: '1.1rem', marginBottom: 8 }}>Aucune commande à venir pour cette période.</p>
        </div>
      ) : (
        <>
          {/* Upcoming orders */}
          {upcomingOrders.length > 0 && (
            <div className="card" style={{ marginBottom: 20, padding: 0 }}>
              <div style={{ padding: '12px 16px 8px' }}>
                <h3 style={{ margin: 0, fontSize: '0.95rem' }}>
                  Commandes à préparer ({upcomingOrders.length})
                </h3>
              </div>
              <div style={{ maxHeight: 200, overflowY: 'auto', overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Client</th>
                      <th>Commande</th>
                      <th>Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {upcomingOrders.map(o => (
                      <tr key={o.id}>
                        <td style={{ fontWeight: 500 }}>{formatDateFR(o.orderDate)}</td>
                        <td>{o.clientName}</td>
                        <td style={{ maxWidth: 250, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.description}</td>
                        <td>
                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: 6,
                            background: o.status === 'A faire' ? 'rgba(139,100,180,0.12)' : 'rgba(196,149,106,0.12)',
                            color: o.status === 'A faire' ? '#8b64b4' : 'var(--accent-brown)',
                          }}>
                            {o.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Progress bar */}
          {totalItems > 0 && (
            <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                {totalChecked}/{totalItems} cochés
              </div>
              <div style={{ flex: 1, height: 6, background: 'var(--border-light)', borderRadius: 3 }}>
                <div style={{
                  height: '100%',
                  width: `${totalItems > 0 ? (totalChecked / totalItems) * 100 : 0}%`,
                  background: 'var(--accent-green)',
                  borderRadius: 3,
                  transition: 'width 0.3s',
                }} />
              </div>
              {data && data.totalEstimatedCost > 0 && (
                <div style={{ fontSize: '0.85rem', color: 'var(--accent-gold)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  ~{data.totalEstimatedCost.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
                </div>
              )}
            </div>
          )}

          {/* Shopping list - compact checklist */}
          {shoppingList.length > 0 && (
            <div className="card" style={{ padding: 0, marginBottom: 16 }}>
              <div style={{ padding: '12px 16px 8px' }}>
                <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Ingrédients à acheter</h3>
              </div>
              <div style={{ padding: '0 8px 8px' }}>
                {shoppingList.map(item => {
                  const isChecked = checkedItems.has(item.ingredient)
                  const isExpanded = expandedItem === item.ingredient
                  return (
                    <div key={item.ingredient}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '10px 8px',
                          borderBottom: '1px solid var(--border-light)',
                          cursor: 'pointer',
                          opacity: isChecked ? 0.4 : 1,
                          transition: 'opacity 0.2s',
                        }}
                      >
                        <input
                          type="checkbox"
                          className="checkbox-custom"
                          checked={isChecked}
                          onChange={() => toggleCheck(item.ingredient)}
                          style={{ flexShrink: 0 }}
                        />
                        <div
                          style={{
                            flex: 1,
                            fontSize: '0.92rem',
                            fontWeight: 500,
                            textDecoration: isChecked ? 'line-through' : 'none',
                          }}
                          onClick={() => toggleCheck(item.ingredient)}
                        >
                          {item.purchaseLabel}
                        </div>
                        {item.breakdown.length > 1 && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setExpandedItem(isExpanded ? null : item.ingredient) }}
                            style={{
                              background: 'none', border: 'none', cursor: 'pointer',
                              color: 'var(--text-secondary)', fontSize: '0.75rem', padding: '2px 6px',
                              borderRadius: 4, flexShrink: 0,
                            }}
                          >
                            {isExpanded ? '▲' : `${item.breakdown.length} cmd`}
                          </button>
                        )}
                        {item.estimatedCost > 0 && (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', flexShrink: 0 }}>
                            ~{item.estimatedCost.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
                          </span>
                        )}
                      </div>
                      {isExpanded && (
                        <div style={{ padding: '4px 8px 8px 36px', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                          {item.breakdown.map((b, i) => (
                            <div key={i} style={{ padding: '2px 0' }}>• {b}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Special items / decorations */}
          {specialItems.length > 0 && (
            <div className="card" style={{ padding: 0, marginBottom: 16 }}>
              <div style={{ padding: '12px 16px 8px' }}>
                <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Décorations & toppers à prévoir</h3>
              </div>
              <div style={{ padding: '0 8px 8px' }}>
                {specialItems.map((item, idx) => {
                  const key = `special-${idx}`
                  const isChecked = checkedSpecial.has(key)
                  return (
                    <div
                      key={key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border-light)',
                        cursor: 'pointer',
                        opacity: isChecked ? 0.4 : 1,
                        transition: 'opacity 0.2s',
                      }}
                      onClick={() => toggleSpecial(key)}
                    >
                      <input
                        type="checkbox"
                        className="checkbox-custom"
                        checked={isChecked}
                        readOnly
                        style={{ flexShrink: 0 }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{
                          fontSize: '0.92rem',
                          fontWeight: 500,
                          textDecoration: isChecked ? 'line-through' : 'none',
                        }}>
                          {item.item}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 1 }}>
                          Pour : {item.forOrder}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Unmatched orders notice */}
          {data && data.unmatchedCount > 0 && (
            <div style={{
              padding: '10px 16px',
              background: 'rgba(196,149,106,0.08)',
              borderRadius: 8,
              fontSize: '0.82rem',
              color: 'var(--text-secondary)',
            }}>
              {data.unmatchedCount} commande{data.unmatchedCount > 1 ? 's' : ''} sans recette associée —
              <button
                onClick={() => setShowRecipeManager(true)}
                style={{ background: 'none', border: 'none', color: 'var(--accent-brown)', cursor: 'pointer', fontWeight: 600, fontSize: '0.82rem', textDecoration: 'underline' }}
              >
                ajouter des recettes
              </button>
            </div>
          )}
        </>
      )}

      {showRecipeManager && (
        <RecipeManager
          recipes={recipes}
          isMobile={isMobile}
          onClose={() => { setShowRecipeManager(false); fetchData() }}
        />
      )}

      {showExport && data && (
        <ExportModal
          shoppingList={shoppingList}
          specialItems={specialItems}
          checkedItems={checkedItems}
          isMobile={isMobile}
          onClose={() => setShowExport(false)}
        />
      )}
    </div>
  )
}

function ExportModal({ shoppingList, specialItems, checkedItems, isMobile, onClose }: {
  shoppingList: ShoppingItem[]; specialItems: SpecialItem[]; checkedItems: Set<string>; isMobile: boolean; onClose: () => void
}) {
  const [excludedItems, setExcludedItems] = useState<Set<string>>(new Set(checkedItems))
  const [showPreview, setShowPreview] = useState(false)

  const toggleExclude = (ingredient: string) => {
    setExcludedItems(prev => {
      const next = new Set(prev)
      if (next.has(ingredient)) next.delete(ingredient)
      else next.add(ingredient)
      return next
    })
  }

  const itemsToExport = shoppingList.filter(i => !excludedItems.has(i.ingredient))
  const specialToExport = specialItems

  const generateText = () => {
    let text = '🛒 LISTE DE COURSES\n'
    text += `${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}\n\n`

    if (itemsToExport.length > 0) {
      text += '📦 INGRÉDIENTS\n'
      itemsToExport.forEach(item => {
        text += `☐ ${item.purchaseLabel}\n`
      })
    }

    if (specialToExport.length > 0) {
      text += '\n🎨 DÉCORATIONS & TOPPERS\n'
      specialToExport.forEach(item => {
        text += `☐ ${item.item} (pour ${item.forOrder})\n`
      })
    }

    return text
  }

  const handleWhatsApp = () => {
    const text = generateText()
    const phone = '33622810921'
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
    window.open(url, '_blank')
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()} style={isMobile ? { padding: 16, overflowY: 'auto' } : undefined}>
      <div className="modal-content" style={{ maxWidth: 520, ...(isMobile ? { margin: 0, maxHeight: '100%' } : {}) }}>
        <h2 style={{ margin: '0 0 6px', fontSize: '1.2rem' }}>Exporter la liste</h2>
        <p style={{ margin: '0 0 16px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
          Décoche ce que tu as déjà, puis copie la liste restante.
        </p>

        <div style={{ maxHeight: 360, overflowY: 'auto', marginBottom: 16 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent-brown)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Ingrédients ({itemsToExport.length}/{shoppingList.length})
          </div>
          {shoppingList.map(item => {
            const excluded = excludedItems.has(item.ingredient)
            return (
              <div key={item.ingredient}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '7px 4px',
                  borderBottom: '1px solid var(--border-light)', cursor: 'pointer',
                  opacity: excluded ? 0.35 : 1, transition: 'opacity 0.2s',
                }}
                onClick={() => toggleExclude(item.ingredient)}
              >
                <input type="checkbox" className="checkbox-custom" checked={!excluded} readOnly style={{ flexShrink: 0 }} />
                <span style={{
                  fontSize: '0.88rem', fontWeight: 500,
                  textDecoration: excluded ? 'line-through' : 'none',
                }}>
                  {item.purchaseLabel}
                </span>
              </div>
            )
          })}

          {specialItems.length > 0 && (
            <>
              <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent-brown)', marginTop: 14, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Décorations & toppers
              </div>
              {specialItems.map((item, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 4px', borderBottom: '1px solid var(--border-light)' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--accent-gold)' }}>✦</span>
                  <span style={{ fontSize: '0.88rem' }}>{item.item}</span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginLeft: 'auto' }}>({item.forOrder})</span>
                </div>
              ))}
            </>
          )}
        </div>

        {/* Preview toggle */}
        <button
          type="button"
          className="btn btn-secondary"
          style={{ fontSize: '0.75rem', marginBottom: showPreview ? 8 : 16, width: '100%' }}
          onClick={() => setShowPreview(!showPreview)}
        >
          {showPreview ? '▲ Masquer l\'aperçu' : '▼ Voir l\'aperçu du message'}
        </button>
        {showPreview && (
          <div style={{
            padding: '10px 14px', borderRadius: 8, background: 'var(--bg-primary)',
            fontSize: '0.78rem', fontFamily: 'monospace', whiteSpace: 'pre-wrap',
            maxHeight: 160, overflowY: 'auto', marginBottom: 16, lineHeight: 1.5,
            border: '1px solid var(--border-color)',
          }}>
            {generateText()}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn btn-secondary" onClick={onClose}>Fermer</button>
          <button className="btn btn-primary" onClick={handleWhatsApp}
            style={{ minWidth: 120, background: '#25D366' }}>
            📲 Envoyer sur WhatsApp
          </button>
        </div>
      </div>
    </div>
  )
}

function RecipeManager({ recipes, isMobile, onClose }: { recipes: Recipe[]; isMobile: boolean; onClose: () => void }) {
  const [selectedCake, setSelectedCake] = useState(CAKE_TYPES[0])
  const [localRecipes, setLocalRecipes] = useState(recipes)
  const [newIngredient, setNewIngredient] = useState('')
  const [newQuantity, setNewQuantity] = useState(0)
  const [newUnit, setNewUnit] = useState('g')

  const cakeRecipes = localRecipes.filter(r => r.cakeType === selectedCake)
  const cakeTypes = [...new Set([...CAKE_TYPES, ...localRecipes.map(r => r.cakeType)])]

  const addIngredient = async () => {
    if (!newIngredient || !newQuantity) return
    const res = await fetch('/api/recipes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cakeType: selectedCake,
        ingredient: newIngredient,
        quantity: newQuantity,
        unit: newUnit,
      }),
    })
    const recipe = await res.json()
    setLocalRecipes([...localRecipes, recipe])
    setNewIngredient('')
    setNewQuantity(0)
  }

  const deleteIngredient = async (id: number) => {
    await fetch(`/api/recipes/${id}`, { method: 'DELETE' })
    setLocalRecipes(localRecipes.filter(r => r.id !== id))
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()} style={isMobile ? { padding: 16, overflowY: 'auto' } : undefined}>
      <div className="modal-content" style={{ maxWidth: 600, ...(isMobile ? { margin: 0, maxHeight: '100%' } : {}) }}>
        <h2 style={{ margin: '0 0 20px', fontSize: '1.3rem' }}>Gérer les recettes</h2>

        <div style={{ marginBottom: 16 }}>
          <label className="form-label">Type de gâteau</label>
          <select className="form-select" value={selectedCake} onChange={e => setSelectedCake(e.target.value)}>
            {cakeTypes.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div style={{ marginBottom: 16 }}>
          <h4 style={{ margin: '0 0 8px', fontSize: '0.9rem', color: 'var(--accent-brown)' }}>
            Ingrédients pour {selectedCake}
          </h4>

          {cakeRecipes.length === 0 ? (
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Aucun ingrédient configuré</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {cakeRecipes.map(r => (
                <div key={r.id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '6px 10px', background: 'var(--bg-primary)', borderRadius: 6,
                }}>
                  <span>{r.ingredient}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: 'var(--accent-gold)', fontWeight: 600 }}>{r.quantity} {r.unit}</span>
                    <button
                      style={{ background: 'none', border: 'none', color: 'var(--accent-red)', cursor: 'pointer' }}
                      onClick={() => deleteIngredient(r.id)}
                    >✕</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginBottom: 20, flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
          <div style={{ flex: 2 }}>
            <label className="form-label">Ingrédient</label>
            <input className="form-input" value={newIngredient} onChange={e => setNewIngredient(e.target.value)}
              placeholder="Ex: Mascarpone, Beurre..." />
          </div>
          <div style={{ flex: 1 }}>
            <label className="form-label">Quantité</label>
            <input className="form-input" type="number" value={newQuantity || ''}
              onChange={e => setNewQuantity(parseFloat(e.target.value) || 0)} />
          </div>
          <div style={{ flex: 1 }}>
            <label className="form-label">Unité</label>
            <select className="form-select" value={newUnit} onChange={e => setNewUnit(e.target.value)}>
              {['g', 'kg', 'cl', 'ml', 'L', 'pièce', 'pot', 'plaquette', 'sachet', 'c.à.s', 'c.à.c'].map(u =>
                <option key={u} value={u}>{u}</option>
              )}
            </select>
          </div>
          <button className="btn btn-primary" onClick={addIngredient}>+</button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-secondary" onClick={onClose}>Fermer</button>
        </div>
      </div>
    </div>
  )
}
