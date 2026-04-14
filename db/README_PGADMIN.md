# Esquema PostgreSQL (réplica del `public` de Supabase)

El archivo **`schema_public_supabase.sql`** se generó a partir de la base **en vivo** conectada vía MCP (tablas, columnas, PK, UNIQUE y FK del esquema `public`).

## Uso en pgAdmin 4

1. Creá una base vacía, por ejemplo `sigo_madexpo_local`.
2. Conectate a esa base → **Tools → Query Tool**.
3. Abrí `schema_public_supabase.sql` y ejecutalo (**F5**).

**Atención:** el script hace `DROP SCHEMA public CASCADE` y recrea el esquema. **Solo usar en bases de desarrollo vacías**, no sobre datos que quieras conservar.

## Qué no incluye (vs Supabase cloud)

- Esquema **`auth`** (usuarios de Supabase Auth): en tu BD local ya tenés `public.usuarios` (UUID) enlazado donde corresponde.
- **Políticas RLS** y rol `authenticated`: en Postgres local la app usará un usuario DB (ej. `postgres` o uno dedicado) y la autorización irá en la aplicación (Next/Prisma).
- **Triggers / funciones** adicionales que no aparecieron en la introspección de constraints (si agregás más, conviene volver a exportar).

## Datos

Este archivo es **solo estructura**. Para copiar datos desde Supabase usá **Backup** en el dashboard, o `pg_dump` / export CSV por tabla.

## Coherencia con `sigo-madexpo-onprem` (Prisma)

El modelo `Usuario` en Prisma (`password_hash`, `rut`, etc.) **no coincide** con `public.usuarios` de Supabase (UUID, `rol_id`, sin contraseña local). Cuando unifiquen auth on‑prem, habrá que **migrar o alterar** `usuarios` (añadir `password_hash`, etc.) o usar una tabla distinta para login local.
