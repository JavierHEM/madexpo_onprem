'use client'

import { useEffect } from 'react'

const SENSITIVE_PARAMS = ['password', 'rut', 'csrfToken']

/**
 * Si el navegador llegó a /login con credenciales en la query (p. ej. form GET),
 * las elimina del historial sin recargar la página.
 * `callbackUrl` se conserva en un hidden input del formulario antes de limpiar la URL.
 */
export function SanitizeLoginUrl({ callbackUrl }: { callbackUrl?: string }) {
  useEffect(() => {
    const url = new URL(window.location.href)
    let dirty = false
    for (const key of SENSITIVE_PARAMS) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key)
        dirty = true
      }
    }
    if (url.searchParams.has('callbackUrl')) {
      url.searchParams.delete('callbackUrl')
      dirty = true
    }
    if (dirty) {
      const clean = url.pathname + (url.search || '')
      window.history.replaceState(null, '', clean)
    }
  }, [callbackUrl])

  return null
}
