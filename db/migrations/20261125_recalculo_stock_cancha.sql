-- Recalcula stock_cancha_diario desde las tablas de origen (2026-11-25). Idempotente.
--
-- Motivo: en producción se borraron recepciones de prueba directamente en la base (sin pasar por la
-- aplicación), por lo que stock_cancha_diario quedó con m³ de recepciones que ya no existen
-- (p. ej. 2026-11-24: 0,268 m³ de la recepción ID 7).
--
-- Replica exactamente rebuildStockCanchaSnapshots() de lib/server/stock-cancha.ts:
--   m3_recepcion       = suma de recepcion_detalles.mts3 (aceptados, sin rechazo) por fecha de recepción
--   m3_descortezado    = suma de descortezado.mts3 por fecha
--   m3_aserrio_consumo = suma de aserrio.mts3 con tipo_registro = 'consumo' por fecha
--   m3_stock_cancha    = m3_recepcion - m3_descortezado
--   Solo se guardan días con algún movimiento; valores redondeados a 3 decimales.
-- A diferencia de la función de la app, corre en una transacción: si algo falla, no se pierde nada.

BEGIN;

DELETE FROM public.stock_cancha_diario;

INSERT INTO public.stock_cancha_diario
  (fecha, m3_recepcion, m3_descortezado, m3_aserrio_consumo, m3_stock_cancha, updated_at)
SELECT
  fecha,
  round(sum(m3_recepcion), 3),
  round(sum(m3_descortezado), 3),
  round(sum(m3_aserrio_consumo), 3),
  round(sum(m3_recepcion) - sum(m3_descortezado), 3),
  now()
FROM (
  SELECT r.fecha, d.mts3 AS m3_recepcion, 0::numeric AS m3_descortezado, 0::numeric AS m3_aserrio_consumo
  FROM public.recepciones r
  JOIN public.recepcion_detalles d ON d.recepcion_id = r.id
  UNION ALL
  SELECT fecha, 0, mts3, 0 FROM public.descortezado
  UNION ALL
  SELECT fecha, 0, 0, mts3 FROM public.aserrio WHERE tipo_registro = 'consumo'
) mov
GROUP BY fecha
HAVING sum(m3_recepcion) <> 0 OR sum(m3_descortezado) <> 0 OR sum(m3_aserrio_consumo) <> 0;

COMMIT;

-- Verificación: SELECT fecha, m3_recepcion, m3_descortezado, m3_aserrio_consumo, m3_stock_cancha
--               FROM stock_cancha_diario ORDER BY fecha;
