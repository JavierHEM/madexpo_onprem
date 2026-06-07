import { ConsultaQrClient } from './consulta-qr-client'

export default function ConsultaQrPage() {
  return (
    <div className="space-y-6">
      <header className="print:hidden">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Consulta QR</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          Trazabilidad de paquetes: busque por código QR o etiqueta, revise el historial de movimientos e imprima la
          ficha o la etiqueta del paquete.
        </p>
      </header>
      <ConsultaQrClient />
    </div>
  )
}
