'use client'

import { useEffect, useState, useCallback } from 'react'

export default function NotificationManager() {
  const [permission, setPermission] = useState<NotificationPermission>('default')
  const [showBanner, setShowBanner] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    setPermission(Notification.permission)

    // Show banner if not yet decided
    if (Notification.permission === 'default') {
      // Delay showing banner to not be intrusive
      const timer = setTimeout(() => setShowBanner(true), 3000)
      return () => clearTimeout(timer)
    }

    // If granted, start periodic check
    if (Notification.permission === 'granted') {
      startPeriodicCheck()
    }
  }, [])

  const startPeriodicCheck = useCallback(() => {
    // Check every 30 minutes
    const check = () => {
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'CHECK_REMINDERS' })
      }
    }

    // Initial check after 5s
    setTimeout(check, 5000)
    // Then every 30 min
    const interval = setInterval(check, 30 * 60 * 1000)
    return () => clearInterval(interval)
  }, [])

  const requestPermission = async () => {
    try {
      const result = await Notification.requestPermission()
      setPermission(result)
      setShowBanner(false)

      if (result === 'granted') {
        // Show a test notification
        new Notification('🎂 SinkemLab', {
          body: 'Les notifications sont activées ! Tu recevras les relances automatiquement.',
          icon: '/icon-192.png',
        })
        startPeriodicCheck()
      }
    } catch {
      setShowBanner(false)
    }
  }

  const dismissBanner = () => {
    setShowBanner(false)
  }

  if (!showBanner || permission !== 'default') return null

  return (
    <div style={{
      position: 'fixed', bottom: 20, left: '50%', transform: 'translateX(-50%)',
      zIndex: 9999, maxWidth: 420, width: 'calc(100% - 32px)',
      padding: '14px 18px', borderRadius: 14,
      background: 'linear-gradient(135deg, #3d2b1f, #5a3d2b)',
      color: '#fff', boxShadow: '0 8px 30px rgba(0,0,0,0.25)',
      fontFamily: "'DM Sans', sans-serif",
      animation: 'slideUp 0.4s ease-out',
    }}>
      <style>{`
        @keyframes slideUp {
          from { transform: translateX(-50%) translateY(100px); opacity: 0; }
          to { transform: translateX(-50%) translateY(0); opacity: 1; }
        }
      `}</style>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <span style={{ fontSize: '1.5rem', lineHeight: 1 }}>🔔</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: '0.88rem', marginBottom: 4 }}>
            Activer les notifications ?
          </div>
          <div style={{ fontSize: '0.78rem', opacity: 0.85, lineHeight: 1.4, marginBottom: 10 }}>
            Reçois les rappels automatiquement : goûts en attente, infos récupération...
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={requestPermission}
              style={{
                padding: '6px 16px', borderRadius: 8, border: 'none',
                background: '#c4956a', color: '#fff', fontWeight: 600,
                fontSize: '0.82rem', cursor: 'pointer',
                fontFamily: "'DM Sans', sans-serif",
              }}
            >
              Activer
            </button>
            <button
              onClick={dismissBanner}
              style={{
                padding: '6px 16px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.3)',
                background: 'transparent', color: '#fff', fontSize: '0.82rem',
                cursor: 'pointer', fontFamily: "'DM Sans', sans-serif",
              }}
            >
              Plus tard
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
