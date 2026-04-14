-- Ejecutar una vez si la base no tiene columna email (añadida en Prisma on-prem).
ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS email VARCHAR(255);
