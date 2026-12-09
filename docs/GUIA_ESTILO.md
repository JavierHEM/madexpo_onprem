# Guía de estilo — SIGO Madexpo

Reglas de interfaz para todas las pantallas del panel (`app/dashboard`). Si una pantalla necesita algo que esta guía no cubre, se agrega aquí primero.

## 1. Color

Todo color en pantalla sale de un **token** (variable CSS en `app/globals.css`, expuesta en `tailwind.config.ts`). No se escriben colores literales de Tailwind (`text-red-600`, `bg-blue-50`, `emerald-…`) ni hex en componentes de pantalla. Excepción: impresión, PDF y etiquetas, que usan `lib/empresa.ts`.

Paleta **"Bosque y madera"** (aprobada 09-12-2026): verde bosque para acciones, tono madera como acento, fondo cálido y menú lateral oscuro en ambos modos.

| Token | Uso | Claro | Oscuro |
|---|---|---|---|
| `background` | Fondo de página (cálido, no gris azulado) | `#F7F5F1` | `#101612` |
| `card` | Tarjetas, tablas, filtros | `#FFFFFF` | `#172019` |
| `muted` / `secondary` | Cabecera de tablas, chips neutros | `#F1EEE8` | `#1D281F` |
| `border` | Bordes | `#E4DFD6` | `#2A372D` |
| `primary` | Botón principal, enlaces, franja de KPI por defecto | Verde bosque `#1F5C3A` | `#4FA673` |
| `primary-soft` | Fondos suaves de marca, hover de filas | `#E7F0EA` | `#1C3325` |
| `madera` (nuevo) | Acento: KPI **del mes** (`tone="madera"`), etiquetas destacadas, 2.ª serie de gráficos, marca del ítem activo del menú, números de etapa en Inicio | `#9A5B26` (madera) | `hsl(43 90% 60%)` **dorado miel**, para destacar en oscuro |
| `madera-soft` | Fondo de chips de acento | `#F6ECE1` | `hsl(43 45% 15%)` |
| `success` | Estado correcto / activo / "Sí" | `#2E7D4F` | `#5BC28A` |
| `warning` | Advertencias, solo lectura, QR inhabilitado | `#A15C00` | `hsl(25 90% 60%)` naranjo (distinto del dorado) |
| `info` | Avisos informativos, acción ver/editar | `#1F5F8B` | `#6FB0DE` |
| `destructive` | Error, eliminar, **rechazo** | `#B42318` | `#E0574B` |
| `sidebar` | Fondo del menú lateral (oscuro siempre) | `#15261C` | `#0B110D` |
| `sidebar-active` | Ítem activo del menú | `#2B7A4E` | `#2B7A4E` |
| `sidebar-muted` | Títulos de sección del menú | `#7E8E84` | `#6F7F74` |
| `chart-1..5` | Series: bosque, madera, azul, oliva, gris | | |

El accent de shadcn (`accent`) **no** es la madera: es el fondo de hover de botones fantasma. Para el acento de marca se usa `madera`.

**Indicadores (KpiCard):** fondo neutro con franja lateral de color: `primary` por defecto, `madera` para acumulados del mes, `warning`/`destructive` para alertas.

Cada token de estado tiene su `-foreground` (texto sobre el color) y se usa también con opacidad para fondos: `bg-warning/10 border-warning/30 text-warning`.

Los documentos impresos (PDF, etiquetas, informe) mantienen el verde corporativo `#1E6B35` de `lib/empresa.ts`; en pantalla se usa el verde bosque, muy cercano.

## 2. Tipografía y espaciado

- Título de página (h1): `text-3xl font-bold tracking-tight text-foreground` — siempre mediante `PageHeader`.
- Descripción: `mt-1 max-w-3xl text-muted-foreground`.
- Título de sección dentro de la página: `text-lg font-semibold`.
- Etiqueta de KPI y de filtro: `text-xs font-medium text-muted-foreground` (sin mayúsculas: convertiría "m³" en "M³").
- Números en tablas y KPI: `tabular-nums`, alineados a la derecha en tablas.
- Separación vertical entre bloques de una página: `space-y-6`.

## 3. Números y fechas

Todo número visible se formatea con `lib/formato.ts` (pantalla). Locale es-CL: **coma decimal y punto de miles** (`1.234,5678`).

| Magnitud | Función | Decimales | Ejemplo |
|---|---|---|---|
| m³ JAS (recepción, rechazo, liquidación, valorizado) | `fmtM3Jas(n)` | **4** | `1.234,5678` |
| m³ de producción (aserradero, re-aserrío, cámara, remanufactura, consumo por máquina, inventario, stock) | `fmtM3(n)` | **3** | `1.234,568` |
| Piezas, trozos, registros, paquetes | `fmtEntero(n)` | 0 | `12.345` |
| Pesos chilenos | `fmtPesos(n)` | 0 | `$1.234.567` / `-$3.000` |
| Porcentaje (n = fracción, 0,763) | `fmtPct(n, dec = 1)` | 1 | `76,3 %` |
| Otro número | `fmtNumero(n, dec)` | indicado | — |
| Fecha | `fmtFecha(d)` | — | `27-11-2026` |

`null`/`undefined`/`NaN` → `—`. No usar `toFixed` ni `formatNumberChile` en código nuevo (este último se mantiene solo para no romper pantallas antiguas mientras se migran).

## 4. Componentes de página (`components/app/`)

Toda página de listado o reporte se arma con estas piezas, en este orden:

```tsx
<div className="space-y-6">
  <PageHeader title="…" description="…" back={{ href: '/dashboard/reportes', label: 'Volver a reportes' }}
    actions={<ExportButtons onExcel={…} onPdf={…} disabled={!hayDatos} />} />
  <FilterBar>
    <FilterField label="Fecha inicial" htmlFor="f-desde"><Input id="f-desde" type="date" … /></FilterField>
    …
  </FilterBar>
  <KpiGrid>
    <KpiCard label="m³ consumidos" value={fmtM3(x)} hint="16 registros" icon={Gauge} />
  </KpiGrid>
  <TableShell>
    <Table>…{filas.length === 0 && <TableEmptyRow colSpan={7}>Sin registros con los filtros seleccionados.</TableEmptyRow>}</Table>
  </TableShell>
</div>
```

| Componente | Props | Notas |
|---|---|---|
| `PageHeader` | `title`, `description?`, `back?: {href, label}`, `actions?: ReactNode` | `actions` a la derecha en escritorio, debajo en móvil |
| `FilterBar` | `children`, `actions?` | Fila que envuelve; `actions` (p. ej. "Limpiar") al final |
| `FilterField` | `label`, `htmlFor`, `children` | Etiqueta arriba, `text-xs` |
| `MultiSelect` | `id`, `options` ({`value`, `label`, `grupo?`}), `selected`, `onChange`, `todasLabel`, `plural` | Filtro de una, varias o todas las opciones (sin selección = todas). Opciones agrupadas por `grupo`. Para máquinas: cargar la lista desde maestros (`getMaquinasParaReportes`), no solo desde los datos del período, para que nunca quede vacía |
| `KpiGrid` | `children`, `cols?: 2 \| 3 \| 4 \| 5` | `grid gap-4 sm:grid-cols-2 lg:grid-cols-{cols}` (default 4) |
| `KpiCard` | `label`, `value`, `hint?`, `icon?`, `tone?: 'default' \| 'primary' \| 'warning' \| 'destructive'` | Reemplaza las 6 variantes actuales |
| `TableShell` | `children` | Borde, fondo `card`, `overflow-x-auto`; cabecera con fondo `muted` |
| `TableEmptyRow` | `colSpan`, `children` | `h-24 text-center text-muted-foreground` |
| `EmptyState` | `title`, `description?`, `icon?` | Para vacíos fuera de tablas |
| `ExportButtons` | `onExcel?`, `onPdf?`, `onPrint?`, `disabled?` | Etiquetas fijas: **"Exportar Excel"** (outline, `Download`), **"Exportar PDF"** (primario, `FileText`), **"Imprimir"** (outline, `Printer`). Muestra spinner mientras exporta. Deshabilitados sin datos |
| `RowActions` | `onView?`, `onEdit?`, `onDelete?`, `editHref?`, `viewHref?` | Iconos `Eye`/`Pencil`/`Trash2`; ver/editar en `info`, eliminar en `destructive`; con `aria-label` |

### Layout de pantalla (aprobado 09-12-2026, según mockup)

Orden fijo: **PageHeader** (título + acciones) → **KpiGrid** → avisos → **FilterBar** (tarjeta) → **TableShell** (tarjeta con título opcional y chip de conteo) → **gráficos** (`ResumenGrafico` o `ChartPanel` + `BarList`, en grilla 2/3 + 1/3).

- Cabecera superior: migas de pan automáticas y clicables desde `menu-config.ts` (`migasDeRuta`) y chip "Planta Osorno". No hay campana de notificaciones (no existía la función).
- `KpiCard` acepta `trend` (`{ texto, bueno, title }`): reemplaza el ícono por la variación (verde si es favorable, rojo si no, gris si es neutra).
- `BarList`: barras CSS sin librería; **un color por gráfico** (`serie1` por defecto, `serie2`, `destructive`): el color identifica la serie, nunca la posición; `apilado` para paneles angostos; agrupa en "Otros" pasado `max` (no usar "Otros" con porcentajes).
- `ResumenGrafico`: agrupa las filas **ya filtradas** por máquina, producto o medida; se actualiza con los filtros y no consulta al servidor.
- `TendenciaChart`: barras agrupadas por día, dos series en **un solo eje**, tooltip al pasar el mouse, leyenda con totales y botón "Ver tabla".
- Colores de series (`serie-1` verde, `serie-2` madera/dorado) validados con el validador de paleta de dataviz: claro `#1F9E63`/`#C8781E` sobre blanco, oscuro `#40A068`/`#C39022` sobre `#172019`. Separación CVD en banda 6–8: siempre con leyenda y posición fija (recepción a la izquierda). No usar `primary` (verde bosque) como color de serie: es muy oscuro y apagado.
- Columnas `@db.Date` llegan a medianoche UTC: agrupar por `toISOString().slice(0, 10)`, no por día local.
- Inicio: sin título; la cabecera muestra saludo y fecha en vez de migas.
- `Chip`: estados con punto de color (`success`, `warning`, `destructive`, `info`, `madera`, `neutral`).
- Los gráficos respetan los decimales de la sección 3 (JAS 4, producción 3) y se ocultan al imprimir.

## 5. Textos

- Español de Chile con tildes: "Recepción", "Re-aserrío", "Día", "Diámetro".
- Mayúscula solo al inicio: "Centros de costo", "Fecha inicial" (no "Fecha Desde").
- Vacíos: "Sin registros en el período seleccionado." / "Sin resultados para la búsqueda." (búsqueda) — terminan en punto.
- Error al exportar sin datos: `toast.error('No hay datos para exportar con los filtros actuales.')`.
- Nada de textos para desarrolladores en pantalla ("Esta card muestra…").

## 6. Menú lateral

Áreas, en este orden: **Inicio** · **Operación** (Recepción de trozos, Descortezado, Inventario, Stock en cancha, Salidas, Consulta QR) · **Procesos** (Aserradero, Re-aserrío, Cámara de secado, Remanufactura S1, Remanufactura S2 — cada uno plegable con Consumo / Producción) · **Análisis** (Reportes) · **Administración** (un solo ítem "Maestros" que abre `/dashboard/maestros`: botones agrupados por tema con conteo de registros; catálogo en `maestrosGrupos` de `menu-config.ts`; solo admin) · **Ayuda** al pie. Menú oscuro verde bosque en ambos modos.
La sección que contiene la página activa se abre sola; lo que el usuario abre/cierra se recuerda en el navegador. Los permisos por rol no cambian.

## Notas de implementación

- Contraste (WCAG, calculado): `primary` claro vs blanco 6,5:1 y vs `background` 6,2:1; `primary` oscuro vs `background` 6,6:1 y vs `card` 5,5:1. Con los valores originales de `success` (142 64% 32%) y `warning` (32 95% 40%) el texto sobre `background` daba 4,43:1 y 3,59:1 (bajo AA), por eso quedaron en claro `success` = `142 64% 30%` (4,9:1) y `warning` = `30 95% 32%` (5,5:1). En oscuro todos superan 6,5:1.
- `--sidebar-accent-foreground` pasó a `138 56% 27%` (claro) y `138 45% 58%` (oscuro).
- `--chart-1..5` definidas (verde corporativo, azul info, ámbar, verde azulado, gris).
- `TableShell` estiliza la cabecera con selectores `[&_thead_tr]` / `[&_thead_th]`; no hace falta poner clases en `TableHeader`/`TableHead`.
- `fmtFecha` lee los `Date` en UTC (como `formatDateCL`) para columnas DATE de Prisma.
- `npx tsc` muestra 2 errores preexistentes en `lib/actions/maestros.ts` (cliente Prisma sin regenerar); `eslint tailwind.config.ts` marca `require()` preexistente.

## 7. Qué m³ va con qué formato (por pantalla)

- **`fmtM3Jas` (4 decimales)**: todo lo que mide **trozos en m³ JAS**: recepción (lista, informe, KPI, rechazos), reportes de recepción (resumen mensual, mensual por proveedor, detalle por proveedor, detalle de trozos), descortezado (trozos consumidos, útil y rechazo), consumo de aserradero (trozos que entran a la línea), stock en cancha (pantalla, Excel e indicador de Inicio).
- **`fmtM3` (3 decimales)**: madera producida o en proceso: producción de aserradero, re-aserrío, cámara de secado, remanufacturas, inventario, stock en cancha, salidas, mermas, consulta QR, reportes de producción, consumo por máquina, inicio.
- Factores "m³ por pieza" de formularios (hoy 5 decimales) se mantienen con `fmtNumero(n, 5)`: son coeficientes, no volúmenes.
- Media m³ por trozo en reportes de recepción: `fmtNumero(n, 3)` (es un promedio, no un volumen liquidable).
