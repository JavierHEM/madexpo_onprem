-- Ejecutar una vez si la base se creó con un script antiguo sin columnas de login on-prem.
ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS password_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE;
