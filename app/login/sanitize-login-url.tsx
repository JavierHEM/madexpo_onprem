'use client'

import { useEffect } from 'react'

const SENSITIVE_PARAMS = ['password', 'rut', 'csrfToken', 'callbackUrl']

/**
 * Si el navegador llegó a /login con credenciales en la query (p. ej. form GET),
 * las elimina del historial sin recargar la página.
 */
export function SanitizeLoginUrl() {
  useEffect(() => {
    const url = new URL(window.location.href)
    let dirty = false
    for (const key of SENSITIVE_PARAMS) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key)
        dirty = true
      }
    }
    if (dirty) {
      const clean = url.pathname + (url.search || '')
      window.history.replaceState(null, '', clean)
    }
  }, [])

  return null
}
