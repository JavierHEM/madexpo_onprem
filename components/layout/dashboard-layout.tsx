'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { ConfirmProvider } from '@/components/confirm/confirm-provider'
import { DashboardHeader } from './dashboard-header'
import { DashboardSidebar } from './dashboard-sidebar'
import { ReadOnlyBanner } from './read-only-banner'

export function DashboardLayoutShell({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const pathname = usePathname()

  // En móvil el menú se cierra al navegar, para que no quede tapando la página
  useEffect(() => {
    setSidebarOpen(false)
  }, [pathname])

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) setSidebarOpen(false)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return (
    <ConfirmProvider>
    <div className="flex min-h-screen">
      <DashboardSidebar
        className={sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      />

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-foreground/25 backdrop-blur-[2px] md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col md:ml-64 transition-all duration-300">
        <DashboardHeader onMenuClick={() => setSidebarOpen((o) => !o)} />
        <main className="flex-1 overflow-x-hidden p-6">
          <ReadOnlyBanner />
          {children}
        </main>
      </div>
    </div>
    </ConfirmProvider>
  )
}
