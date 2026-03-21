'use client'

import { useState, useEffect } from 'react'
import Sidebar from './Sidebar'
import NotificationManager from './NotificationManager'

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar />
      <main style={{
        flex: 1,
        marginLeft: isMobile ? 0 : 250,
        paddingTop: isMobile ? 72 : 28,
        paddingLeft: isMobile ? 16 : 36,
        paddingRight: isMobile ? 16 : 36,
        paddingBottom: 28,
        minHeight: '100vh',
        width: '100%',
        overflow: 'hidden',
      }}>
        {children}
      </main>
      <NotificationManager />
    </div>
  )
}
