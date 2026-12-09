import { PageHeader } from '@/components/app'
import { ConsultaQrClient } from './consulta-qr-client'

export default function ConsultaQrPage() {
  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title="Consulta QR"
          description="Trazabilidad de paquetes: busque por código QR o etiqueta, revise el historial de movimientos e imprima la ficha o la etiqueta del paquete."
        />
      </div>
      <ConsultaQrClient />
    </div>
  )
}
