'use client'

import { usePathname } from 'next/navigation'
import MainLayout from './MainLayout'

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  // Login page has no sidebar/layout
  if (pathname === '/login') {
    return <>{children}</>
  }

  return <MainLayout>{children}</MainLayout>
}
