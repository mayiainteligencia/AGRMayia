/**
 * DATOS SIMULADOS: polígonos, productores, apoyos e índices son ficticios.
 * Las fichas de los satélites describen sensores reales; la nubosidad es simulada
 * y las latencias son aproximadas.
 * La escena real vive en public/assets/satelital (ver EscenaReal.tsx).
 */
import type { SpectralLayerId } from './capas.ts';

export type SatSourceId = 'ermex' | 'sentinel2' | 'landsat' | 'planet' | 'sar';
export type TimeStepId = 0 | 1 | 2 | 3; // 0: -30d, 1: -15d, 2: Actual, 3: Proyección +15d
export type PolygonStatus = 'optimo' | 'estres' | 'fitosanitario' | 'siniestro' | 'discrepancia';

export interface SatelliteSource {
  id: SatSourceId;
  nombre: string;
  operador: string;
  resolucion: string;
  revisita: string;
  bandas: string;
  costoGobierno: string;
  latencia: string;
  nubosidadTipica: string;
  ventaja: string;
  /** Capas que los sensores de esta fuente permiten calcular. */
  capas: SpectralLayerId[];
}

export interface SpectralLayer {
  id: SpectralLayerId;
  nombre: string;
  corto: string;
  formula: string;
  variablePlanet: string;
  descripcion: string;
  unidad: string;
}

export interface TimeSnapshot {
  ndvi: number;
  ndwi: number;
  ndre: number;
  lst: number; // °C
  fronteraScore: number; // 0-100 conformidad
}

export interface SatPolygon {
  id: string;
  claveSiap: string;
  nombre: string;
  municipio: string;
  cooperativa: string;
  hectareas: number;
  cultivoDeclarado: string;
  cultivoDetectado: string;
  modalidad: 'Riego' | 'Temporal';
  subsidioMxn: number;
  status: PolygonStatus;
  anomalia: string;
  /** Capas en que se apoya el texto de `anomalia`. */
  evidencia: SpectralLayerId[];
  accionSugerida: string;
  /** Puntos SVG en viewBox 0 0 800 440 */
  points: string;
  cx: number;
  cy: number;
  /** 4 momentos: [-30d, -15d, Actual, +15d IA] */
  snapshots: [TimeSnapshot, TimeSnapshot, TimeSnapshot, TimeSnapshot];
}

export const SATELLITE_SOURCES: SatelliteSource[] = [
  {
    id: 'ermex',
    nombre: 'ERMEX NG · SPOT 6 y archivo SPOT 7',
    operador: 'SADER / SIAP (vigencia por confirmar)',
    resolucion: '1.5 m Pan · 6 m Multi',
    revisita: 'Bajo demanda / Mosaico',
    bandas: 'R, G, B, NIR',
    costoGobierno: 'Sujeto a convenio',
    latencia: 'Por confirmar',
    nubosidadTipica: '12%',
    ventaja: 'Aprovecha el acervo de alta resolución del Gobierno. SPOT 7 dejó de operar en marzo de 2023: solo aporta archivo histórico.',
    capas: ['ndvi', 'frontera'],
  },
  {
    id: 'sentinel2',
    nombre: 'Copernicus Sentinel-2',
    operador: 'ESA · Programa Copernicus (Abierto)',
    resolucion: '10 m – 20 m',
    revisita: 'Cada 5 días',
    bandas: '13 bandas (NIR, RedEdge, SWIR)',
    costoGobierno: '$0 (Acceso libre STAC)',
    latencia: 'Horas (aprox.)',
    nubosidadTipica: '18%',
    ventaja: 'Bandas RedEdge y SWIR nativas para humedad de la vegetación (NDWI) y clorofila (NDRE). No mide temperatura.',
    capas: ['ndvi', 'ndwi', 'ndre', 'frontera'],
  },
  {
    id: 'landsat',
    nombre: 'Landsat 8/9',
    operador: 'NASA / USGS (Abierto)',
    resolucion: '30 m · térmica 100 m',
    revisita: 'Cada 8 días (ambos)',
    bandas: 'Visible, NIR, SWIR y térmica (sin RedEdge)',
    costoGobierno: '$0 (Datos abiertos)',
    latencia: 'Días (producto L2)',
    nubosidadTipica: '18%',
    ventaja: 'Única fuente abierta de esta lista con banda térmica para temperatura superficial (LST).',
    capas: ['ndvi', 'ndwi', 'lst', 'frontera'],
  },
  {
    id: 'planet',
    nombre: 'PlanetScope · Planetary Variables',
    operador: 'Planet Labs (Comercial / Convenio)',
    resolucion: '3.0 m (SkySat 0.5 m)',
    revisita: 'Diaria',
    bandas: '8 bandas con RedEdge (sin SWIR)',
    costoGobierno: 'Convenio / Bajo demanda',
    latencia: 'Mismo día (aprox.)',
    nubosidadTipica: '6% (compuesto diario)',
    ventaja: 'Frecuencia diaria dentro de la parcela. La temperatura, humedad de suelo y biomasa son productos derivados que se contratan aparte.',
    capas: ['ndvi', 'ndre', 'lst', 'frontera'],
  },
  {
    id: 'sar',
    nombre: 'Sentinel-1 SAR (Radar)',
    operador: 'ESA · Radar Banda C Todo-Clima',
    resolucion: '20 m (píxel de 10 m)',
    revisita: 'Cada 6–12 días',
    bandas: 'Polarización VV + VH (Microondas)',
    costoGobierno: '$0 (Acceso libre)',
    latencia: 'Horas (aprox.)',
    nubosidadTipica: '0% (atraviesa nubes)',
    ventaja: 'Observa aun con nubes, útil en temporada de lluvias. No calcula índices ópticos como NDVI.',
    capas: ['frontera'],
  },
];

export const SPECTRAL_LAYERS: SpectralLayer[] = [
  {
    id: 'ndvi',
    nombre: 'NDVI · Vigor Vegetativo',
    corto: 'NDVI',
    formula: '(NIR − Red) / (NIR + Red)',
    variablePlanet: 'Crop Biomass / Vigor',
    descripcion: 'Cuantifica densidad foliar y actividad fotosintética para detectar estrés de la vegetación.',
    unidad: 'índice',
  },
  {
    id: 'ndwi',
    nombre: 'NDWI · Humedad de la Vegetación',
    corto: 'NDWI',
    formula: '(NIR − SWIR) / (NIR + SWIR)',
    variablePlanet: 'Agua en dosel',
    descripcion: 'Estima el agua contenida en las hojas (variante de Gao, también llamada NDMI). No mide la humedad del suelo.',
    unidad: 'índice',
  },
  {
    id: 'ndre',
    nombre: 'NDRE · Clorofila y Nitrógeno',
    corto: 'NDRE',
    formula: '(NIR − RedEdge) / (NIR + RedEdge)',
    variablePlanet: 'Nutrición Foliar',
    descripcion: 'Señal relacionada con la clorofila, que orienta dónde revisar la nutrición del cultivo.',
    unidad: 'índice',
  },
  {
    id: 'lst',
    nombre: 'LST · Temperatura Superficial',
    corto: 'LST (°C)',
    formula: 'Banda térmica (TIR)',
    variablePlanet: 'Land Surface Temp',
    descripcion: 'Temperatura de la superficie a la hora del pase, útil para comparar zonas con posible estrés térmico.',
    unidad: '°C',
  },
  {
    id: 'frontera',
    nombre: 'Frontera Agrícola y Auditoría IA',
    corto: 'Auditoría Padrón',
    formula: 'Segmentación U-Net + Serie Temporal',
    variablePlanet: 'Field Boundaries',
    descripcion: 'Compara el cultivo declarado con la cobertura observada para decidir qué verificar en campo.',
    unidad: '% conf.',
  },
];

export const TIME_LABELS: { id: TimeStepId; label: string; fecha: string; tag: string }[] = [
  { id: 0, label: 'Hace 30 días', fecha: '09 Nov 2026', tag: 'Histórico T-30' },
  { id: 1, label: 'Hace 15 días', fecha: '24 Nov 2026', tag: 'Histórico T-15' },
  { id: 2, label: 'Pase Actual', fecha: '09 Dic 2026', tag: 'Escena Vigente' },
  { id: 3, label: 'Proyección +15d', fecha: '24 Dic 2026', tag: 'Pronóstico IA' },
];

export const SAT_POLYGONS: SatPolygon[] = [
  {
    id: 'P-01',
    claveSiap: 'DEMO-0142',
    nombre: 'Polígono Demo A',
    municipio: 'Municipio A',
    cooperativa: 'Organización Demo 01',
    hectareas: 420,
    cultivoDeclarado: 'Berries / Arándano',
    cultivoDetectado: 'Berries (Dosel Denso)',
    modalidad: 'Riego',
    subsidioMxn: 680000,
    status: 'optimo',
    anomalia: 'Sin anomalías — desarrollo fenológico +6% sobre media histórica.',
    evidencia: ['ndvi'],
    accionSugerida: 'Programar estimación de cosecha',
    points: '45,42 195,30 225,135 160,165 55,150',
    cx: 138,
    cy: 102,
    snapshots: [
      { ndvi: 0.72, ndwi: 0.28, ndre: 0.48, lst: 24.5, fronteraScore: 98 },
      { ndvi: 0.76, ndwi: 0.31, ndre: 0.51, lst: 25.1, fronteraScore: 99 },
      { ndvi: 0.81, ndwi: 0.33, ndre: 0.54, lst: 24.8, fronteraScore: 99 },
      { ndvi: 0.83, ndwi: 0.32, ndre: 0.55, lst: 25.3, fronteraScore: 99 },
    ],
  },
  {
    id: 'P-02',
    claveSiap: 'DEMO-0189',
    nombre: 'Polígono Demo B',
    municipio: 'Municipio B',
    cooperativa: 'Organización Demo 02',
    hectareas: 580,
    cultivoDeclarado: 'Maíz Blanco (Riego)',
    cultivoDetectado: 'Maíz (Estrés Hídrico)',
    modalidad: 'Riego',
    subsidioMxn: 840000,
    status: 'estres',
    anomalia: 'Caída de NDWI (-0.13 en 15 días) y +4.4 °C en 15 días en la capa térmica; revisar sistema de riego.',
    evidencia: ['ndwi', 'lst'],
    accionSugerida: 'Enviar brigada hídrica a verificar y valorar riego de auxilio',
    points: '215,34 395,28 425,130 245,148',
    cx: 320,
    cy: 86,
    snapshots: [
      { ndvi: 0.69, ndwi: 0.22, ndre: 0.44, lst: 26.2, fronteraScore: 95 },
      { ndvi: 0.58, ndwi: 0.04, ndre: 0.37, lst: 31.4, fronteraScore: 88 },
      { ndvi: 0.47, ndwi: -0.09, ndre: 0.29, lst: 35.8, fronteraScore: 79 },
      { ndvi: 0.38, ndwi: -0.16, ndre: 0.23, lst: 37.9, fronteraScore: 71 },
    ],
  },
  {
    id: 'P-03',
    claveSiap: 'DEMO-0214',
    nombre: 'Polígono Demo C',
    municipio: 'Municipio C',
    cooperativa: 'Organización Demo 03',
    hectareas: 310,
    cultivoDeclarado: 'Frambuesa / Zarzamora',
    cultivoDetectado: 'Berries (Vigor Alto)',
    modalidad: 'Riego',
    subsidioMxn: 510000,
    status: 'optimo',
    anomalia: 'Parcela dentro de frontera agrícola y con cobertura vegetal homogénea.',
    evidencia: ['ndvi'],
    accionSugerida: 'Mantener monitoreo automático cada 5 días (Sentinel-2)',
    points: '415,32 585,44 565,152 440,140',
    cx: 500,
    cy: 92,
    snapshots: [
      { ndvi: 0.74, ndwi: 0.30, ndre: 0.49, lst: 23.8, fronteraScore: 97 },
      { ndvi: 0.77, ndwi: 0.31, ndre: 0.52, lst: 24.0, fronteraScore: 98 },
      { ndvi: 0.79, ndwi: 0.34, ndre: 0.53, lst: 24.2, fronteraScore: 98 },
      { ndvi: 0.80, ndwi: 0.33, ndre: 0.54, lst: 24.6, fronteraScore: 98 },
    ],
  },
  {
    id: 'P-04',
    claveSiap: 'DEMO-0277',
    nombre: 'Polígono Demo D',
    municipio: 'Municipio D',
    cooperativa: 'Organización Demo 04',
    hectareas: 265,
    cultivoDeclarado: 'Maíz Temporal',
    cultivoDetectado: 'Pérdida Vegetativa Severa',
    modalidad: 'Temporal',
    subsidioMxn: 390000,
    status: 'siniestro',
    anomalia: 'Colapso abrupto de NDVI (0.64 → 0.21) tras helada atípica; candidato a revisión de seguro.',
    evidencia: ['ndvi'],
    accionSugerida: 'Programar verificación en campo para el dictamen de siniestro',
    points: '605,46 755,58 745,180 582,162',
    cx: 672,
    cy: 112,
    snapshots: [
      { ndvi: 0.64, ndwi: 0.19, ndre: 0.41, lst: 21.0, fronteraScore: 94 },
      { ndvi: 0.41, ndwi: -0.02, ndre: 0.24, lst: 16.4, fronteraScore: 62 },
      { ndvi: 0.21, ndwi: -0.18, ndre: 0.14, lst: 18.2, fronteraScore: 34 },
      { ndvi: 0.18, ndwi: -0.21, ndre: 0.12, lst: 19.5, fronteraScore: 28 },
    ],
  },
  {
    id: 'P-05',
    claveSiap: 'DEMO-0308',
    nombre: 'Polígono Demo E',
    municipio: 'Municipio E',
    cooperativa: 'Organización Demo 05',
    hectareas: 640,
    cultivoDeclarado: 'Caña / Maíz',
    cultivoDetectado: 'Vegetación con Foco Clorótico',
    modalidad: 'Riego',
    subsidioMxn: 920000,
    status: 'fitosanitario',
    anomalia: 'Anomalía espectral en banda RedEdge (NDRE 0.24): posible defoliación por plaga en borde oeste.',
    evidencia: ['ndre'],
    accionSugerida: 'Despachar dron de inspección focalizada y validar control biológico',
    points: '62,174 235,168 258,286 74,296',
    cx: 158,
    cy: 230,
    snapshots: [
      { ndvi: 0.73, ndwi: 0.25, ndre: 0.46, lst: 25.4, fronteraScore: 96 },
      { ndvi: 0.65, ndwi: 0.20, ndre: 0.34, lst: 27.1, fronteraScore: 91 },
      { ndvi: 0.56, ndwi: 0.16, ndre: 0.24, lst: 29.0, fronteraScore: 84 },
      { ndvi: 0.49, ndwi: 0.12, ndre: 0.19, lst: 30.4, fronteraScore: 76 },
    ],
  },
  {
    id: 'P-06',
    claveSiap: 'DEMO-0351',
    nombre: 'Polígono Demo F',
    municipio: 'Municipio F',
    cooperativa: 'Productor Demo 06',
    hectareas: 490,
    cultivoDeclarado: 'Sorgo (Subsidio Fertilizante)',
    cultivoDetectado: 'Suelo Desnudo / Sin Siembra',
    modalidad: 'Temporal',
    subsidioMxn: 715000,
    status: 'discrepancia',
    anomalia: 'Sin señal de cultivo activo en el ciclo; requiere verificación en campo.',
    evidencia: ['frontera'],
    accionSugerida: 'Solicitar verificación en campo y revisar la georreferencia',
    points: '264,174 446,164 468,282 280,290',
    cx: 366,
    cy: 226,
    snapshots: [
      { ndvi: 0.19, ndwi: -0.14, ndre: 0.13, lst: 36.2, fronteraScore: 18 },
      { ndvi: 0.18, ndwi: -0.16, ndre: 0.12, lst: 37.8, fronteraScore: 14 },
      { ndvi: 0.17, ndwi: -0.19, ndre: 0.11, lst: 38.9, fronteraScore: 11 },
      { ndvi: 0.16, ndwi: -0.22, ndre: 0.10, lst: 39.6, fronteraScore: 9 },
    ],
  },
  {
    id: 'P-07',
    claveSiap: 'DEMO-0402',
    nombre: 'Polígono Demo G',
    municipio: 'Municipio G',
    cooperativa: 'Usuarios de Riego Demo 07',
    hectareas: 730,
    cultivoDeclarado: 'Agave / Maíz Intercalado',
    cultivoDetectado: 'Cultivo Mixto Activo',
    modalidad: 'Riego',
    subsidioMxn: 1050000,
    status: 'optimo',
    anomalia: 'Uso eficiente de lámina de riego; dentro de umbral óptimo de evapotranspiración.',
    evidencia: ['ndwi'],
    accionSugerida: 'Mantener monitoreo y actualizar inventario',
    points: '482,172 738,196 720,308 494,292',
    cx: 608,
    cy: 242,
    snapshots: [
      { ndvi: 0.70, ndwi: 0.24, ndre: 0.47, lst: 27.2, fronteraScore: 96 },
      { ndvi: 0.73, ndwi: 0.26, ndre: 0.49, lst: 27.5, fronteraScore: 97 },
      { ndvi: 0.76, ndwi: 0.27, ndre: 0.51, lst: 27.9, fronteraScore: 98 },
      { ndvi: 0.78, ndwi: 0.26, ndre: 0.52, lst: 28.4, fronteraScore: 98 },
    ],
  },
  {
    id: 'P-08',
    claveSiap: 'DEMO-0449',
    nombre: 'Polígono Demo H',
    municipio: 'Municipio H',
    cooperativa: 'Organización Demo 08',
    hectareas: 515,
    cultivoDeclarado: 'Trigo / Hortalizas',
    cultivoDetectado: 'Hortalizas (Estrés Moderado)',
    modalidad: 'Riego',
    subsidioMxn: 620000,
    status: 'estres',
    anomalia: 'Temperatura superficial elevada en la capa térmica (+3.2 °C en 15 días); requiere recalibración de turnos de riego.',
    evidencia: ['lst'],
    accionSugerida: 'Reprogramar tandeo de canal y notificar vía WhatsApp a usuarios',
    points: '88,314 395,308 415,405 102,408',
    cx: 250,
    cy: 358,
    snapshots: [
      { ndvi: 0.68, ndwi: 0.21, ndre: 0.43, lst: 26.8, fronteraScore: 93 },
      { ndvi: 0.62, ndwi: 0.13, ndre: 0.39, lst: 29.4, fronteraScore: 89 },
      { ndvi: 0.54, ndwi: 0.05, ndre: 0.34, lst: 32.6, fronteraScore: 82 },
      { ndvi: 0.48, ndwi: -0.01, ndre: 0.30, lst: 34.1, fronteraScore: 78 },
    ],
  },
  {
    id: 'P-09',
    claveSiap: 'DEMO-0490',
    nombre: 'Polígono Demo I',
    municipio: 'Municipio I',
    cooperativa: 'Organización Demo 09',
    hectareas: 690,
    cultivoDeclarado: 'Caña de Azúcar',
    cultivoDetectado: 'Caña en Maduración',
    modalidad: 'Riego',
    subsidioMxn: 980000,
    status: 'optimo',
    anomalia: 'Maduración uniforme; biomasa estimada 94 t/ha, sin invasión a zona forestal.',
    evidencia: ['ndvi'],
    accionSugerida: 'Validar frontera agrícola y proyectar ventana de zafra',
    points: '436,308 725,320 712,408 446,406',
    cx: 580,
    cy: 360,
    snapshots: [
      { ndvi: 0.75, ndwi: 0.27, ndre: 0.50, lst: 26.4, fronteraScore: 98 },
      { ndvi: 0.77, ndwi: 0.28, ndre: 0.52, lst: 26.8, fronteraScore: 99 },
      { ndvi: 0.78, ndwi: 0.26, ndre: 0.53, lst: 27.1, fronteraScore: 99 },
      { ndvi: 0.77, ndwi: 0.24, ndre: 0.51, lst: 27.6, fronteraScore: 99 },
    ],
  },
];

const suma = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

export const promedioNdvi = (t: TimeStepId): number =>
  suma(SAT_POLYGONS.map(p => p.snapshots[t].ndvi)) / SAT_POLYGONS.length;

export const poligonosConAlerta = (): number => SAT_POLYGONS.filter(p => p.status !== 'optimo').length;

/** Porcentaje de la superficie de los polígonos que no presenta discrepancia. */
export const superficieSinDiscrepancia = (): number =>
  (suma(SAT_POLYGONS.filter(p => p.status !== 'discrepancia').map(p => p.hectareas)) /
    suma(SAT_POLYGONS.map(p => p.hectareas))) * 100;

const ESTADOS: { status: PolygonStatus; estado: string; color: string }[] = [
  { status: 'optimo', estado: 'Vigor Óptimo', color: '#059669' },
  { status: 'estres', estado: 'Estrés Hídrico', color: '#D97706' },
  { status: 'fitosanitario', estado: 'Fitosanitario', color: '#7C3AED' },
  { status: 'siniestro', estado: 'Siniestro', color: '#DC2626' },
  { status: 'discrepancia', estado: 'Discrepancia', color: '#475569' },
];

export const SUPERFICIE_TOTAL = suma(SAT_POLYGONS.map(p => p.hectareas));

export const REGIONAL_HEALTH_BARS = ESTADOS.map(({ status, estado, color }) => ({
  estado, color, hectareas: suma(SAT_POLYGONS.filter(p => p.status === status).map(p => p.hectareas)),
}));

export const PIPELINE_STEPS = [
  {
    paso: '01',
    titulo: 'Ingesta Soberana (BYOI)',
    subtitulo: 'Con imágenes ya disponibles',
    detalle: 'Conectores propuestos a escenas GeoTIFF / COG / STAC / WMS de ERMEX (SPOT), Copernicus Sentinel-2, Sentinel-1 SAR o Planet API.',
    tags: ['ERMEX SPOT', 'STAC / COG', 'WMS / GeoServer'],
  },
  {
    paso: '02',
    titulo: 'Pre-proceso y Fusión Multi-Sensor',
    subtitulo: 'Limpieza atmosférica + Anti-Nubes',
    detalle: 'Ortorrectificación, máscara automática de nubes/sombras y fusión con Radar SAR para dar continuidad en temporada de lluvias.',
    tags: ['Cloud Mask IA', 'Fusión SAR', 'Recorte Ejidal'],
  },
  {
    paso: '03',
    titulo: 'Motor IA Geo-Agronómico',
    subtitulo: 'BRAIN™ #S · Percepción Remota',
    detalle: 'Cálculo automatizado de índices (NDVI, NDWI, NDRE, LST) y segmentación de fronteras agrícolas con redes neuronales (U-Net / ViT).',
    tags: ['NDVI / NDWI / LST', 'U-Net Frontera', 'Detección Anomalías'],
  },
  {
    paso: '04',
    titulo: 'Acción de Política Pública',
    subtitulo: 'De píxeles a decisiones',
    detalle: 'Auditoría transparente de padrones, evidencia para seguros catastróficos y alertas tempranas por WhatsApp/SMS a productores.',
    tags: ['Auditoría Subsidios', 'Evidencia de Siniestros', 'Alertas Productor'],
  },
];

export const GOV_USE_CASES = [
  {
    titulo: 'Auditoría Transparente de Subsidios y Padrón',
    impacto: 'Focaliza verificaciones',
    descripcion: 'Cruza las coordenadas del padrón oficial de beneficiarios contra la firma espectral real del ciclo para señalar qué predios conviene verificar en campo antes de dispersar apoyos.',
  },
  {
    titulo: 'Apoyo al Dictamen de Siniestros Agroclimáticos',
    impacto: 'Evidencia antes / después',
    descripcion: 'Comparativa satelital Antes/Después de heladas, sequías o inundaciones para liberar fondos catastróficos y seguros agrícolas con evidencia complementaria a la visita de campo.',
  },
  {
    titulo: 'Seguridad Hídrica y Vigilancia de Cuencas',
    impacto: 'Seguimiento por temporada',
    descripcion: 'Monitoreo continuo de humedad de la vegetación (NDWI) y temperatura superficial (LST) para focalizar tandeos de riego y visitas de campo.',
  },
  {
    titulo: 'Soberanía Alimentaria y Frontera Agrícola',
    impacto: 'Planeación por municipio',
    descripcion: 'Pronóstico temprano de superficie sembrada y rendimiento por municipio para anticipar importaciones, reservas estratégicas y estabilidad de precios.',
  },
];
