-- Foto (snapshot) del rol y certificación del predio en cada recepción,
-- para que informes históricos no cambien si luego se edita el predio.
ALTER TABLE public.recepciones ADD COLUMN IF NOT EXISTS predio_rol VARCHAR(50);
ALTER TABLE public.recepciones ADD COLUMN IF NOT EXISTS predio_certificacion VARCHAR(500);

-- Backfill de recepciones existentes (idempotente: solo filas sin foto).
UPDATE public.recepciones r
SET predio_rol = p.rol,
    predio_certificacion = p.certificacion
FROM public.predios p
WHERE p.id = r.predio_id
  AND r.predio_rol IS NULL
  AND r.predio_certificacion IS NULL;
