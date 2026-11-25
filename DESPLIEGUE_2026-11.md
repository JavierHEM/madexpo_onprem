# Despliegue noviembre 2026 — SIGO Madexpo (Windows Server)

Incluye: integridad de paquetes/QR, hora y fecha correctas en etiquetas, seguridad y validación,
índices de rendimiento, rol y certificación del predio en recepción, nuevo informe de recepción,
logo Madexpo en reportes, recepción valorizada y precios pactados, y recálculo del stock en cancha.

Hay dos formas de dejar la base de producción igual a la de desarrollo. **Elegir una sola.**

| | Opción A: migración (recomendada) | Opción B: reemplazar la base |
|---|---|---|
| Archivo | `db/migrations/20261125_CONSOLIDADO_noviembre.sql` | `sigo_madexpo_2026-11-25.dump` |
| Conserva lo registrado en planta después del 25-11-2026 13:06 | **Sí** | **No: se pierde** |
| Verificada | Sí: aplicada sobre el respaldo del 25-11, deja la estructura y los datos idénticos a desarrollo | Es la base de desarrollo tal cual |

Usar la opción B solo si se confirma que en producción **no se registró nada** (producción, paquetes,
salidas, inventario) desde el respaldo del 25-11-2026 13:06.

Tiempo estimado: 20–30 minutos, fuera del horario de operación o avisando a planta.

---

## 0. Preparación

- Ruta de las herramientas (ajustar versión): `C:\Program Files\PostgreSQL\18\bin\`
- Datos de conexión: los de `DATABASE_URL` del `.env` del servidor.
- Abajo: `USR` = usuario, `BD` = nombre de la base.

## 1. Respaldo (obligatorio en ambas opciones)

```bat
"C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -U USR -d BD -F c -f C:\respaldos\sigo_antes_nov2026.dump
```

Confirmar que el archivo existe y pesa más de 0 KB antes de seguir.

## 2. Detener la aplicación

Según cómo corre: `pm2 stop sigo` / detener el servicio NSSM / cerrar la consola de `pnpm start`.

## 3A. Opción A: aplicar la migración consolidada

```bat
"C:\Program Files\PostgreSQL\18\bin\psql.exe" -U USR -d BD -f db\migrations\20261125_CONSOLIDADO_noviembre.sql
```

- **No** usar `-1` ni `--single-transaction` (los índices se crean `CONCURRENTLY`).
- Al final imprime `indice_invalido` con **0 filas**: eso confirma que terminó bien.
- Es seguro volver a ejecutarlo si se corta a mitad.
- Avisos esperados: `Secuencia ciudades_id_seq ajustada a 56` (y comunas, regiones): corrige un
  problema existente que impedía crear ciudades/comunas/regiones nuevas.
- Si la línea `CREATE EXTENSION pg_trgm` falla por permisos: ejecutar
  `psql -U postgres -d BD -c "CREATE EXTENSION IF NOT EXISTS pg_trgm;"` y volver a correr el archivo.

## 3B. Opción B: reemplazar la base

```bat
"C:\Program Files\PostgreSQL\18\bin\dropdb.exe" -U USR BD
"C:\Program Files\PostgreSQL\18\bin\createdb.exe" -U USR -O USR BD
"C:\Program Files\PostgreSQL\18\bin\pg_restore.exe" -U USR -d BD --no-owner --role=USR sigo_madexpo_2026-11-25.dump
```

## 4. Código nuevo

Copiar el código actualizado al servidor (sin borrar el `.env`) y luego:

```bat
pnpm install
pnpm db:generate
pnpm build
```

`pnpm db:generate` es obligatorio: sin él, guardar una recepción falla con
`Unknown argument proveedorId`.

## 5. Iniciar la aplicación

`pm2 start sigo` / iniciar el servicio / `pnpm start`.

## 6. Verificación rápida (5 minutos)

1. Iniciar sesión.
2. Recepción → Nueva: al elegir el predio aparecen Rol y Certificación. Guardar una recepción real.
3. Abrir su informe → Imprimir: una hoja A4, logo y datos Madexpo, "Recepción de trozos PINO INSIGNE 3.2 MTS".
4. Consulta QR de un paquete reciente: fecha y hora coinciden con la de creación.
5. Imprimir una etiqueta en la Zebra y revisar que el código bajo el QR pequeño salga completo.
6. Exportar un reporte en PDF: aparece el logo.
7. Maestros → Proveedores: cargar el precio pactado de cada proveedor (queda en 0).

## Volver atrás (si algo falla)

1. Detener la aplicación.
2. Restaurar el respaldo del paso 1:
   ```bat
   "C:\Program Files\PostgreSQL\18\bin\pg_restore.exe" -U USR -d BD --clean --if-exists C:\respaldos\sigo_antes_nov2026.dump
   ```
3. Volver al código anterior, `pnpm install && pnpm db:generate && pnpm build`, e iniciar.
