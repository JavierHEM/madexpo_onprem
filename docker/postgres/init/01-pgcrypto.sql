-- Se ejecuta solo la primera vez que se crea el volumen.
-- gen_random_uuid() ya viene en el núcleo de Postgres 13+.
-- pgcrypto queda por los scripts SQL que usan crypt().
CREATE EXTENSION IF NOT EXISTS pgcrypto;
