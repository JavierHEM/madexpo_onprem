-- Usuario de aplicación (login por RUT + contraseña en NextAuth).
-- Requiere: extensión pgcrypto (hash bcrypt compatible con bcryptjs en Node).
--
-- Si la BD viene de un esquema antiguo (p. ej. sin login on-prem), se añaden
-- columnas antes del INSERT (mismo criterio que db/alter_usuarios_auth.sql).
--
-- Contraseña inicial: JavierMadexpo2025!
-- RUT (normalizado, sin puntos): 17301716-2

CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS password_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS email VARCHAR(255);

INSERT INTO public.usuarios (
    id,
    rol_id,
    nombre,
    email,
    rut,
    password_hash,
    activo,
    estaciones
)
SELECT
    gen_random_uuid(),
    NULL,
    'Javier',
    'jelgueta@moduvia.cl',
    '17301716-2',
    crypt('JavierMadexpo2025!', gen_salt('bf', 12)),
    TRUE,
    '{}'::TEXT[]
WHERE NOT EXISTS (
    SELECT 1 FROM public.usuarios u WHERE u.rut = '17301716-2'
);

UPDATE public.usuarios
SET
    nombre        = 'Javier',
    email         = 'jelgueta@moduvia.cl',
    password_hash = crypt('JavierMadexpo2025!', gen_salt('bf', 12)),
    activo        = TRUE,
    updated_at    = NOW()
WHERE rut = '17301716-2';
