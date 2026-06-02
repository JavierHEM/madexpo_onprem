export type SalidaListRow = {
  id: string
  numeroDocumento: string
  fechaHora: string
  cliente: string
  tipoSalida: string
  estado: string
  lineasCount: number
}

export type SalidasListKpis = {
  total: number
  borradores: number
  confirmadas: number
  anuladas: number
  lineasTotales: number
}
