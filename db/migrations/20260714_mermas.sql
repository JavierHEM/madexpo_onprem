-- Registro de mermas por máquina y centro de costo
CREATE TABLE IF NOT EXISTS mermas (
  id              BIGSERIAL PRIMARY KEY,
  centro_costo_id BIGINT REFERENCES centro_costo (id) ON DELETE SET NULL,
  maquina_id      BIGINT REFERENCES maquinas (id) ON DELETE SET NULL,
  fecha           DATE NOT NULL,
  total_m3        NUMERIC(30, 10) NOT NULL DEFAULT 0,
  usuario_id      UUID,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mermas_fecha ON mermas (fecha);
CREATE INDEX IF NOT EXISTS idx_mermas_maquina_id ON mermas (maquina_id);
CREATE INDEX IF NOT EXISTS idx_mermas_centro_costo_id ON mermas (centro_costo_id);
