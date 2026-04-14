-- Salidas operativas (documento + líneas). Sustituye la tabla legacy public.salidas.
-- Ejecutar contra la misma BD que usa Prisma si no usás migrate.

DROP TABLE IF EXISTS public.salidas CASCADE;

ALTER TABLE public.reaserrio_paquetes
  ADD COLUMN IF NOT EXISTS estado VARCHAR(30) DEFAULT 'activo';

ALTER TABLE public.remanufactura_paquetes
  ADD COLUMN IF NOT EXISTS estado VARCHAR(30) DEFAULT 'activo';

CREATE TABLE IF NOT EXISTS public.salida_documentos (
  id BIGSERIAL PRIMARY KEY,
  fecha_hora TIMESTAMPTZ NOT NULL,
  cliente VARCHAR(500) NOT NULL,
  tipo_salida VARCHAR(30) NOT NULL,
  numero_guia VARCHAR(100),
  patente_vehiculo VARCHAR(30),
  chofer VARCHAR(200),
  estado VARCHAR(20) NOT NULL DEFAULT 'borrador',
  observaciones TEXT,
  usuario_id UUID REFERENCES public.usuarios (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_salida_documentos_estado ON public.salida_documentos (estado);
CREATE INDEX IF NOT EXISTS idx_salida_documentos_fecha_hora ON public.salida_documentos (fecha_hora);

CREATE TABLE IF NOT EXISTS public.salida_documento_lineas (
  id BIGSERIAL PRIMARY KEY,
  documento_id BIGINT NOT NULL REFERENCES public.salida_documentos (id) ON DELETE CASCADE,
  origen_paquete VARCHAR(40) NOT NULL,
  aserrio_paquete_id BIGINT REFERENCES public.aserrio_paquetes (id) ON DELETE CASCADE,
  reaserrio_paquete_id BIGINT REFERENCES public.reaserrio_paquetes (id) ON DELETE CASCADE,
  remanufactura_paquete_id BIGINT REFERENCES public.remanufactura_paquetes (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT salida_linea_un_paquete CHECK (
    (CASE WHEN aserrio_paquete_id IS NOT NULL THEN 1 ELSE 0 END)
    + (CASE WHEN reaserrio_paquete_id IS NOT NULL THEN 1 ELSE 0 END)
    + (CASE WHEN remanufactura_paquete_id IS NOT NULL THEN 1 ELSE 0 END)
    = 1
  )
);

CREATE INDEX IF NOT EXISTS idx_salida_documento_lineas_documento_id ON public.salida_documento_lineas (documento_id);
