-- Stock en cancha: snapshot diario (recepción − descortezado). Aserradero consumo es informativo.
CREATE TABLE IF NOT EXISTS stock_cancha_diario (
  id                   BIGSERIAL PRIMARY KEY,
  fecha                DATE NOT NULL UNIQUE,
  m3_recepcion         NUMERIC(30, 10) NOT NULL DEFAULT 0,
  m3_descortezado      NUMERIC(30, 10) NOT NULL DEFAULT 0,
  m3_aserrio_consumo   NUMERIC(30, 10) NOT NULL DEFAULT 0,
  m3_stock_cancha      NUMERIC(30, 10) NOT NULL DEFAULT 0,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_cancha_diario_fecha ON stock_cancha_diario (fecha);
