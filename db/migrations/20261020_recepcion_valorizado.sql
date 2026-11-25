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
