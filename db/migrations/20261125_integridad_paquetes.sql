-- Integridad de paquetes de producción (2026-11-25). Idempotente.
-- 1) Unicidad de codigo_qr en reaserrio_paquetes (aserrio_paquetes y remanufactura_paquetes ya la tienen).
-- 2) Corrección de la hora de paquetes: antes se guardaba la hora en UTC (Node en America/Santiago + Prisma TIME),
--    por lo que la etiqueta mostraba +3/+4 h. A partir de este cambio la columna `hora` guarda la hora de pared de Chile.
--
-- El UPDATE solo toca filas donde `hora` es exactamente la hora UTC de `created_at` (truncada a minuto),
-- que es la firma del bug. Tras corregir, hora != created_at (difiere 3-4 h), por lo que re-ejecutar no resta horas otra vez.
-- Filas cuya hora no coincide con created_at (p. ej. datos de prueba antiguos) NO se modifican.

BEGIN;

-- 1) Unicidad
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM reaserrio_paquetes GROUP BY codigo_qr HAVING COUNT(*) > 1) THEN
    RAISE EXCEPTION 'reaserrio_paquetes tiene codigo_qr duplicados; resolver antes de crear el índice único';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS reaserrio_paquetes_codigo_qr_key
  ON public.reaserrio_paquetes (codigo_qr);

-- 2) Corrección de hora (created_at está en UTC; se convierte a hora de pared de Santiago)
UPDATE public.remanufactura_paquetes
   SET hora = ((created_at AT TIME ZONE 'UTC') AT TIME ZONE 'America/Santiago')::time(0)
 WHERE hora IS NOT NULL
   AND hora = date_trunc('minute', created_at)::time(0);

UPDATE public.aserrio_paquetes
   SET hora = ((created_at AT TIME ZONE 'UTC') AT TIME ZONE 'America/Santiago')::time(0)
 WHERE hora IS NOT NULL
   AND hora = date_trunc('minute', created_at)::time(0);

UPDATE public.reaserrio_paquetes
   SET hora = ((created_at AT TIME ZONE 'UTC') AT TIME ZONE 'America/Santiago')::time(0)
 WHERE hora IS NOT NULL
   AND hora = date_trunc('minute', created_at)::time(0);

COMMIT;
