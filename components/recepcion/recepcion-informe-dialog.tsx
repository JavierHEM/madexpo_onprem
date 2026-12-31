'use client'

import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { RecepcionRow } from '@/lib/recepcion-types'
import { formatDateCL } from '@/lib/date'
import { fmtEntero } from '@/lib/formato'
import { fmtM3Truncado as fmtM3Jas, truncar3, sumarTruncados3 } from '@/lib/truncar'
import {
  EMPRESA_COLOR_PRIMARIO,
  EMPRESA_COLOR_SUAVE,
  EMPRESA_LOGO_ASPECT,
  EMPRESA_LOGO_URL,
  empresaLineas,
} from '@/lib/empresa'
import { toast } from 'sonner'
import { Download, Printer } from 'lucide-react'

/** Diámetro tal cual, sin comillas de pulgadas. */
function fmtDiametro(m: string) {
  return String(m).replace(/"/g, '').trim()
}

/** 3.2 -> "3.2" (sin ceros sobrantes, punto decimal). */
function fmtLargo(n: number) {
  return String(Number(n.toFixed(2)))
}

const VERDE = EMPRESA_COLOR_PRIMARIO
const GRIS = '#d4d4d4'

function pad6(n: number) {
  return String(n).padStart(6, '0')
}

function fmtEmitido(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function PanelTitulo({ children }: { children: ReactNode }) {
  return (
    <p
      className="mb-1 text-[8pt] font-bold uppercase tracking-wider"
      style={{ color: VERDE }}
    >
      {children}
    </p>
  )
}

function Pares({ items }: { items: [string, string][] }) {
  return (
    <table className="w-full border-collapse text-[9pt]">
      <tbody>
        {items.map(([k, v]) => (
          <tr key={k} className="align-top">
            <td
              className="w-[38%] border-b py-[3px] pr-2 text-[8pt] text-[#555]"
              style={{ borderColor: GRIS }}
            >
              {k}
            </td>
            <td
              className="border-b py-[3px] font-semibold text-black"
              style={{ borderColor: GRIS }}
            >
              {v || '—'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Resumen({ label, value, destacado = false }: { label: string; value: string; destacado?: boolean }) {
  return (
    <div
      className={`px-3 py-2 text-center ${destacado ? 'border-2' : 'border'}`}
      style={{
        borderColor: destacado ? VERDE : GRIS,
        backgroundColor: destacado ? EMPRESA_COLOR_SUAVE : undefined,
      }}
    >
      <p className="text-[15pt] font-bold leading-tight tabular-nums text-black">{value}</p>
      <p className="mt-0.5 text-[7pt] uppercase tracking-wide text-[#555]">{label}</p>
    </div>
  )
}

export function RecepcionInformeDialog({
  open,
  onOpenChange,
  row,
  largoNominal = 3.2,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  row: RecepcionRow | null
  /** Largo nominal de trozo en metros (config de recepción). */
  largoNominal?: number
}) {
  const logoRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    const onBeforePrint = () => document.body.classList.add('printing-recepcion-informe')
    const onAfterPrint = () => document.body.classList.remove('printing-recepcion-informe')
    window.addEventListener('beforeprint', onBeforePrint)
    window.addEventListener('afterprint', onAfterPrint)
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint)
      window.removeEventListener('afterprint', onAfterPrint)
      document.body.classList.remove('printing-recepcion-informe')
    }
  }, [])

  const totales = useMemo(() => {
    if (!row) return { cant: 0, cantRej: 0, m3: 0, m3Rej: 0 }
    let cant = 0
    let cantRej = 0
    for (const d of row.detalles) {
      cant += d.cantidad
      cantRej += d.cantidadRechazo
    }
    // Totales = suma de las filas ya truncadas a 3 decimales.
    return {
      cant,
      cantRej,
      m3: sumarTruncados3(row.detalles.map((d) => d.mts3)),
      m3Rej: sumarTruncados3(row.detalles.map((d) => d.mts3Rechazo)),
    }
  }, [row])

  const emitido = fmtEmitido(new Date())

  if (!row) return null

  // Título fijo según formato Madexpo. El texto libre "Tipo de madera" de la guía se muestra
  // solo en el panel de datos (antes se usaba aquí y salía, p. ej., "CERTIFICADA").
  const tituloTrozos = `RECEPCIÓN DE TROZOS PINO INSIGNE ${fmtLargo(largoNominal)} MTS`
  const lineasEmpresa = empresaLineas()

  const imprimir = async () => {
    const img = logoRef.current
    if (img && !img.complete) {
      await new Promise<void>((resolve) => {
        img.addEventListener('load', () => resolve(), { once: true })
        img.addEventListener('error', () => resolve(), { once: true })
        window.setTimeout(resolve, 2000)
      })
    }
    document.body.classList.add('printing-recepcion-informe')
    window.print()
    window.setTimeout(() => document.body.classList.remove('printing-recepcion-informe'), 500)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="recepcion-informe-dialog max-h-[94vh] overflow-y-auto bg-neutral-200 sm:max-w-[860px] print:max-h-none print:overflow-visible print:border-0 print:bg-white print:shadow-none">
        <DialogHeader className="print:hidden">
          <DialogTitle>Informe de recepción — Guía N° {row.numeroGuia}</DialogTitle>
        </DialogHeader>

        <article
          className="recepcion-informe-sheet mx-auto w-full max-w-[794px] bg-white px-[12mm] py-[10mm] text-black shadow-lg [color-scheme:light] [print-color-adjust:exact] [-webkit-print-color-adjust:exact] print:max-w-none print:shadow-none"
          data-recepcion-informe-print
        >
          {/* 1. Encabezado */}
          <header className="flex items-stretch justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={logoRef}
                src={EMPRESA_LOGO_URL}
                alt="Madexpo"
                className="h-[16mm] w-auto shrink-0"
                style={{ aspectRatio: EMPRESA_LOGO_ASPECT }}
              />
              <div className="text-[8pt] leading-snug text-[#333]">
                {lineasEmpresa.map((l, i) => (
                  <p key={l} className={i === 0 ? 'text-[9pt] font-bold text-black' : undefined}>
                    {l}
                  </p>
                ))}
              </div>
            </div>
            <div
              className="flex w-[52mm] shrink-0 flex-col items-center justify-center border-[1.5px] px-2 py-1.5 text-center"
              style={{ borderColor: VERDE, color: VERDE }}
            >
              <p className="text-[9pt] font-bold tracking-wide">RECEPCIÓN DE TROZOS</p>
              <p className="my-0.5 text-[14pt] font-extrabold leading-tight tabular-nums">
                N° {pad6(row.id)}
              </p>
              <p className="text-[9pt] font-semibold">Guía N° {row.numeroGuia}</p>
            </div>
          </header>

          {/* 2. Banda de título */}
          <div
            className="mt-4 border-l-[5px] px-3 py-2 text-[11pt] font-bold uppercase tracking-wide text-black"
            style={{ borderColor: VERDE, backgroundColor: EMPRESA_COLOR_SUAVE }}
          >
            {tituloTrozos}
          </div>

          {/* 3. Paneles */}
          <section className="mt-4 grid grid-cols-2 gap-6">
            <div>
              <PanelTitulo>Datos de la recepción</PanelTitulo>
              <Pares
                items={[
                  ['Fecha recepción', formatDateCL(row.fecha)],
                  ['N° Guía', row.numeroGuia],
                  ['Patente', row.patente ?? '—'],
                  ['Chofer', row.chofer ?? '—'],
                  ['Tipo de madera', row.tipoMadera ?? '—'],
                ]}
              />
            </div>
            <div>
              <PanelTitulo>Origen de la madera</PanelTitulo>
              <Pares
                items={[
                  ['Proveedor', row.proveedor?.nombre ?? '—'],
                  ...(row.proveedor?.rut
                    ? ([['RUT proveedor', row.proveedor.rut]] as [string, string][])
                    : []),
                  ['Predio', row.predio?.nombre ?? '—'],
                  ['Rol del predio', row.predioRol ?? '—'],
                  ['Certificación', row.predioCertificacion ?? '—'],
                ]}
              />
            </div>
          </section>

          {/* 4. Detalle */}
          <section className="mt-5">
            <PanelTitulo>Detalle por diámetro</PanelTitulo>
            <table className="w-full border-collapse text-[9pt] tabular-nums">
              <thead>
                <tr className="text-white" style={{ backgroundColor: VERDE }}>
                  <th className="px-2 py-1.5 text-left text-[8pt] font-semibold">Diámetro</th>
                  <th className="px-2 py-1.5 text-right text-[8pt] font-semibold">Cant.</th>
                  <th className="px-2 py-1.5 text-right text-[8pt] font-semibold">M³ JAS</th>
                  <th className="px-2 py-1.5 text-right text-[8pt] font-semibold">Rech.</th>
                  <th className="px-2 py-1.5 text-right text-[8pt] font-semibold">M³ rech.</th>
                  <th className="px-2 py-1.5 text-right text-[8pt] font-semibold">Cant. total</th>
                  <th className="px-2 py-1.5 text-right text-[8pt] font-semibold">M³ total</th>
                </tr>
              </thead>
              <tbody>
                {row.detalles.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-2 py-3 text-center text-[#555]">
                      Sin líneas de detalle registradas.
                    </td>
                  </tr>
                ) : (
                  row.detalles.map((d, i) => (
                    <tr
                      key={`${row.id}-${i}`}
                      className="border-b text-black"
                      style={{
                        borderColor: GRIS,
                        backgroundColor: i % 2 === 1 ? '#F6F9F7' : '#fff',
                      }}
                    >
                      <td className="px-2 py-1">{fmtDiametro(d.medida)}</td>
                      <td className="px-2 py-1 text-right">{fmtEntero(d.cantidad)}</td>
                      <td className="px-2 py-1 text-right">
                        {fmtM3Jas(d.mts3)}
                      </td>
                      <td className="px-2 py-1 text-right">{fmtEntero(d.cantidadRechazo)}</td>
                      <td className="px-2 py-1 text-right">
                        {fmtM3Jas(d.mts3Rechazo)}
                      </td>
                      <td className="px-2 py-1 text-right font-semibold">{fmtEntero(d.cantidad + d.cantidadRechazo)}</td>
                      <td className="px-2 py-1 text-right font-semibold">
                        {fmtM3Jas(truncar3(d.mts3) + truncar3(d.mts3Rechazo))}
                      </td>
                    </tr>
                  ))
                )}
                {row.detalles.length > 0 && (
                  <tr
                    className="font-bold text-black"
                    style={{ borderTop: `3px double ${VERDE}`, backgroundColor: EMPRESA_COLOR_SUAVE }}
                  >
                    <td className="px-2 py-1.5 text-right uppercase">
                      Totales
                    </td>
                    <td className="px-2 py-1.5 text-right">{fmtEntero(totales.cant)}</td>
                    <td className="px-2 py-1.5 text-right">{fmtM3Jas(totales.m3)}</td>
                    <td className="px-2 py-1.5 text-right">{fmtEntero(totales.cantRej)}</td>
                    <td className="px-2 py-1.5 text-right">{fmtM3Jas(totales.m3Rej)}</td>
                    <td className="px-2 py-1.5 text-right">{fmtEntero(totales.cant + totales.cantRej)}</td>
                    <td className="px-2 py-1.5 text-right">{fmtM3Jas(totales.m3 + totales.m3Rej)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>

          {/* 5. Resumen */}
          <section className="mt-5 grid grid-cols-3 gap-3">
            <Resumen label="Piezas aceptadas" value={fmtEntero(totales.cant)} />
            <Resumen label="Piezas rechazadas" value={fmtEntero(totales.cantRej)} />
            <Resumen label="Total piezas recepcionadas" value={fmtEntero(totales.cant + totales.cantRej)} destacado />
            <Resumen label="M³ JAS aceptados" value={fmtM3Jas(totales.m3)} />
            <Resumen label="M³ JAS rechazados" value={fmtM3Jas(totales.m3Rej)} />
            <Resumen
              label="Total M³ JAS recepcionados"
              value={fmtM3Jas(totales.m3 + totales.m3Rej)}
              destacado
            />
          </section>

          {/* 6. Observaciones */}
          {row.observaciones?.trim() ? (
            <section className="mt-4 border px-3 py-2" style={{ borderColor: GRIS }}>
              <PanelTitulo>Observaciones</PanelTitulo>
              <p className="whitespace-pre-wrap text-[9pt] text-black">{row.observaciones}</p>
            </section>
          ) : null}

          {/* 7. Firmas */}
          <section className="mt-16 grid grid-cols-2 gap-16">
            <div className="border-t border-black pt-1 text-center text-[8pt] text-[#333]">
              Recepcionado por (Madexpo)
            </div>
            <div className="border-t border-black pt-1 text-center text-[8pt] text-[#333]">
              {row.chofer?.trim() ? `Conductor: ${row.chofer.trim()}` : 'Conductor'}
            </div>
          </section>

          {/* 8. Pie */}
          <footer
            className="mt-6 border-t pt-2 text-center text-[7pt] text-[#777]"
            style={{ borderColor: GRIS }}
          >
            Documento generado por SIGO Madexpo · Emitido {emitido} hora Chile · Uso interno
          </footer>
        </article>

        <div className="flex flex-wrap justify-end gap-2 print:hidden">
          <Button type="button" variant="outline" onClick={async () => {
              try {
                const { exportRecepcionInformeExcel } = await import('@/lib/recepcion-export')
                exportRecepcionInformeExcel(row)
              } catch {
                toast.error('No se pudo generar el archivo de exportación')
              }
            }}
          >
            <Download className="mr-2 h-4 w-4" />
            Descargar Excel
          </Button>
          <Button
            type="button"
            onClick={() => void imprimir()}
          >
            <Printer className="mr-2 h-4 w-4" />
            Imprimir
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
