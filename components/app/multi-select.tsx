'use client'

import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

export type MultiSelectOption = {
  value: string
  label: string
  /** Agrupa las opciones bajo un subtítulo (p. ej. el sector de la máquina). */
  grupo?: string
}

interface MultiSelectProps {
  id: string
  options: MultiSelectOption[]
  /** Vacío = todas. */
  selected: string[]
  onChange: (values: string[]) => void
  /** Texto cuando no hay selección, p. ej. "Todas las máquinas". */
  todasLabel: string
  /** Sustantivo en plural para "3 máquinas". */
  plural: string
  className?: string
}

/** Filtro de selección múltiple: una, varias o todas las opciones (sin selección = todas). */
export function MultiSelect({ id, options, selected, onChange, todasLabel, plural, className }: MultiSelectProps) {
  const seleccion = new Set(selected)
  const texto =
    selected.length === 0
      ? todasLabel
      : selected.length === 1
        ? (options.find((o) => o.value === selected[0])?.label ?? `1 ${plural}`)
        : `${selected.length} ${plural}`

  function alternar(value: string, marcado: boolean) {
    const next = new Set(seleccion)
    if (marcado) next.add(value)
    else next.delete(value)
    // Si quedan todas marcadas, equivale a "todas".
    onChange(next.size === options.length ? [] : options.filter((o) => next.has(o.value)).map((o) => o.value))
  }

  const grupos: { grupo: string | undefined; items: MultiSelectOption[] }[] = []
  for (const o of options) {
    const ultimo = grupos[grupos.length - 1]
    if (ultimo && ultimo.grupo === o.grupo) ultimo.items.push(o)
    else grupos.push({ grupo: o.grupo, items: [o] })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          className={cn('flex h-10 w-full justify-between px-3 font-normal sm:w-64', className)}
        >
          <span className="truncate">{texto}</span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 w-64 overflow-y-auto">
        <DropdownMenuCheckboxItem
          checked={selected.length === 0}
          onCheckedChange={() => onChange([])}
          onSelect={(e) => e.preventDefault()}
        >
          {todasLabel}
        </DropdownMenuCheckboxItem>
        {grupos.map((g, i) => (
          <div key={`${g.grupo ?? ''}-${i}`}>
            <DropdownMenuSeparator />
            {g.grupo ? (
              <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">{g.grupo}</DropdownMenuLabel>
            ) : null}
            {g.items.map((o) => (
              <DropdownMenuCheckboxItem
                key={o.value}
                checked={seleccion.has(o.value)}
                onCheckedChange={(v) => alternar(o.value, v === true)}
                onSelect={(e) => e.preventDefault()}
              >
                {o.label}
              </DropdownMenuCheckboxItem>
            ))}
          </div>
        ))}
        {options.length === 0 ? (
          <p className="px-2 py-1.5 text-sm text-muted-foreground">Sin opciones.</p>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
