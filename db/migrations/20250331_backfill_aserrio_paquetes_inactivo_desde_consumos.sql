-- Opcional: alinear estado con consumos ya registrados en re-aserrío y remanufacturas (antes del fix en aplicación).
-- Ejecutar una sola vez si hay paquetes con estado 'activo' que ya figuran en entradas.

UPDATE aserrio_paquetes a
SET estado = 'inactivo'
WHERE EXISTS (
  SELECT 1 FROM reaserrio_entrada e WHERE e.aserrio_paquete_id = a.id
)
OR EXISTS (
  SELECT 1 FROM remanufactura_entrada m WHERE m.aserrio_paquete_id = a.id
);
