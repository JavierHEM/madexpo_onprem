'use client'

import { useEffect, useState } from 'react'
import { DashboardHeader } from './dashboard-header'
import { DashboardSidebar } from './dashboard-sidebar'

export function DashboardLayoutShell({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) setSidebarOpen(false)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return (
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

      <div className="flex flex-1 flex-col md:ml-64 transition-all duration-300">
        <DashboardHeader onMenuClick={() => setSidebarOpen((o) => !o)} />
        <main className="flex-1 overflow-x-hidden p-6">{children}</main>
      </div>
    </div>
  )
}
