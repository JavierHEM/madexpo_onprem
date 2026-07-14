'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { ChevronsUpDown, X } from 'lucide-react'

export type ComboboxOption = { value: string; label: string }

type Props = {
  options: ComboboxOption[]
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  emptyText?: string
  disabled?: boolean
  required?: boolean
  className?: string
  id?: string
}

export function SearchableCombobox({
  options,
  value,
  onValueChange,
  placeholder = 'Buscar…',
  emptyText = 'Sin resultados',
  disabled,
  required,
  className,
  id,
}: Props) {
  const listId = useId()
  const wrapRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value]
  )

  useEffect(() => {
    if (!open) {
      setQuery(selected?.label ?? '')
    }
  }, [open, selected])

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q || (selected && query === selected.label)) return options
    return options.filter((o) => o.label.toLowerCase().includes(q))
  }, [options, query, selected])

  function select(opt: ComboboxOption) {
    onValueChange(opt.value)
    setQuery(opt.label)
    setOpen(false)
  }

  function clear() {
    onValueChange('')
    setQuery('')
    setOpen(true)
  }

  return (
    <div ref={wrapRef} className={cn('relative', className)}>
      <div className="relative">
        <Input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          autoComplete="off"
          disabled={disabled}
          required={required && !value}
          placeholder={placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
            if (selected && e.target.value !== selected.label) {
              onValueChange('')
            }
          }}
          onFocus={() => setOpen(true)}
          className="pr-16"
        />
        <div className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
          {value ? (
            <button
              type="button"
              tabIndex={-1}
              className="rounded p-1 text-muted-foreground hover:text-foreground"
              onClick={clear}
              aria-label="Limpiar"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
          <button
            type="button"
            tabIndex={-1}
            className="rounded p-1 text-muted-foreground hover:text-foreground"
            onClick={() => setOpen((v) => !v)}
            aria-label="Abrir lista"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-50 mt-1 max-h-48 w-full overflow-auto rounded-md border border-border bg-popover py-1 text-sm shadow-md"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-2 text-muted-foreground">{emptyText}</li>
          ) : (
            filtered.map((opt) => (
              <li key={opt.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={opt.value === value}
                  className={cn(
                    'flex w-full px-3 py-2 text-left hover:bg-accent',
                    opt.value === value && 'bg-accent/60'
                  )}
                  onClick={() => select(opt)}
                >
                  {opt.label}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  )
}
