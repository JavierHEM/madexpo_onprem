-- Número de documento único para salidas (ej. SAL-2026-00001)

ALTER TABLE public.salida_documentos
  ADD COLUMN IF NOT EXISTS numero_documento VARCHAR(30);

-- Backfill documentos existentes (orden por id, secuencia por año de fecha_hora)
WITH ranked AS (
  SELECT
    id,
    to_char(fecha_hora AT TIME ZONE 'UTC', 'YYYY') AS yr,
    row_number() OVER (
      PARTITION BY to_char(fecha_hora AT TIME ZONE 'UTC', 'YYYY')
      ORDER BY id
    ) AS rn
  FROM public.salida_documentos
  WHERE numero_documento IS NULL OR trim(numero_documento) = ''
)
UPDATE public.salida_documentos d
SET numero_documento = 'SAL-' || ranked.yr || '-' || lpad(ranked.rn::text, 5, '0')
FROM ranked
WHERE d.id = ranked.id;

ALTER TABLE public.salida_documentos
  ALTER COLUMN numero_documento SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ux_salida_documentos_numero_documento
  ON public.salida_documentos (numero_documento);
