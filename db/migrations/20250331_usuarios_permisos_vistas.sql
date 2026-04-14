-- Permisos por vista (whitelist) en usuarios
ALTER TABLE public.usuarios
  ADD COLUMN IF NOT EXISTS permisos_vistas TEXT[] NOT NULL DEFAULT '{}';
