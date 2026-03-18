'use client'

import { useState, useEffect } from 'react'

type Recipe = { id: number; cakeType: string; ingredient: string; quantity: number; unit: string }
type Category = { id: number; name: string; percentage: number; order: number }

const CAKE_TYPES = [
  'Bento cake', 'Layer cake', 'Bento box', 'Bento box P',
  'Cupcakes x6', 'Cupcakes x12', 'Cupcakes x20', 'Cupcakes x30', 'Cupcakes x100',
  'Number cake', 'Short cake', 'Pièce montée', 'Wedding cake',
  'Entremets', 'Bûche de Noël', 'Box de Noël',
]

export default function SettingsPage() {
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [selectedCake, setSelectedCake] = useState(CAKE_TYPES[0])
  const [newIngredient, setNewIngredient] = useState('')
  const [newQuantity, setNewQuantity] = useState(0)
  const [newUnit, setNewUnit] = useState('g')

  useEffect(() => {
    fetch('/api/recipes').then(r => r.json()).then(setRecipes)
    fetch('/api/distribution/categories').then(r => r.json()).then(setCategories)
  }, [])

  const cakeRecipes = recipes.filter(r => r.cakeType === selectedCake)
  const cakeTypes = [...new Set([...CAKE_TYPES, ...recipes.map(r => r.cakeType)])]

  const addIngredient = async () => {
    if (!newIngredient || !newQuantity) return
    const res = await fetch('/api/recipes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cakeType: selectedCake, ingredient: newIngredient, quantity: newQuantity, unit: newUnit }),
    })
    const recipe = await res.json()
    setRecipes([...recipes, recipe])
    setNewIngredient('')
    setNewQuantity(0)
  }

  const deleteIngredient = async (id: number) => {
    await fetch(`/api/recipes/${id}`, { method: 'DELETE' })
    setRecipes(recipes.filter(r => r.id !== id))
  }

  const saveCats = async () => {
    const total = categories.reduce((s, c) => s + c.percentage, 0)
    if (Math.abs(total - 100) > 0.01) return alert('Les pourcentages doivent totaliser 100%')
    await fetch('/api/distribution/categories', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(categories),
    })
    alert('Catégories sauvegardées !')
  }

  return (
    <div>
      <h1 style={{ margin: '0 0 24px', fontSize: '1.6rem' }}>Paramètres</h1>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        {/* Recipes */}
        <div className="card">
          <h3 style={{ margin: '0 0 16px', fontSize: '1.1rem' }}>Recettes / Ingrédients</h3>

          <div style={{ marginBottom: 16 }}>
            <label className="form-label">Type de gâteau</label>
            <select className="form-select" value={selectedCake} onChange={e => setSelectedCake(e.target.value)}>
              {cakeTypes.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div style={{ marginBottom: 16 }}>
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
                      <button style={{ background: 'none', border: 'none', color: 'var(--accent-red)', cursor: 'pointer' }}
                        onClick={() => deleteIngredient(r.id)}>✕</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <div style={{ flex: 2 }}>
              <label className="form-label">Ingrédient</label>
              <input className="form-input" value={newIngredient} onChange={e => setNewIngredient(e.target.value)} placeholder="Ex: Mascarpone" />
            </div>
            <div style={{ flex: 1 }}>
              <label className="form-label">Qté</label>
              <input className="form-input" type="number" value={newQuantity || ''} onChange={e => setNewQuantity(parseFloat(e.target.value) || 0)} />
            </div>
            <div style={{ flex: 1 }}>
              <label className="form-label">Unité</label>
              <select className="form-select" value={newUnit} onChange={e => setNewUnit(e.target.value)}>
                {['g', 'kg', 'cl', 'ml', 'L', 'pièce', 'pot', 'plaquette', 'sachet'].map(u =>
                  <option key={u} value={u}>{u}</option>
                )}
              </select>
            </div>
            <button className="btn btn-primary" onClick={addIngredient}>+</button>
          </div>
        </div>

        {/* Distribution Categories */}
        <div className="card">
          <h3 style={{ margin: '0 0 16px', fontSize: '1.1rem' }}>Catégories de répartition</h3>

          {categories.map((cat, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 10, alignItems: 'center' }}>
              <input className="form-input" style={{ flex: 2 }} value={cat.name}
                onChange={e => { const c = [...categories]; c[i].name = e.target.value; setCategories(c) }} />
              <input className="form-input" style={{ flex: 1 }} type="number" value={cat.percentage}
                onChange={e => { const c = [...categories]; c[i].percentage = parseFloat(e.target.value) || 0; setCategories(c) }} />
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>%</span>
              <button className="btn btn-danger" style={{ padding: '6px 10px' }}
                onClick={() => setCategories(categories.filter((_, j) => j !== i))}>✕</button>
            </div>
          ))}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
            <button className="btn btn-secondary"
              onClick={() => setCategories([...categories, { id: 0, name: '', percentage: 0, order: categories.length }])}>
              + Ajouter
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{
                fontSize: '0.85rem', fontWeight: 600,
                color: Math.abs(categories.reduce((s, c) => s + c.percentage, 0) - 100) < 0.01 ? 'var(--accent-green)' : 'var(--accent-red)',
              }}>
                Total : {categories.reduce((s, c) => s + c.percentage, 0)}%
              </span>
              <button className="btn btn-primary" onClick={saveCats}>Sauvegarder</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
