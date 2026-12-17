/**
 * Rangos y colores por capa. Única definición: la usan el visor simulado,
 * la escena real, la leyenda y scripts/satelital/*.
 */
export type SpectralLayerId = 'ndvi' | 'ndwi' | 'ndre' | 'lst' | 'frontera';

export interface RangoCapa {
  /** Límite inferior, incluido. El primer rango no tiene. */
  desde: number;
  color: string;
  etiqueta: string;
}

/** Ordenados de menor a mayor. */
export const RANGOS: Record<SpectralLayerId, RangoCapa[]> = {
  ndvi: [
    { desde: -Infinity, color: '#DC2626', etiqueta: '< 0.42 Bajo' },
    { desde: 0.42, color: '#D97706', etiqueta: '0.42 Medio' },
    { desde: 0.58, color: '#52B788', etiqueta: '0.58 Alto' },
    { desde: 0.72, color: '#15803D', etiqueta: '0.72 Muy alto' },
  ],
  ndwi: [
    { desde: -Infinity, color: '#B91C1C', etiqueta: '< -0.05 Seco' },
    { desde: -0.05, color: '#F59E0B', etiqueta: '-0.05 Bajo' },
    { desde: 0.1, color: '#38BDF8', etiqueta: '0.10 Medio' },
    { desde: 0.25, color: '#0284C7', etiqueta: '0.25 Húmedo' },
  ],
  ndre: [
    { desde: -Infinity, color: '#9333EA', etiqueta: '< 0.22 Bajo' },
    { desde: 0.22, color: '#FBBF24', etiqueta: '0.22 Medio' },
    { desde: 0.35, color: '#34D399', etiqueta: '0.35 Alto' },
    { desde: 0.48, color: '#047857', etiqueta: '0.48 Muy alto' },
  ],
  lst: [
    { desde: -Infinity, color: '#0EA5E9', etiqueta: '< 22 °C Fresco' },
    { desde: 22, color: '#10B981', etiqueta: '22 °C Templado' },
    { desde: 28, color: '#F59E0B', etiqueta: '28 °C Cálido' },
    { desde: 33, color: '#DC2626', etiqueta: '33 °C Estrés' },
  ],
  frontera: [
    { desde: -Infinity, color: '#475569', etiqueta: '< 30% Sin coincidencia' },
    { desde: 30, color: '#DC2626', etiqueta: '30% Baja' },
    { desde: 70, color: '#D97706', etiqueta: '70% Revisión' },
    { desde: 90, color: '#059669', etiqueta: '90% Coincide' },
  ],
};

export function indiceRango(capa: SpectralLayerId, valor: number): number {
  const rangos = RANGOS[capa];
  let i = rangos.length - 1;
  while (i > 0 && valor < rangos[i].desde) i--;
  return i;
}

export const colorCapa = (capa: SpectralLayerId, valor: number): string =>
  RANGOS[capa][indiceRango(capa, valor)].color;
