'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getProductoForSelect, searchProductosForSelect } from '@/lib/actions/productos-search'
import {
  formatProductoSelectLabel,
  type ProductoSelectOption,
} from '@/lib/producto-select-types'
import { cn } from '@/lib/utils'
import { Loader2, Search, X } from 'lucide-react'

const MIN_QUERY_LEN = 2

type Props = {
  value: string
  onValueChange: (id: string, product: ProductoSelectOption | null) => void
  label?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  className?: string
}

export function ProductoSearchSelect({
  value,
  onValueChange,
  label,
  placeholder = 'Buscar por nombre, medida o código Softland…',
  required,
  disabled,
  className,
}: Props) {
  const listId = useId()
  const wrapRef = useRef<HTMLDivElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<ProductoSelectOption[]>([])
  const [selected, setSelected] = useState<ProductoSelectOption | null>(null)

  const syncSelection = useCallback(
    (product: ProductoSelectOption | null) => {
      setSelected(product)
      if (product) {
        setQuery(formatProductoSelectLabel(product))
      }
    },
    []
  )

  useEffect(() => {
    if (!value) {
      syncSelection(null)
      if (!open) setQuery('')
      return
    }
    if (selected?.id === value) return
    let cancelled = false
    void getProductoForSelect(value).then((p) => {
      if (!cancelled) syncSelection(p)
    })
    return () => {
      cancelled = true
    }
  }, [value, selected?.id, open, syncSelection])

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  function runSearch(term: string) {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    const t = term.trim()
    if (t.length < MIN_QUERY_LEN) {
      setResults([])
      setLoading(false)
      return
    }
    setLoading(true)
    debounceRef.current = setTimeout(() => {
      void searchProductosForSelect(t)
        .then((rows) => setResults(rows))
        .catch(() => setResults([]))
        .finally(() => setLoading(false))
    }, 280)
  }

  function handleInputChange(term: string) {
    setQuery(term)
    setOpen(true)
    if (selected && term !== formatProductoSelectLabel(selected)) {
      setSelected(null)
      onValueChange('', null)
    }
    runSearch(term)
  }

  function pick(product: ProductoSelectOption) {
    syncSelection(product)
    onValueChange(product.id, product)
    setOpen(false)
    setResults([])
  }

  function clear() {
    setQuery('')
    setSelected(null)
    setResults([])
    onValueChange('', null)
    setOpen(false)
  }

  const showList = open && !disabled
  const hint =
    query.trim().length < MIN_QUERY_LEN
      ? `Escriba al menos ${MIN_QUERY_LEN} caracteres para buscar entre todos los productos.`
      : loading
        ? 'Buscando…'
        : results.length === 0
          ? 'Sin coincidencias. Pruebe otro término.'
          : results.length >= 50
            ? 'Mostrando los primeros 50 resultados. Afine la búsqueda si no encuentra el producto.'
            : `${results.length} resultado(s).`

  return (
    <div ref={wrapRef} className={cn('relative space-y-1.5', className)}>
      {label ? <Label>{label}</Label> : null}
      <div className="relative pb-0">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 z-10 h-4 w-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => {
            setOpen(true)
            if (query.trim().length >= MIN_QUERY_LEN) runSearch(query)
          }}
          placeholder={placeholder}
          disabled={disabled}
          required={required && !value}
          autoComplete="off"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          className="pr-9 pl-8"
        />
        {(query || value) && !disabled ? (
          <button
            type="button"
            className="absolute right-2 top-2 rounded p-0.5 text-muted-foreground hover:text-foreground"
            onClick={clear}
            aria-label="Limpiar producto"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
        {loading ? (
          <Loader2 className="pointer-events-none absolute right-8 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />
        ) : null}
        {showList && query.trim().length >= MIN_QUERY_LEN && results.length > 0 ? (
          <ul
            id={listId}
            role="listbox"
            className="absolute left-0 right-0 top-full z-50 mt-1 max-h-56 overflow-auto rounded-md border border-border bg-popover py-1 text-popover-foreground shadow-md"
          >
            {results.map((p) => (
              <li key={p.id} role="option" aria-selected={value === p.id}>
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(p)}
                >
                  <span className="font-medium">{formatProductoSelectLabel(p)}</span>
                  {p.subcategoriaNombre ? (
                    <span className="mt-0.5 block text-xs text-muted-foreground">{p.subcategoriaNombre}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  )
}
