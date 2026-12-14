/** Invariantes del módulo satelital. Uso: npm run satelital:check */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { RANGOS, colorCapa, type SpectralLayerId } from '../../src/features/inteligenciaSatelital/data/capas.ts';
import {
  REGIONAL_HEALTH_BARS, SUPERFICIE_TOTAL, SATELLITE_SOURCES, SAT_POLYGONS, SPECTRAL_LAYERS,
  poligonosConAlerta, promedioNdvi, superficieSinDiscrepancia,
} from '../../src/features/inteligenciaSatelital/data/satelital.dummy.ts';

// Cada satélite solo ofrece lo que sus sensores permiten.
const capas = Object.fromEntries(SATELLITE_SOURCES.map(s => [s.id, s.capas]));
for (const s of SATELLITE_SOURCES) {
  assert.ok(s.capas.length > 0, `${s.id} sin capas`);
  for (const c of s.capas) assert.ok(SPECTRAL_LAYERS.some(l => l.id === c), `${s.id}: capa ${c} inexistente`);
}
const ofrecen = (c: SpectralLayerId) => Object.keys(capas).filter(id => capas[id].includes(c)).sort();
assert.deepEqual(ofrecen('ndwi'), ['landsat', 'sentinel2'], 'NDWI requiere SWIR');
assert.deepEqual(ofrecen('ndre'), ['planet', 'sentinel2'], 'NDRE requiere RedEdge');
assert.deepEqual(ofrecen('lst'), ['landsat', 'planet'], 'LST requiere térmica o producto derivado');
assert.deepEqual(capas.sar, ['frontera'], 'El radar no calcula índices ópticos');

// Rangos ascendentes y temperatura sin invertir.
for (const [capa, rangos] of Object.entries(RANGOS)) {
  for (let i = 1; i < rangos.length; i++) assert.ok(rangos[i].desde > rangos[i - 1].desde, `${capa}: rangos desordenados`);
}
assert.equal(colorCapa('lst', 18), '#0EA5E9');
assert.equal(colorCapa('lst', 41), '#DC2626');
assert.equal(colorCapa('ndvi', 0.72), '#15803D');

// Textos y cifras contra los datos.
assert.equal(promedioNdvi(2).toFixed(2), '0.57');
assert.equal(poligonosConAlerta(), 5);
assert.equal(superficieSinDiscrepancia().toFixed(1), '89.4');
assert.equal(REGIONAL_HEALTH_BARS.reduce((a, b) => a + b.hectareas, 0), SUPERFICIE_TOTAL);
const p02 = SAT_POLYGONS.find(p => p.id === 'P-02')!;
const caida = (p02.snapshots[2].ndwi - p02.snapshots[1].ndwi).toFixed(2);
assert.ok(p02.anomalia.includes(`(${caida} en 15 días)`), `Texto de P-02 no coincide con ${caida}`);
for (const id of ['P-02', 'P-08']) {
  const p = SAT_POLYGONS.find(x => x.id === id)!;
  const alza = `+${(p.snapshots[2].lst - p.snapshots[1].lst).toFixed(1)} °C en 15 días`;
  assert.ok(p.anomalia.includes(alza), `Texto de ${id} no coincide con ${alza}`);
}
for (const p of SAT_POLYGONS) assert.ok(p.claveSiap.startsWith('DEMO-'), `${p.id}: clave sin marca de demo`);

// Escena real.
const dir = new URL('../../public/assets/satelital/', import.meta.url);
const escena = JSON.parse(readFileSync(new URL('escena.json', dir), 'utf8'));
for (const capa of ['ndvi', 'ndwi', 'ndre'] as const) {
  const actuales = RANGOS[capa].map(r => [Number.isFinite(r.desde) ? r.desde : null, r.color]);
  assert.deepEqual(escena.rangos[capa], actuales, `${capa}: cambió la escala; correr npm run satelital:escena`);
}
assert.ok(escena.escenas.length > 0 && escena.atribucion.includes('Copernicus'));
for (const e of escena.escenas) {
  assert.ok(e.pixelesValidos >= 90, `${e.fecha}: demasiadas nubes en el recorte`);
  for (const vista of ['natural', 'ndvi', 'ndwi', 'ndre']) {
    const archivo = new URL(`${e.fecha}-${vista}.png`, dir);
    assert.ok(existsSync(archivo), `Falta ${e.fecha}-${vista}.png`);
    const png = readFileSync(archivo);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [escena.anchoPx, escena.altoPx]);
  }
  for (const capa of ['ndvi', 'ndwi', 'ndre'] as const) {
    const s = e.estadisticas[capa];
    assert.ok(s.min >= -1 && s.max <= 1 && s.promedio > s.min && s.promedio < s.max, `${e.fecha} ${capa} fuera de rango`);
    assert.equal(s.porcentajes.length, RANGOS[capa].length);
    assert.ok(Math.abs(s.porcentajes.reduce((a: number, b: number) => a + b, 0) - 100) <= 0.3, `${e.fecha} ${capa} no suma 100%`);
  }
}
console.log('OK: módulo satelital consistente');
