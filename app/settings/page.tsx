'use client'

import { useState, useEffect } from 'react'

type Recipe = { id: number; cakeType: string; ingredient: string; quantity: number; unit: string }
type Category = { id: number; name: string; percentage: number; order: number }
type Flavor = { id: number; name: string; position: number }
type ReminderRule = { id: number; name: string; type: string; daysBefore: number; enabled: boolean; message: string; position: number }
type ReminderTemplate = { id: number; ruleType: string; template: string }

const CAKE_TYPES = [
  'Bento cake', 'Layer cake', 'Bento box', 'Bento box P',
  'Cupcakes x6', 'Cupcakes x12', 'Cupcakes x20', 'Cupcakes x30', 'Cupcakes x100',
  'Number cake', 'Short cake', 'Pièce montée', 'Wedding cake',
  'Entremets', 'Bûche de Noël', 'Box de Noël',
]

const RULE_TYPES = [
  { value: 'flavor_pending', label: 'Goût en attente' },
  { value: 'pickup_info', label: 'Infos récupération' },
  { value: 'custom', label: 'Personnalisé' },
]

export default function SettingsPage() {
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [selectedCake, setSelectedCake] = useState(CAKE_TYPES[0])
  const [newIngredient, setNewIngredient] = useState('')
  const [newQuantity, setNewQuantity] = useState(0)
  const [newUnit, setNewUnit] = useState('g')

  // Flavors
  const [flavors, setFlavors] = useState<Flavor[]>([])
  const [newFlavor, setNewFlavor] = useState('')

  // Reminders
  const [reminders, setReminders] = useState<ReminderRule[]>([])
  const [reminderDirty, setReminderDirty] = useState(false)

  // Reminder templates
  const [templates, setTemplates] = useState<ReminderTemplate[]>([])
  const [templateDirty, setTemplateDirty] = useState(false)

  // Notification permission
  const [notifPermission, setNotifPermission] = useState<string>('default')
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifPermission(Notification.permission)
    }
  }, [])

  // Drag & drop flavors
  const [dragFlavor, setDragFlavor] = useState<number | null>(null)
  const [dragOverFlavor, setDragOverFlavor] = useState<number | null>(null)
  const [touchStartY, setTouchStartY] = useState<number | null>(null)

  useEffect(() => {
    fetch('/api/recipes').then(r => r.json()).then(setRecipes)
    fetch('/api/distribution/categories').then(r => r.json()).then(setCategories)
    fetch('/api/flavors').then(r => r.json()).then(setFlavors)
    fetch('/api/reminders').then(r => r.json()).then(setReminders)
    fetch('/api/reminders/templates').then(r => r.json()).then(setTemplates)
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

  // Flavor management
  const addFlavor = async () => {
    const name = newFlavor.trim()
    if (!name) return
    if (flavors.some(f => f.name.toLowerCase() === name.toLowerCase())) {
      alert('Ce goût existe déjà')
      return
    }
    const res = await fetch('/api/flavors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    })
    if (res.ok) {
      const flavor = await res.json()
      setFlavors([...flavors, flavor])
      setNewFlavor('')
    }
  }

  const handleFlavorDrop = async (fromId: number, toId: number) => {
    if (fromId === toId) return
    const fromIdx = flavors.findIndex(f => f.id === fromId)
    const toIdx = flavors.findIndex(f => f.id === toId)
    if (fromIdx === -1 || toIdx === -1) return
    const updated = [...flavors]
    const [moved] = updated.splice(fromIdx, 1)
    updated.splice(toIdx, 0, moved)
    // Update positions
    const reordered = updated.map((f, i) => ({ ...f, position: i }))
    setFlavors(reordered)
    setDragFlavor(null)
    setDragOverFlavor(null)
    // Save to API
    await fetch('/api/flavors', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reordered),
    })
  }

  const deleteFlavor = async (id: number) => {
    await fetch('/api/flavors', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    setFlavors(flavors.filter(f => f.id !== id))
  }

  // Reminder management
  const addReminder = async () => {
    const res = await fetch('/api/reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Nouvelle relance', type: 'custom', daysBefore: 3, message: '' }),
    })
    if (res.ok) {
      const rule = await res.json()
      setReminders([...reminders, rule])
    }
  }

  const deleteReminder = async (id: number) => {
    await fetch('/api/reminders', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    setReminders(reminders.filter(r => r.id !== id))
  }

  const updateReminder = (index: number, field: string, value: string | number | boolean) => {
    const updated = [...reminders]
    ;(updated[index] as Record<string, unknown>)[field] = value
    setReminders(updated)
    setReminderDirty(true)
  }

  const saveReminders = async () => {
    await fetch('/api/reminders', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reminders),
    })
    setReminderDirty(false)
    alert('Relances sauvegardées !')
  }

  // Template management
  const updateTemplate = (ruleType: string, value: string) => {
    setTemplates(prev => {
      const existing = prev.find(t => t.ruleType === ruleType)
      if (existing) return prev.map(t => t.ruleType === ruleType ? { ...t, template: value } : t)
      return [...prev, { id: 0, ruleType, template: value }]
    })
    setTemplateDirty(true)
  }

  const saveTemplates = async () => {
    await fetch('/api/reminders/templates', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(templates),
    })
    setTemplateDirty(false)
    alert('Messages sauvegardés !')
  }

  return (
    <div>
      <h1 style={{ margin: '0 0 24px', fontSize: '1.6rem' }}>Paramètres</h1>

      {/* Reminders - full width */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>🔔 Relances automatiques</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
              Configure les rappels automatiques avant les commandes. Variables : {'{days}'}, {'{client}'}, {'{date}'}
            </p>
          </div>
          <button
            className={`btn ${notifPermission === 'granted' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.78rem', whiteSpace: 'nowrap' }}
            onClick={async () => {
              if (typeof window === 'undefined' || !('Notification' in window)) {
                alert('Les notifications ne sont pas supportées sur ce navigateur')
                return
              }
              if (Notification.permission === 'granted') {
                alert('Les notifications sont déjà activées !')
                return
              }
              const result = await Notification.requestPermission()
              setNotifPermission(result)
              if (result === 'granted') {
                new Notification('🎂 SinkemLab', {
                  body: 'Notifications activées ! Tu recevras les rappels automatiquement.',
                  icon: '/icon-192.png',
                })
              }
            }}
          >
            {notifPermission === 'granted' ? '✓ Notifs activées' : '🔔 Activer les notifs'}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {reminders.map((rule, i) => (
            <div key={rule.id} style={{
              padding: '14px 16px', borderRadius: 10,
              background: 'var(--bg-primary)', border: '1px solid var(--border-color)',
            }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10 }}>
                {/* Toggle enabled */}
                <button type="button"
                  onClick={() => updateReminder(i, 'enabled', !rule.enabled)}
                  style={{
                    width: 40, height: 22, borderRadius: 11, border: 'none', cursor: 'pointer',
                    background: rule.enabled ? 'var(--accent-green)' : 'var(--border-color)',
                    position: 'relative', transition: 'background 0.2s', flexShrink: 0,
                  }}>
                  <span style={{
                    position: 'absolute', top: 2, width: 18, height: 18, borderRadius: '50%',
                    background: '#fff', transition: 'left 0.2s',
                    left: rule.enabled ? 20 : 2,
                  }} />
                </button>

                {/* Name */}
                <input className="form-input" style={{ flex: 2, fontWeight: 600 }}
                  value={rule.name}
                  onChange={e => updateReminder(i, 'name', e.target.value)}
                />

                {/* Type */}
                <select className="form-select" style={{ flex: 1 }}
                  value={rule.type}
                  onChange={e => updateReminder(i, 'type', e.target.value)}>
                  {RULE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>

                {/* Days before */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>J-</span>
                  <input className="form-input" type="number" style={{ width: 50, textAlign: 'center' }}
                    value={rule.daysBefore}
                    onChange={e => updateReminder(i, 'daysBefore', parseInt(e.target.value) || 0)}
                  />
                </div>

                {/* Delete */}
                <button className="btn btn-danger" style={{ padding: '6px 10px', flexShrink: 0 }}
                  onClick={() => deleteReminder(rule.id)}>✕</button>
              </div>

              {/* Message template */}
              <textarea className="form-input" style={{ width: '100%', minHeight: 40, resize: 'vertical', fontSize: '0.82rem' }}
                placeholder="Message de relance... (variables: {days}, {client}, {date})"
                value={rule.message}
                onChange={e => updateReminder(i, 'message', e.target.value)}
              />
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
          <button className="btn btn-secondary" onClick={addReminder}>+ Ajouter une relance</button>
          <button className="btn btn-primary" onClick={saveReminders}
            style={{ opacity: reminderDirty ? 1 : 0.5 }}>
            Sauvegarder
          </button>
        </div>
      </div>

      {/* Message Templates */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>💬 Messages de relance</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
              Messages pré-rédigés pour les relances. Variables : {'{client}'} (prénom), {'{date}'} (date commande)
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Flavor pending template */}
          <div>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{
                fontSize: '0.68rem', fontWeight: 600, padding: '2px 8px', borderRadius: 6,
                background: 'var(--accent-gold)', color: '#fff',
              }}>Goût en attente</span>
              J-7 avant la commande
            </label>
            <textarea
              className="form-input"
              style={{ width: '100%', minHeight: 100, resize: 'vertical', fontSize: '0.85rem', lineHeight: 1.5 }}
              value={templates.find(t => t.ruleType === 'flavor_pending')?.template || ''}
              onChange={e => updateTemplate('flavor_pending', e.target.value)}
              placeholder="Message de relance pour le goût..."
            />
          </div>

          {/* Pickup info template */}
          <div>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{
                fontSize: '0.68rem', fontWeight: 600, padding: '2px 8px', borderRadius: 6,
                background: 'var(--accent-brown)', color: '#fff',
              }}>Infos récupération</span>
              J-2 avant la commande
            </label>
            <textarea
              className="form-input"
              style={{ width: '100%', minHeight: 140, resize: 'vertical', fontSize: '0.85rem', lineHeight: 1.5 }}
              value={templates.find(t => t.ruleType === 'pickup_info')?.template || ''}
              onChange={e => updateTemplate('pickup_info', e.target.value)}
              placeholder="Message pour les infos de récupération..."
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
          <button className="btn btn-primary" onClick={saveTemplates}
            style={{ opacity: templateDirty ? 1 : 0.5 }}>
            Sauvegarder les messages
          </button>
        </div>
      </div>

      {/* Flavors - full width */}
      <div className="card" style={{ marginBottom: 24 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: '1.1rem' }}>🎨 Goûts disponibles</h3>
        <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0 0 12px' }}>
          Ces goûts apparaissent dans le formulaire de nouvelle commande. Ajoute ou retire des goûts selon ton catalogue.
        </p>

        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0 0 8px', fontStyle: 'italic' }}>
          ↕ Glisse les goûts pour réorganiser l&apos;ordre d&apos;affichage
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
          {flavors.map(f => (
            <div
              key={f.id}
              draggable
              onDragStart={() => setDragFlavor(f.id)}
              onDragEnd={() => { setDragFlavor(null); setDragOverFlavor(null) }}
              onDragOver={e => { e.preventDefault(); setDragOverFlavor(f.id) }}
              onDrop={e => { e.preventDefault(); if (dragFlavor !== null) handleFlavorDrop(dragFlavor, f.id) }}
              onTouchStart={e => { setDragFlavor(f.id); setTouchStartY(e.touches[0].clientY) }}
              onTouchMove={e => {
                if (touchStartY === null) return
                const touch = e.touches[0]
                const el = document.elementFromPoint(touch.clientX, touch.clientY)
                const tag = el?.closest('[data-flavor-id]') as HTMLElement | null
                if (tag) setDragOverFlavor(parseInt(tag.dataset.flavorId || '0'))
              }}
              onTouchEnd={() => {
                if (dragFlavor !== null && dragOverFlavor !== null) handleFlavorDrop(dragFlavor, dragOverFlavor)
                setDragFlavor(null); setDragOverFlavor(null); setTouchStartY(null)
              }}
              data-flavor-id={f.id}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '6px 12px', borderRadius: 20, fontSize: '0.82rem', fontWeight: 500,
                background: dragOverFlavor === f.id ? 'var(--accent-gold)' : dragFlavor === f.id ? 'rgba(196,149,106,0.15)' : 'var(--bg-primary)',
                border: dragOverFlavor === f.id ? '1px solid var(--accent-gold)' : '1px solid var(--border-color)',
                color: dragOverFlavor === f.id ? '#fff' : 'inherit',
                cursor: 'grab', transition: 'all 0.15s', opacity: dragFlavor === f.id ? 0.5 : 1,
                userSelect: 'none', touchAction: 'none',
              }}
            >
              <span style={{ fontSize: '0.7rem', opacity: 0.4 }}>⠿</span>
              <span>{f.name}</span>
              <button
                type="button"
                onClick={() => deleteFlavor(f.id)}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: dragOverFlavor === f.id ? '#fff' : 'var(--accent-red)', fontSize: '0.9rem', padding: 0, lineHeight: 1,
                  opacity: 0.6, transition: 'opacity 0.2s',
                }}
                onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
                onMouseLeave={e => (e.currentTarget.style.opacity = '0.6')}
              >
                ✕
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', maxWidth: 400 }}>
          <div style={{ flex: 1 }}>
            <label className="form-label">Nouveau goût</label>
            <input
              className="form-input"
              value={newFlavor}
              onChange={e => setNewFlavor(e.target.value)}
              placeholder="Ex: Mangue-Coco"
              onKeyDown={e => e.key === 'Enter' && addFlavor()}
            />
          </div>
          <button className="btn btn-primary" onClick={addFlavor}>+ Ajouter</button>
        </div>
      </div>

      <div className="grid-2-cols" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        {/* Recipes */}
        <div className="card">
          <h3 style={{ margin: '0 0 16px', fontSize: '1.1rem' }}>🧁 Recettes / Ingrédients</h3>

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
          <h3 style={{ margin: '0 0 16px', fontSize: '1.1rem' }}>📊 Catégories de répartition</h3>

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
