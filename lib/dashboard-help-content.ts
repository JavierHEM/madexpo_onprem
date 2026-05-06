/**
 * Textos de ayuda contextual por área del sistema (español).
 * Mantener tono operativo: pasos claros, sin marketing.
 */

export type HelpSection = {
  heading: string
  paragraphs: string[]
  tips?: string[]
}

export type HelpArticle = {
  slug: string
  title: string
  summary: string
  /** Ruta relacionada en el panel (para “Ir al módulo”). */
  href?: string
  sections: HelpSection[]
}

export const DASHBOARD_HELP_ARTICLES: HelpArticle[] = [
  {
    slug: 'general',
    title: 'Inicio y panel',
    summary: 'Qué es el resumen del día y cómo usar los accesos rápidos.',
    href: '/dashboard',
    sections: [
      {
        heading: 'Resumen del día',
        paragraphs: [
          'La pantalla principal muestra indicadores calculados con los datos registrados hoy en este sistema (recepción, descortezado, aserradero, etc.).',
          'Los valores son orientativos para operación; no sustituyen reportes oficiales del ERP u otros sistemas contables.',
        ],
      },
      {
        heading: 'Accesos rápidos',
        paragraphs: [
          'Los enlaces llevan a los módulos que tu usuario tiene habilitados. Si no ves una sección en el menú lateral, puede deberse a permisos asignados por un administrador.',
        ],
        tips: [
          'Usa el tema claro u oscuro desde el icono junto a tu usuario en la barra superior.',
        ],
      },
    ],
  },
  {
    slug: 'inventario',
    title: 'Inventario',
    summary: 'Consulta de stock según los registros locales.',
    href: '/dashboard/inventario',
    sections: [
      {
        heading: 'Uso habitual',
        paragraphs: [
          'Aquí se listan las filas de inventario según la lógica definida en base de datos. Puedes buscar o filtrar según los controles de la pantalla.',
          'Si un producto no aparece, revisa que existan movimientos previos (recepción, producción, salidas) que alimenten esa vista.',
        ],
      },
      {
        heading: 'Paquetes y QR entre sectores',
        paragraphs: [
          'Un paquete puede transitar por varios sectores (aserradero, cámara, re-aserrío, remanufactura, etc.); no está atado exclusivamente al aserradero.',
          'Cuando un proceso de producción genera un nuevo código QR para el mismo paquete físico, el código anterior debe quedar inhabilitado en el sistema, sin importar en qué módulo se hubiera creado ese QR anterior.',
        ],
      },
    ],
  },
  {
    slug: 'ventas-salidas',
    title: 'Salidas',
    summary: 'Registro operativo de salidas de paquetes; no reemplaza al ERP.',
    href: '/dashboard/ventas-salidas',
    sections: [
      {
        heading: 'Propósito',
        paragraphs: [
          'Este módulo documenta en planta las salidas asociadas a paquetes. Sirve para trazabilidad y control interno.',
          'Un documento puede estar en borrador o confirmado según el flujo de tu proceso.',
        ],
        tips: [
          'Revisa el estado en la tabla antes de dar por cerrada una operación.',
        ],
      },
    ],
  },
  {
    slug: 'recepcion',
    title: 'Recepción de trozos',
    summary: 'Cómo registrar ingreso de trozos y volúmenes.',
    href: '/dashboard/recepcion',
    sections: [
      {
        heading: 'Registro',
        paragraphs: [
          'Completa los datos del camión o lote, medidas y volúmenes según el formulario. Guarda cuando la información esté verificada.',
          'Los KPIs del día (m³ JAS, diámetros, etc.) se actualizan con los registros válidos.',
        ],
      },
      {
        heading: 'Buenas prácticas',
        paragraphs: [
          'Confirma medidas y RUT/proveedor antes de guardar para evitar correcciones posteriores.',
        ],
      },
    ],
  },
  {
    slug: 'descortezado',
    title: 'Descortezado',
    summary: 'Registro del proceso de descortezado y métricas del día.',
    href: '/dashboard/descortezado',
    sections: [
      {
        heading: 'Flujo típico',
        paragraphs: [
          'Crea un nuevo registro o edita uno existente según las acciones disponibles en la pantalla.',
          'Los resúmenes de m³ y rechazo ayudan a revisar el turno; expórtalos si la pantalla ofrece exportación.',
        ],
      },
    ],
  },
  {
    slug: 'aserradero',
    title: 'Aserradero (consumo y producción)',
    summary: 'Ingreso de trozos al aserradero y registro de producción de paquetes.',
    href: '/dashboard/aserrio/consumo',
    sections: [
      {
        heading: 'Consumo',
        paragraphs: [
          'Registra el ingreso de trozos al proceso de aserradero con fecha y máquina correctas.',
          'El historial permite filtrar por fechas y, si está disponible, exportar a Excel para análisis.',
        ],
      },
      {
        heading: 'Producción',
        paragraphs: [
          'Al registrar producción, vinculá producto, máquina y cantidades según el formulario.',
          'Si el sistema exige motivo cuando la cantidad es menor a la esperada, complétalo para poder guardar.',
        ],
      },
    ],
  },
  {
    slug: 're-aserradero',
    title: 'Re-aserrío',
    summary: 'Consumo de paquetes de aserradero y producción de re-aserrío.',
    href: '/dashboard/reaserrio/consumo',
    sections: [
      {
        heading: 'Consumo',
        paragraphs: [
          'Agrega paquetes escaneando o ingresando el código QR o etiqueta del paquete producido en aserradero.',
          'Revisa el detalle antes de eliminar un registro; la acción suele ser definitiva.',
        ],
      },
      {
        heading: 'Producción',
        paragraphs: [
          'Completa máquina, producto y volúmenes. Usa las acciones de etiqueta o QR si el flujo lo requiere.',
        ],
      },
    ],
  },
  {
    slug: 'camara',
    title: 'Cámara de secado',
    summary: 'Ingresos a cámara y salidas / producción asociada.',
    href: '/dashboard/camara-secado/consumo',
    sections: [
      {
        heading: 'Consumo (ingresos)',
        paragraphs: [
          'Registra el ingreso de paquetes a cámara con los datos que pida el formulario (fechas, paquete, etc.).',
        ],
      },
      {
        heading: 'Producción / salidas',
        paragraphs: [
          'En la vista de producción confirma salidas o estados según corresponda al proceso de tu planta.',
        ],
      },
    ],
  },
  {
    slug: 'remanufacturas',
    title: 'Remanufacturas',
    summary: 'Sectores 1 y 2: consumo y producción.',
    href: '/dashboard/remanufacturas/sector/1/consumo',
    sections: [
      {
        heading: 'Organización',
        paragraphs: [
          'Cada sector tiene pantallas separadas de consumo y producción. Usa el menú lateral para el sector y tipo correctos.',
        ],
      },
      {
        heading: 'Registros',
        paragraphs: [
          'Los formularios suelen incluir líneas de detalle (paquetes, cantidades). Guarda solo cuando los totales coincidan con lo físico.',
        ],
      },
    ],
  },
  {
    slug: 'maestros',
    title: 'Maestros y administración',
    summary: 'Proveedores, productos, máquinas, usuarios, etc. Solo administradores.',
    href: '/dashboard/proveedores',
    sections: [
      {
        heading: 'Acceso',
        paragraphs: [
          'Las rutas bajo “Maestros” (proveedores, categorías, trozos, máquinas, usuarios, etc.) están restringidas al rol administrador.',
          'Si necesitás alta de usuario o cambio de permisos, pedilo a quien administre SIGO en tu empresa.',
        ],
      },
      {
        heading: 'Usuarios y permisos',
        paragraphs: [
          'Un administrador puede definir qué vistas del menú ve cada usuario (además del dashboard).',
          'El RUT se usa como identificador de inicio de sesión; la contraseña debe cumplir la política definida por el administrador.',
        ],
      },
    ],
  },
]

export function getHelpArticle(slug: string): HelpArticle | undefined {
  return DASHBOARD_HELP_ARTICLES.find((a) => a.slug === slug)
}

export function getHelpSlugs(): string[] {
  return DASHBOARD_HELP_ARTICLES.map((a) => a.slug)
}
