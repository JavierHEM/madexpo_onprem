# Migración desde `sigo-madexpo` (Supabase) → `sigo-madexpo-onprem` (Postgres + Prisma)

Este repo es el **nuevo proyecto base** on-premise. El código histórico sigue en:

`../sigo-madexpo`

## Qué ya está hecho aquí

- Next.js 14 (App Router) + Tailwind + componentes UI mínimos (shadcn-style).
- **PostgreSQL** vía **Prisma** (`prisma/schema.prisma`).
- **NextAuth** con proveedor **RUT + contraseña** (no se usa correo como usuario).
- Tabla `usuarios` con `rut` único y `password_hash` (bcrypt).

## Cómo ir trayendo módulos del proyecto viejo

1. Copiar carpetas de dominio por dominio, por ejemplo:
   - `app/dashboard/...` (rutas)
   - `components/...`
   - `types/`, utilidades que no dependan de Supabase
2. Sustituir `createClient()` / `supabase.from(...)` por:
   - consultas **Prisma en Server Actions** o **Route Handlers**, y/o
   - capa `lib/repositories/...` para mantener orden.
3. Mantener la UI y validaciones; cambiar solo la capa de datos.
4. Exportar datos desde Supabase (solo lo necesario) e importar a Postgres con scripts o `prisma db seed` / SQL.

## Autenticación

- Login: **RUT** normalizado (`12345678-9`), validación de dígito verificador en `lib/rut.ts`.
- NextAuth usa un email técnico interno solo para compatibilidad (`rut@sigo.local`); **el usuario nunca inicia sesión con correo**.

## Próximos pasos sugeridos

- Añadir modelos Prisma para maestros (productos, máquinas, etc.) alineados al esquema actual.
- Definir roles/permisos (tabla `roles` + relación usuario–rol) y proteger rutas.
- Desplegar en Windows Server: Node LTS + servicio PM2/NSSM + reverse proxy con HTTPS interno.
