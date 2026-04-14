# SIGO Madexpo — on-premise

Nuevo proyecto base para **PostgreSQL local**, **Prisma** y autenticación por **RUT** (no correo), sobre Next.js 14.

El código del sistema anterior (Supabase) permanece en el repo hermano **`sigo-madexpo`**. Aquí se va migrando módulo a módulo. Ver **`MIGRACION_DESDE_SIGO.md`**.

## Requisitos

- Node.js 20 LTS (recomendado)
- PostgreSQL 14+ (servidor Madexpo o local)

## Configuración

```bash
cp .env.example .env
# Editar DATABASE_URL, NEXTAUTH_SECRET, NEXTAUTH_URL
```

Generar secreto NextAuth (ejemplo):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Base de datos

1. Creá la base en PostgreSQL y ejecutá `db/schema_public_supabase.sql` **o** dejá que Prisma cree el esquema con `db push`.
2. Si la tabla `usuarios` no tiene columnas de login, ejecutá `db/alter_usuarios_auth.sql` en pgAdmin.
3. Sincronizar esquema Prisma con la BD existente:

```bash
npm install
npx prisma generate
npx prisma db push
```

4. Primer usuario (RUT válido en `.env`):

```bash
npm run db:seed
```

Las pantallas del panel usan **Server Actions** + Prisma (recepción, descortezado, aserradero consumo/producción y CRUD de maestros).

## Desarrollo

```bash
npm run dev
```

Abrir [http://localhost:3000](http://localhost:3000) → redirige a `/login`.

## Producción (borrador)

```bash
npm run build
npm run start
```

En Windows Server suele usarse **PM2**, **NSSM** o un contenedor con `node .next/standalone` si habilitáis output standalone en `next.config.mjs`.

## Login

- Usuario = **RUT** (con o sin puntos; se valida dígito verificador).
- Contraseña = la definida en seed o la gestionada luego por administración.
