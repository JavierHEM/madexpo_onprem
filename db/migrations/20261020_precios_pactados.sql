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
