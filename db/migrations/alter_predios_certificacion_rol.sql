-- Alinear predios.certificacion y predios.rol con prisma/schema.prisma (opcional + longitud)
ALTER TABLE public.predios
  ALTER COLUMN certificacion DROP NOT NULL;

ALTER TABLE public.predios
  ALTER COLUMN certificacion TYPE VARCHAR(500);

ALTER TABLE public.predios
  ALTER COLUMN rol TYPE VARCHAR(50);
