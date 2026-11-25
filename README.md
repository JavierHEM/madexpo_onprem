# SIGO Madexpo — on-premise

Nuevo proyecto base para **PostgreSQL local**, **Prisma** y autenticación por **RUT** (no correo), sobre Next.js 14.

El código del sistema anterior (Supabase) permanece en el repo hermano **`sigo-madexpo`**. Aquí se va migrando módulo a módulo. Ver **`MIGRACION_DESDE_SIGO.md`**.

## Requisitos

- Node.js 20 LTS (recomendado)
- pnpm 10
- Docker (Postgres 16 de desarrollo) o PostgreSQL 14+ ya instalado en el servidor

## Configuración

```bash
cp .env.example .env
```

Genera `NEXTAUTH_SECRET` y reemplaza el valor del ejemplo:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Base de datos

Postgres de desarrollo corre en Docker. La app sigue en el host. Prisma es la fuente del esquema: `db/schema_public_supabase.sql` es la foto heredada de Supabase y no se carga al crear el contenedor (le faltan mermas, stock en cancha y el resto de cambios posteriores).

```bash
pnpm install
pnpm db:up
pnpm db:push
pnpm db:seed
```

`db:up` publica `localhost:5432` con la base `madexpo_local` (usuario `madexpo`). Los datos quedan en el volumen `madexpo_pgdata`. `pnpm db:down` detiene el contenedor y conserva el volumen. `docker compose down -v` borra los datos.

Si el puerto 5432 ya está ocupado, cambia `POSTGRES_PORT` y el puerto de `DATABASE_URL` al mismo número.

En el servidor Madexpo, sin Docker, apunta `DATABASE_URL` a esa instancia y aplica el esquema con `pnpm db:push`. No ejecutes el SQL histórico sobre una base que ya administra Prisma.

Las pantallas del panel usan **Server Actions** + Prisma (recepción, descortezado, aserradero consumo/producción y CRUD de maestros).

## Desarrollo

```bash
pnpm dev
```

Abrir [http://localhost:3000](http://localhost:3000) → redirige a `/login`.

## Producción (borrador)

```bash
pnpm build
pnpm start
```

En Windows Server suele usarse **PM2**, **NSSM** o un contenedor con `node .next/standalone` si habilitáis output standalone en `next.config.mjs`.

## Login

- Usuario = **RUT** (con o sin puntos; se valida dígito verificador).
- Contraseña = la definida en seed o la gestionada luego por administración.
