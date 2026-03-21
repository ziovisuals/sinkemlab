'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect } from 'react'

const now = new Date()
const currentMonth = now.getMonth() + 1
const currentYear = now.getFullYear()

const navItems = [
  { href: '/', label: 'Dashboard', icon: '🏠' },
  { href: '/bilan', label: 'Bilan Annuel', icon: '📈' },
  { href: '/calendar', label: 'Calendrier', icon: '📆' },
  { href: `/month/${currentYear}/${currentMonth}`, label: 'Mois en cours', icon: '📋' },
  { href: '/clients', label: 'Clients', icon: '👥' },
  { href: '/distribution', label: 'Répartition argent', icon: '💰' },
  { href: '/analytics/margins', label: 'Marges & Rentabilité', icon: '📊' },
  { href: '/shopping-list', label: 'Liste de courses', icon: '🛒' },
  { href: '/settings', label: 'Paramètres', icon: '⚙️' },
]

export default function Sidebar() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  // Close menu on navigation
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  // Prevent body scroll when menu open on mobile
  useEffect(() => {
    if (open && isMobile) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [open, isMobile])

  if (!isMobile) {
    // Desktop: fixed sidebar as before
    return (
      <aside style={{
        width: 250,
        position: 'fixed',
        top: 0,
        left: 0,
        height: '100vh',
        background: '#3d2b1f',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 30,
      }}>
        <div style={{
          padding: '28px 24px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}>
          <Link href="/" style={{ textDecoration: 'none' }}>
            <h1 style={{
              fontSize: '1.5rem',
              margin: 0,
              color: '#f5f0e8',
              fontFamily: "'Playfair Display', serif",
              letterSpacing: '0.5px',
              cursor: 'pointer',
            }}>
              SinkemLab
            </h1>
          </Link>
          <p style={{
            margin: '6px 0 0',
            fontSize: '0.7rem',
            color: '#c4956a',
            letterSpacing: '2px',
            textTransform: 'uppercase',
            fontWeight: 500,
          }}>
            Gestion Pâtisserie
          </p>
        </div>

        <nav style={{ flex: 1, padding: '16px 0' }}>
          {navItems.map((item) => {
            const isActive = pathname === item.href ||
              (item.href !== '/' && pathname.startsWith(item.href))

            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '12px 24px',
                  fontSize: '0.88rem',
                  color: isActive ? '#f5f0e8' : 'rgba(245,240,232,0.5)',
                  textDecoration: 'none',
                  background: isActive ? 'rgba(196,149,106,0.15)' : 'transparent',
                  borderLeft: isActive ? '3px solid #c4956a' : '3px solid transparent',
                  transition: 'all 0.2s',
                }}
              >
                <span style={{ fontSize: '1.1rem' }}>{item.icon}</span>
                <span style={{ fontWeight: isActive ? 600 : 400 }}>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        <div style={{
          padding: '16px 24px',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          fontSize: '0.7rem',
          color: 'rgba(245,240,232,0.3)',
        }}>
          SinkemLab v1.0
        </div>
      </aside>
    )
  }

  // Mobile: hamburger + slide-over drawer
  return (
    <>
      {/* Top bar */}
      <header style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: 56,
        background: '#3d2b1f',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 16px',
        zIndex: 40,
      }}>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <h1 style={{
            fontSize: '1.15rem',
            margin: 0,
            color: '#f5f0e8',
            fontFamily: "'Playfair Display', serif",
            cursor: 'pointer',
          }}>
            SinkemLab
          </h1>
        </Link>
        <button
          onClick={() => setOpen(!open)}
          style={{
            background: 'none',
            border: 'none',
            color: '#f5f0e8',
            fontSize: '1.5rem',
            cursor: 'pointer',
            padding: '4px 8px',
            lineHeight: 1,
          }}
          aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
        >
          {open ? '✕' : '☰'}
        </button>
      </header>

      {/* Overlay */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(45,31,20,0.5)',
            backdropFilter: 'blur(4px)',
            zIndex: 41,
          }}
        />
      )}

      {/* Drawer */}
      <aside style={{
        position: 'fixed',
        top: 0,
        right: 0,
        width: '80vw',
        maxWidth: 300,
        height: '100vh',
        background: '#3d2b1f',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 42,
        transform: open ? 'translateX(0)' : 'translateX(100%)',
        transition: 'transform 0.3s ease',
      }}>
        <div style={{
          padding: '20px 20px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div>
            <h1 style={{
              fontSize: '1.3rem',
              margin: 0,
              color: '#f5f0e8',
              fontFamily: "'Playfair Display', serif",
            }}>
              SinkemLab
            </h1>
            <p style={{
              margin: '4px 0 0',
              fontSize: '0.65rem',
              color: '#c4956a',
              letterSpacing: '2px',
              textTransform: 'uppercase',
              fontWeight: 500,
            }}>
              Gestion Pâtisserie
            </p>
          </div>
          <button
            onClick={() => setOpen(false)}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(245,240,232,0.5)',
              fontSize: '1.3rem',
              cursor: 'pointer',
              padding: 4,
            }}
          >
            ✕
          </button>
        </div>

        <nav style={{ flex: 1, padding: '12px 0', overflowY: 'auto' }}>
          {navItems.map((item) => {
            const isActive = pathname === item.href ||
              (item.href !== '/' && pathname.startsWith(item.href))

            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '14px 20px',
                  fontSize: '0.92rem',
                  color: isActive ? '#f5f0e8' : 'rgba(245,240,232,0.55)',
                  textDecoration: 'none',
                  background: isActive ? 'rgba(196,149,106,0.15)' : 'transparent',
                  borderLeft: isActive ? '3px solid #c4956a' : '3px solid transparent',
                  transition: 'all 0.2s',
                }}
              >
                <span style={{ fontSize: '1.2rem' }}>{item.icon}</span>
                <span style={{ fontWeight: isActive ? 600 : 400 }}>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        <div style={{
          padding: '16px 20px',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          fontSize: '0.7rem',
          color: 'rgba(245,240,232,0.3)',
        }}>
          SinkemLab v1.0
        </div>
      </aside>
    </>
  )
}
