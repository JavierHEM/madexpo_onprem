-- =====================================================================================================
-- MIGRACIÓN CONSOLIDADA SIGO Madexpo — noviembre 2026
-- Lleva la base de producción (estado del respaldo bd_sigo.sql del 25-11-2026) al estado actual de desarrollo.
--
-- Contenido, en orden:
--   1. 20261020_recepcion_valorizado      montos de bono/flete y extras de recepción
--   2. 20261020_precios_pactados          historial de precio pactado por proveedor
--   3. 20261125_recepcion_predio_rol_cert rol y certificación del predio guardados en la recepción
--   4. 20261125_integridad_paquetes       QR único en re-aserrío + corrección de hora (+3/+4 h) de paquetes
--   5. 20261125_recalculo_stock_cancha    reconstruye stock en cancha (fechas corridas y recepciones borradas)
--   6. 20261125_indices_rendimiento       índices (CONCURRENTLY, no bloquea)
--
-- CÓMO EJECUTAR (con la aplicación DETENIDA y tras un respaldo):
--   psql -U <usuario> -d <base> -f 20261125_CONSOLIDADO_noviembre.sql
-- NO usar -1 ni --single-transaction (los índices CONCURRENTLY no pueden ir dentro de una transacción).
-- Las secciones 1-5 son idempotentes; la 6 usa IF NOT EXISTS. Se puede volver a ejecutar sin riesgo.
-- =====================================================================================================

\set ON_ERROR_STOP on


-- ----------------------------------------------------------------------------
-- 20261020_recepcion_valorizado
-- ----------------------------------------------------------------------------
-- Precio pactado vigente del proveedor y montos CLP por guía de recepción.
ALTER TABLE proveedores
  ADD COLUMN IF NOT EXISTS precio_m3_jas NUMERIC(14, 2) NOT NULL DEFAULT 0;

ALTER TABLE recepciones
  ADD COLUMN IF NOT EXISTS monto_bono NUMERIC(14, 2) NOT NULL DEFAULT 0;

ALTER TABLE recepciones
  ADD COLUMN IF NOT EXISTS monto_flete NUMERIC(14, 2) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS recepcion_extras (
  id            BIGSERIAL PRIMARY KEY,
  recepcion_id  INTEGER NOT NULL REFERENCES recepciones (id) ON DELETE CASCADE,
  concepto      VARCHAR(120) NOT NULL,
  monto         NUMERIC(14, 2) NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_recepcion_extras_recepcion_id
  ON recepcion_extras (recepcion_id);


-- ----------------------------------------------------------------------------
-- 20261020_precios_pactados
-- ----------------------------------------------------------------------------
-- Historial de precio pactado por proveedor.
-- El id de la fila es el id del precio. proveedor_id indica a quién aplica.
CREATE TABLE IF NOT EXISTS precios_pactados (
  id             BIGSERIAL PRIMARY KEY,
  proveedor_id   BIGINT NOT NULL REFERENCES proveedores (id) ON DELETE CASCADE,
  precio_m3_jas  NUMERIC(14, 2) NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_precios_pactados_proveedor_fecha
  ON precios_pactados (proveedor_id, created_at);

-- El precio que estaba en el proveedor pasa a ser el primer registro y cubre las guías anteriores.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'proveedores'
      AND column_name = 'precio_m3_jas'
  ) THEN
    INSERT INTO precios_pactados (proveedor_id, precio_m3_jas, created_at)
    SELECT
      p.id,
      p.precio_m3_jas,
      COALESCE(
        (SELECT MIN(r.fecha)::timestamp FROM recepciones r WHERE r.proveedor_id = p.id),
        TIMESTAMP '2000-01-01'
      )
    FROM proveedores p
    WHERE NOT EXISTS (
      SELECT 1 FROM precios_pactados x WHERE x.proveedor_id = p.id
    );
    ALTER TABLE proveedores DROP COLUMN precio_m3_jas;
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- 20261125_recepcion_predio_rol_cert
-- ----------------------------------------------------------------------------
-- Foto (snapshot) del rol y certificación del predio en cada recepción,
-- para que informes históricos no cambien si luego se edita el predio.
ALTER TABLE public.recepciones ADD COLUMN IF NOT EXISTS predio_rol VARCHAR(50);
ALTER TABLE public.recepciones ADD COLUMN IF NOT EXISTS predio_certificacion VARCHAR(500);

-- Backfill de recepciones existentes (idempotente: solo filas sin foto).
UPDATE public.recepciones r
SET predio_rol = p.rol,
    predio_certificacion = p.certificacion
FROM public.predios p
WHERE p.id = r.predio_id
  AND r.predio_rol IS NULL
  AND r.predio_certificacion IS NULL;


-- ----------------------------------------------------------------------------
-- 20261125_integridad_paquetes
-- ----------------------------------------------------------------------------
-- Integridad de paquetes de producción (2026-11-25). Idempotente.
-- 1) Unicidad de codigo_qr en reaserrio_paquetes (aserrio_paquetes y remanufactura_paquetes ya la tienen).
-- 2) Corrección de la hora de paquetes: antes se guardaba la hora en UTC (Node en America/Santiago + Prisma TIME),
--    por lo que la etiqueta mostraba +3/+4 h. A partir de este cambio la columna `hora` guarda la hora de pared de Chile.
--
-- El UPDATE solo toca filas donde `hora` es exactamente la hora UTC de `created_at` (truncada a minuto),
-- que es la firma del bug. Tras corregir, hora != created_at (difiere 3-4 h), por lo que re-ejecutar no resta horas otra vez.
-- Filas cuya hora no coincide con created_at (p. ej. datos de prueba antiguos) NO se modifican.

BEGIN;

-- 1) Unicidad
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM reaserrio_paquetes GROUP BY codigo_qr HAVING COUNT(*) > 1) THEN
    RAISE EXCEPTION 'reaserrio_paquetes tiene codigo_qr duplicados; resolver antes de crear el índice único';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS reaserrio_paquetes_codigo_qr_key
  ON public.reaserrio_paquetes (codigo_qr);

-- 2) Corrección de hora (created_at está en UTC; se convierte a hora de pared de Santiago)
UPDATE public.remanufactura_paquetes
   SET hora = ((created_at AT TIME ZONE 'UTC') AT TIME ZONE 'America/Santiago')::time(0)
 WHERE hora IS NOT NULL
   AND hora = date_trunc('minute', created_at)::time(0);

UPDATE public.aserrio_paquetes
   SET hora = ((created_at AT TIME ZONE 'UTC') AT TIME ZONE 'America/Santiago')::time(0)
 WHERE hora IS NOT NULL
   AND hora = date_trunc('minute', created_at)::time(0);

UPDATE public.reaserrio_paquetes
   SET hora = ((created_at AT TIME ZONE 'UTC') AT TIME ZONE 'America/Santiago')::time(0)
 WHERE hora IS NOT NULL
   AND hora = date_trunc('minute', created_at)::time(0);

COMMIT;


-- ----------------------------------------------------------------------------
-- 20261125_recalculo_stock_cancha
-- ----------------------------------------------------------------------------
-- Recalcula stock_cancha_diario desde las tablas de origen (2026-11-25). Idempotente.
--
-- Motivo: en producción se borraron recepciones de prueba directamente en la base (sin pasar por la
-- aplicación), por lo que stock_cancha_diario quedó con m³ de recepciones que ya no existen
-- (p. ej. 2026-11-24: 0,268 m³ de la recepción ID 7).
--
-- Replica exactamente rebuildStockCanchaSnapshots() de lib/server/stock-cancha.ts:
--   m3_recepcion       = suma de recepcion_detalles.mts3 (aceptados, sin rechazo) por fecha de recepción
--   m3_descortezado    = suma de descortezado.mts3 por fecha
--   m3_aserrio_consumo = suma de aserrio.mts3 con tipo_registro = 'consumo' por fecha
--   m3_stock_cancha    = m3_recepcion - m3_descortezado
--   Solo se guardan días con algún movimiento; valores redondeados a 3 decimales.
-- A diferencia de la función de la app, corre en una transacción: si algo falla, no se pierde nada.

BEGIN;

DELETE FROM public.stock_cancha_diario;

INSERT INTO public.stock_cancha_diario
  (fecha, m3_recepcion, m3_descortezado, m3_aserrio_consumo, m3_stock_cancha, updated_at)
SELECT
  fecha,
  round(sum(m3_recepcion), 3),
  round(sum(m3_descortezado), 3),
  round(sum(m3_aserrio_consumo), 3),
  round(sum(m3_recepcion) - sum(m3_descortezado), 3),
  now()
FROM (
  SELECT r.fecha, d.mts3 AS m3_recepcion, 0::numeric AS m3_descortezado, 0::numeric AS m3_aserrio_consumo
  FROM public.recepciones r
  JOIN public.recepcion_detalles d ON d.recepcion_id = r.id
  UNION ALL
  SELECT fecha, 0, mts3, 0 FROM public.descortezado
  UNION ALL
  SELECT fecha, 0, 0, mts3 FROM public.aserrio WHERE tipo_registro = 'consumo'
) mov
GROUP BY fecha
HAVING sum(m3_recepcion) <> 0 OR sum(m3_descortezado) <> 0 OR sum(m3_aserrio_consumo) <> 0;

COMMIT;

-- Verificación: SELECT fecha, m3_recepcion, m3_descortezado, m3_aserrio_consumo, m3_stock_cancha
--               FROM stock_cancha_diario ORDER BY fecha;


-- ----------------------------------------------------------------------------
-- Sincronización de secuencias de id
-- En el respaldo, ciudades/comunas/regiones tienen la secuencia en 1 pero ya contienen 56/345/16 filas:
-- crear un registro nuevo fallaría por id duplicado. Para cada secuencia asociada a una columna, se lleva
-- al máximo id existente si está por debajo. Nunca la baja. Idempotente.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  r record;
  max_id bigint;
  ultimo bigint;
  llamada boolean;
BEGIN
  FOR r IN
    SELECT s.relname AS seq, t.relname AS tabla, a.attname AS columna
    FROM pg_class s
    JOIN pg_depend d ON d.objid = s.oid AND d.deptype IN ('a', 'i')
    JOIN pg_class t ON t.oid = d.refobjid
    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = d.refobjsubid
    JOIN pg_namespace n ON n.oid = s.relnamespace
    WHERE s.relkind = 'S' AND n.nspname = 'public'
  LOOP
    EXECUTE format('SELECT max(%I)::bigint FROM public.%I', r.columna, r.tabla) INTO max_id;
    EXECUTE format('SELECT last_value, is_called FROM public.%I', r.seq) INTO ultimo, llamada;
    IF max_id IS NOT NULL AND (max_id > ultimo OR (max_id = ultimo AND NOT llamada)) THEN
      PERFORM setval(format('public.%I', r.seq), max_id, true);
      RAISE NOTICE 'Secuencia % ajustada a %', r.seq, max_id;
    END IF;
  END LOOP;
END $$;


-- ----------------------------------------------------------------------------
-- 20261125_indices_rendimiento (errores no detienen el script: si pg_trgm falla por permisos, el resto se crea)
-- ----------------------------------------------------------------------------
\set ON_ERROR_STOP off
-- Índices de rendimiento (2026-11-25). Idempotente: se puede ejecutar varias veces.
--
-- IMPORTANTE: este archivo NO usa BEGIN/COMMIT a propósito. CREATE INDEX CONCURRENTLY no puede ejecutarse
-- dentro de una transacción (ni con `psql --single-transaction`, ni con `-1`). Ejecutar con:
--   psql -U madexpo -d madexpo_local -f db/migrations/20261125_indices_rendimiento.sql
-- CONCURRENTLY evita bloquear escrituras mientras se construye el índice (útil si la app está en uso).
--
-- Si una creación CONCURRENTLY falla o se cancela, Postgres deja un índice INVÁLIDO y `IF NOT EXISTS` lo
-- saltaría en la siguiente ejecución. Verificar tras aplicar (debe devolver 0 filas):
--   SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;
-- y, si aparece alguno, hacer `DROP INDEX <nombre>;` y volver a ejecutar este archivo.
--
-- Criterio: se indexan las FKs de tablas de proceso/transaccionales y las columnas usadas en WHERE/ORDER BY
-- de reportes y KPIs (fecha, maquina_id, sector/movimiento, estado de cámara). NO se indexan FKs de catálogos
-- diminutos (usuarios.rol_id, ciudades, comunas, predios.region_id, inventario_tomas.subsector_id,
-- salida_documentos.usuario_id, FKs a trozos) porque solo ayudarían a borrados casi inexistentes.
-- Tampoco *_paquetes.estado: es de baja cardinalidad y el código solo lo escribe, casi no lo filtra.

-- aserrio
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_aserrio_maquina_id
  ON aserrio (maquina_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_aserrio_fecha_tipo_registro
  ON aserrio (fecha, tipo_registro);

-- aserrio_detalle
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_aserrio_detalle_aserrio_id
  ON aserrio_detalle (aserrio_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_aserrio_detalle_producto_id
  ON aserrio_detalle (producto_id);

-- aserrio_entrada
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_aserrio_entrada_aserrio_id
  ON aserrio_entrada (aserrio_id);

-- aserrio_paquetes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_aserrio_paquetes_aserrio_id
  ON aserrio_paquetes (aserrio_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_aserrio_paquetes_aserrio_detalle_id
  ON aserrio_paquetes (aserrio_detalle_id);

-- reaserrio
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_reaserrio_maquina_id
  ON reaserrio (maquina_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_reaserrio_fecha
  ON reaserrio (fecha);

-- reaserrio_detalle
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_reaserrio_detalle_reaserrio_id
  ON reaserrio_detalle (reaserrio_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_reaserrio_detalle_producto_id
  ON reaserrio_detalle (producto_id);

-- reaserrio_entrada
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_reaserrio_entrada_reaserrio_id
  ON reaserrio_entrada (reaserrio_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_reaserrio_entrada_aserrio_paquete_id
  ON reaserrio_entrada (aserrio_paquete_id);

-- reaserrio_paquetes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_reaserrio_paquetes_reaserrio_id
  ON reaserrio_paquetes (reaserrio_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_reaserrio_paquetes_reaserrio_detalle_id
  ON reaserrio_paquetes (reaserrio_detalle_id);

-- remanufactura
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_remanufactura_maquina_id
  ON remanufactura (maquina_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_remanufactura_fecha
  ON remanufactura (fecha);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_remanufactura_sector_movimiento_fecha
  ON remanufactura (sector, movimiento, fecha);

-- remanufactura_detalle
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_remanufactura_detalle_remanufactura_id
  ON remanufactura_detalle (remanufactura_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_remanufactura_detalle_producto_id
  ON remanufactura_detalle (producto_id);

-- remanufactura_entrada
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_remanufactura_entrada_remanufactura_id
  ON remanufactura_entrada (remanufactura_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_remanufactura_entrada_aserrio_paquete_id
  ON remanufactura_entrada (aserrio_paquete_id);

-- remanufactura_paquetes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_remanufactura_paquetes_remanufactura_id
  ON remanufactura_paquetes (remanufactura_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_remanufactura_paquetes_remanufactura_detalle_id
  ON remanufactura_paquetes (remanufactura_detalle_id);

-- salida_documento_lineas
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_salida_documento_lineas_aserrio_paquete_id
  ON salida_documento_lineas (aserrio_paquete_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_salida_documento_lineas_reaserrio_paquete_id
  ON salida_documento_lineas (reaserrio_paquete_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_salida_documento_lineas_remanufactura_paquete_id
  ON salida_documento_lineas (remanufactura_paquete_id);

-- inventario_toma_lineas
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_inventario_toma_lineas_aserrio_paquete_id
  ON inventario_toma_lineas (aserrio_paquete_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_inventario_toma_lineas_reaserrio_paquete_id
  ON inventario_toma_lineas (reaserrio_paquete_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_inventario_toma_lineas_remanufactura_paquete_id
  ON inventario_toma_lineas (remanufactura_paquete_id);

-- camara_secado
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_camara_secado_paquete_id
  ON camara_secado (paquete_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_camara_secado_fecha_ingreso
  ON camara_secado (fecha_ingreso);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_camara_secado_estado_fecha_salida_real
  ON camara_secado (estado, fecha_salida_real);

-- cepillado
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_cepillado_paquete_id
  ON cepillado (paquete_id);

-- impregnado
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_impregnado_paquete_id
  ON impregnado (paquete_id);

-- descortezado
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_descortezado_maquina_id
  ON descortezado (maquina_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_descortezado_fecha
  ON descortezado (fecha);

-- descortezado_detalle
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_descortezado_detalle_descortezado_id
  ON descortezado_detalle (descortezado_id);

-- tiempos_muertos
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tiempos_muertos_maquina_id
  ON tiempos_muertos (maquina_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tiempos_muertos_fecha_inicio
  ON tiempos_muertos (fecha_inicio);

-- recepciones
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_recepciones_proveedor_id
  ON recepciones (proveedor_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_recepciones_predio_id
  ON recepciones (predio_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_recepciones_fecha
  ON recepciones (fecha);

-- predios
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_predios_proveedor_id
  ON predios (proveedor_id);

-- productos
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_productos_categoria_id
  ON productos (categoria_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_productos_subcategoria_id
  ON productos (subcategoria_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_productos_centro_costo_id
  ON productos (centro_costo_id);

-- ---------------------------------------------------------------------------------------------------
-- Búsquedas de texto sobre paquetes (pg_trgm)
-- ---------------------------------------------------------------------------------------------------
-- pg_trgm es una extensión estándar de contrib (viene en la imagen postgres de docker y en los instaladores
-- de PostgreSQL para Windows) y es "trusted" desde PG 13: la puede crear el dueño de la base sin ser superusuario.
-- Si en el servidor de producción CREATE EXTENSION fallara, las sentencias GIN siguientes fallarán por separado y
-- el resto de la migración queda aplicado; la app sigue funcionando (solo sin aceleración de estas búsquedas).
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- codigo_qr con `contains` (Prisma genera `codigo_qr::text LIKE '%x%'`: lib/actions/camara-secado.ts, reaserrio.ts, remanufactura.ts).
-- El unique btree existente solo sirve para igualdad.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_aserrio_paquetes_codigo_qr_trgm
  ON aserrio_paquetes USING gin (codigo_qr gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_reaserrio_paquetes_codigo_qr_trgm
  ON reaserrio_paquetes USING gin (codigo_qr gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_remanufactura_paquetes_codigo_qr_trgm
  ON remanufactura_paquetes USING gin (codigo_qr gin_trgm_ops);

-- etiqueta case-insensitive (findPaqueteByEtiqueta, `mode: 'insensitive'`).
-- NOTA: Prisma 5 traduce `equals + mode: insensitive` a `etiqueta ILIKE $1` (NO a lower(etiqueta) = lower($1)),
-- por lo que un índice funcional lower(etiqueta) NO sería usado por esa consulta. Un GIN trigram sí acelera ILIKE.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_aserrio_paquetes_etiqueta_trgm
  ON aserrio_paquetes USING gin (etiqueta gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_reaserrio_paquetes_etiqueta_trgm
  ON reaserrio_paquetes USING gin (etiqueta gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_remanufactura_paquetes_etiqueta_trgm
  ON remanufactura_paquetes USING gin (etiqueta gin_trgm_ops);

-- Alternativa por si algún día el código usa `lower(etiqueta) = lower($1)` (consulta SQL cruda); hoy no aplica:
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_aserrio_paquetes_lower_etiqueta ON aserrio_paquetes (lower(etiqueta));
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_reaserrio_paquetes_lower_etiqueta ON reaserrio_paquetes (lower(etiqueta));
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_remanufactura_paquetes_lower_etiqueta ON remanufactura_paquetes (lower(etiqueta));

-- Estadísticas para que el planificador use los índices nuevos de inmediato.
ANALYZE;


-- Verificación final: debe devolver 0 filas
SELECT indexrelid::regclass AS indice_invalido FROM pg_index WHERE NOT indisvalid;
