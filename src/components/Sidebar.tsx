'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const now = new Date()
const currentMonth = now.getMonth() + 1
const currentYear = now.getFullYear()

const navItems = [
  { href: '/', label: 'Dashboard Annuel', icon: '🏠' },
  { href: '/calendar', label: 'Calendrier', icon: '📆' },
  { href: `/month/${currentYear}/${currentMonth}`, label: 'Mois en cours', icon: '📅' },
  { href: '/clients', label: 'Clients', icon: '👥' },
  { href: '/distribution', label: 'Répartition argent', icon: '💰' },
  { href: '/analytics/margins', label: 'Marges & Rentabilité', icon: '📊' },
  { href: '/shopping-list', label: 'Liste de courses', icon: '🛒' },
  { href: '/settings', label: 'Paramètres', icon: '⚙️' },
]

export default function Sidebar() {
  const pathname = usePathname()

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
        <h1 style={{
          fontSize: '1.5rem',
          margin: 0,
          color: '#f5f0e8',
          fontFamily: "'Playfair Display', serif",
          letterSpacing: '0.5px',
        }}>
          SinkemLab
        </h1>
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
