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
