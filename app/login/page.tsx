'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })

      if (res.ok) {
        router.push('/')
        router.refresh()
      } else {
        setError('Mot de passe incorrect')
      }
    } catch {
      setError('Erreur de connexion')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(135deg, #f5f0e8, #ebe3d5)',
      fontFamily: "'DM Sans', sans-serif",
      padding: 20,
    }}>
      <div style={{
        background: '#fff', borderRadius: 20, padding: '48px 36px',
        boxShadow: '0 20px 60px rgba(61,43,31,0.12)',
        maxWidth: 380, width: '100%', textAlign: 'center',
      }}>
        <h1 style={{
          fontFamily: "'Playfair Display', serif",
          fontSize: '2rem', color: '#3d2b1f', margin: '0 0 8px',
        }}>
          SinkemLab
        </h1>
        <p style={{
          fontSize: '0.72rem', color: '#c4956a',
          letterSpacing: '3px', textTransform: 'uppercase',
          fontWeight: 500, margin: '0 0 32px',
        }}>
          Gestion Pâtisserie
        </p>

        <form onSubmit={handleSubmit}>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Mot de passe"
            autoFocus
            style={{
              width: '100%', padding: '14px 18px',
              border: error ? '2px solid #dc3545' : '2px solid #e8e0d4',
              borderRadius: 12, fontSize: '1rem',
              fontFamily: "'DM Sans', sans-serif",
              outline: 'none', transition: 'border-color 0.2s',
              boxSizing: 'border-box',
            }}
            onFocus={e => { if (!error) e.target.style.borderColor = '#c4956a' }}
            onBlur={e => { if (!error) e.target.style.borderColor = '#e8e0d4' }}
          />

          {error && (
            <p style={{ color: '#dc3545', fontSize: '0.82rem', margin: '10px 0 0' }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !password}
            style={{
              width: '100%', padding: '14px',
              background: loading ? '#a08060' : '#3d2b1f',
              color: '#f5f0e8', border: 'none',
              borderRadius: 12, fontSize: '0.95rem',
              fontWeight: 600, cursor: loading ? 'wait' : 'pointer',
              fontFamily: "'DM Sans', sans-serif",
              marginTop: 16, transition: 'background 0.2s',
              opacity: !password ? 0.5 : 1,
            }}
          >
            {loading ? 'Connexion...' : 'Entrer'}
          </button>
        </form>
      </div>
    </div>
  )
}
