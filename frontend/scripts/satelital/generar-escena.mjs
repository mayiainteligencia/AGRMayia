/**
 * Genera la escena real de Sentinel-2 que muestra Inteligencia Satelital.
 * Uso: npm run satelital:escena   (requiere internet y Node >= 22.18)
 *
 * Lee solo los bloques necesarios de los GeoTIFF públicos de Earth Search
 * (sin cuenta ni clave) y guarda PNG + escena.json en public/assets/satelital.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { crc32, deflateSync, inflateSync } from 'node:zlib';
import { RANGOS, indiceRango } from '../../src/features/inteligenciaSatelital/data/capas.ts';

const STAC = 'https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/';
// Revisar a ojo cada escena: la máscara SCL no detecta toda la bruma (el 17-nov se descartó por eso).
const ESCENAS = ['S2C_13QFC_20261102_0_L2A', 'S2A_13QFC_20261114_0_L2A', 'S2B_13QFC_20261207_0_L2A'];
/** Recorte en UTM 13N (EPSG:32613), en metros y múltiplos de 20. */
const RECORTE = { este: 641000, norte: 2203000, ancho: 10000, alto: 6000 };
const W = RECORTE.ancho / 10;
const H = RECORTE.alto / 10;
const SALIDA = new URL('../../public/assets/satelital/', import.meta.url);
/** Clases SCL que se descartan: sin dato, defectuoso, sombra, sin clasificar, nubes y cirros. */
const SCL_INVALIDO = new Set([0, 1, 3, 7, 8, 9, 10]);

const archivos = [];

async function leerRango(url, ini, largo) {
  const r = await fetch(url, { headers: { Range: `bytes=${ini}-${ini + largo - 1}` } });
  if (r.status !== 206) throw new Error(`${url}: HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

/** Lector mínimo de COG: little-endian, en bloques, Deflate y predictor horizontal. */
async function leerRecorte(url, res) {
  const cab = await leerRango(url, 0, 65536);
  if (cab.toString('latin1', 0, 2) !== 'II' || cab.readUInt16LE(2) !== 42) throw new Error(`TIFF no soportado: ${url}`);
  const ifd = cab.readUInt32LE(4);
  const tags = new Map();
  for (let i = 0; i < cab.readUInt16LE(ifd); i++) {
    const p = ifd + 2 + i * 12;
    const tipo = cab.readUInt16LE(p + 2);
    const n = cab.readUInt32LE(p + 4);
    const tam = { 3: 2, 4: 4, 12: 8 }[tipo];
    if (!tam) continue;
    const base = n * tam <= 4 ? p + 8 : cab.readUInt32LE(p + 8);
    tags.set(cab.readUInt16LE(p), Array.from({ length: n }, (_, k) => {
      const o = base + k * tam;
      return tipo === 3 ? cab.readUInt16LE(o) : tipo === 4 ? cab.readUInt32LE(o) : cab.readDoubleLE(o);
    }));
  }
  const [comp, pred] = [tags.get(259)[0], tags.get(317)?.[0] ?? 1];
  if (comp !== 8 || pred !== 2) throw new Error(`Compresión no soportada: ${url}`);
  if ((tags.get(284)?.[0] ?? 1) !== 1 || tags.get(322)[0] !== tags.get(323)[0]) throw new Error(`Estructura no soportada: ${url}`);
  if (tags.get(33550)[0] !== res) throw new Error(`Resolución inesperada: ${url}`);

  const bytes = tags.get(258)[0] / 8;
  const canales = tags.get(277)[0];
  const tam = tags.get(322)[0];
  const porFila = Math.ceil(tags.get(256)[0] / tam);
  const [origenE, origenN] = [tags.get(33922)[3], tags.get(33922)[4]];
  const x0 = (RECORTE.este - origenE) / res;
  const y0 = (origenN - RECORTE.norte) / res;
  const w = RECORTE.ancho / res;
  const h = RECORTE.alto / res;
  if (x0 < 0 || y0 < 0 || x0 + w > tags.get(256)[0] || y0 + h > tags.get(257)[0]) throw new Error('Recorte fuera de la escena');

  const salida = new Uint16Array(w * h * canales);
  for (let ty = Math.floor(y0 / tam); ty <= Math.floor((y0 + h - 1) / tam); ty++) {
    for (let tx = Math.floor(x0 / tam); tx <= Math.floor((x0 + w - 1) / tam); tx++) {
      const t = ty * porFila + tx;
      if (!tags.get(325)[t]) continue; // bloque vacío = sin dato
      const b = inflateSync(await leerRango(url, tags.get(324)[t], tags.get(325)[t]));
      const px = bytes === 2 ? new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) : new Uint8Array(b);
      for (let f = 0; f < tam; f++) {
        for (let c = canales; c < tam * canales; c++) px[f * tam * canales + c] += px[f * tam * canales + c - canales];
      }
      for (let y = Math.max(y0, ty * tam); y < Math.min(y0 + h, (ty + 1) * tam); y++) {
        for (let x = Math.max(x0, tx * tam); x < Math.min(x0 + w, (tx + 1) * tam); x++) {
          for (let c = 0; c < canales; c++) {
            salida[((y - y0) * w + x - x0) * canales + c] = px[((y - ty * tam) * tam + x - tx * tam) * canales + c];
          }
        }
      }
    }
  }
  return salida;
}

function png(rgba) {
  const trozo = (tipo, datos) => {
    const cuerpo = Buffer.concat([Buffer.from(tipo, 'latin1'), datos]);
    const largo = Buffer.alloc(4);
    const crc = Buffer.alloc(4);
    largo.writeUInt32BE(datos.length);
    crc.writeUInt32BE(crc32(cuerpo));
    return Buffer.concat([largo, cuerpo, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const filas = Buffer.alloc(H * (W * 4 + 1));
  for (let y = 0; y < H; y++) filas.set(rgba.subarray(y * W * 4, (y + 1) * W * 4), y * (W * 4 + 1) + 1);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    trozo('IHDR', ihdr), trozo('IDAT', deflateSync(filas, { level: 9 })), trozo('IEND', Buffer.alloc(0)),
  ]);
}

const redondear = (n, d) => Number(n.toFixed(d));
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

async function procesar(id) {
  const r = await fetch(STAC + id);
  if (!r.ok) throw new Error(`${id}: HTTP ${r.status}`);
  const item = await r.json();
  const p = item.properties;
  if (p['proj:epsg'] !== 32613) throw new Error(`${id}: proyección inesperada`);
  // Si el ajuste radiométrico ya viene aplicado no se resta otra vez, aunque la banda
  // declare offset. Si no, se toma el de la banda: las escenas antiguas no tienen.
  const ajusteDe = asset => {
    const { scale = 0.0001, offset = 0 } = item.assets[asset]['raster:bands']?.[0] ?? {};
    return p['earthsearch:boa_offset_applied'] ? 0 : Math.round(-offset / scale);
  };
  const ajustes = new Set(['red', 'nir', 'rededge1', 'nir08', 'swir16'].map(ajusteDe));
  if (ajustes.size !== 1) throw new Error(`${id}: ajuste radiométrico distinto entre bandas`);
  const [ajuste] = ajustes;
  const leer = (asset, res) => leerRecorte(item.assets[asset].href, res);
  const [color, rojo, nir, borde, nir8a, swir, scl] = await Promise.all([
    leer('visual', 10), leer('red', 10), leer('nir', 10),
    leer('rededge1', 20), leer('nir08', 20), leer('swir16', 20), leer('scl', 20),
  ]);

  const en20 = i => Math.floor(Math.floor(i / W) / 2) * (W / 2) + Math.floor((i % W) / 2);
  const norm = (a, b) => {
    const [x, y] = [Math.max(a - ajuste, 0), Math.max(b - ajuste, 0)];
    return x + y === 0 ? 0 : (x - y) / (x + y);
  };
  const indices = {
    ndvi: i => norm(nir[i], rojo[i]),
    ndwi: i => norm(nir8a[en20(i)], swir[en20(i)]),
    ndre: i => norm(nir8a[en20(i)], borde[en20(i)]),
  };
  const valido = Uint8Array.from({ length: W * H }, (_, i) => (SCL_INVALIDO.has(scl[en20(i)]) || rojo[i] === 0 ? 0 : 1));
  const nValidos = valido.reduce((a, b) => a + b, 0);
  const fecha = p.datetime.slice(0, 10);

  const natural = new Uint8Array(W * H * 4).fill(255);
  for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) natural[i * 4 + c] = color[i * 3 + c];
  archivos.push([`${fecha}-natural.png`, png(natural)]);

  const estadisticas = {};
  for (const [capa, calcular] of Object.entries(indices)) {
    const paleta = RANGOS[capa].map(x => rgb(x.color));
    const imagen = new Uint8Array(W * H * 4);
    const conteo = paleta.map(() => 0);
    let [suma, min, max] = [0, Infinity, -Infinity];
    for (let i = 0; i < W * H; i++) {
      if (!valido[i]) continue; // transparente
      const v = calcular(i);
      const k = indiceRango(capa, v);
      imagen.set([...paleta[k], 255], i * 4);
      conteo[k]++;
      suma += v;
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
    archivos.push([`${fecha}-${capa}.png`, png(imagen)]);
    estadisticas[capa] = {
      promedio: redondear(suma / nValidos, 3), min: redondear(min, 3), max: redondear(max, 3),
      porcentajes: conteo.map(n => redondear((n / nValidos) * 100, 1)),
    };
  }
  const resumen = {
    id, fecha, satelite: p.platform, nubosidadEscena: redondear(p['eo:cloud_cover'], 1),
    pixelesValidos: redondear((nValidos / (W * H)) * 100, 1), estadisticas,
  };
  console.log(JSON.stringify(resumen));
  return resumen;
}

await mkdir(SALIDA, { recursive: true });
const escenas = [];
for (const id of ESCENAS) escenas.push(await procesar(id));
// Se escribe todo al final: un corte de red no deja imágenes y cifras mezcladas.
for (const [nombre, datos] of archivos) await writeFile(new URL(nombre, SALIDA), datos);
const rangos = Object.fromEntries(['ndvi', 'ndwi', 'ndre'].map(c => [c, RANGOS[c].map(r => [Number.isFinite(r.desde) ? r.desde : null, r.color])]));
await writeFile(new URL('escena.json', SALIDA), `${JSON.stringify({
  zona: 'Valle de Sayula, Jalisco',
  fuente: 'Copernicus Sentinel-2 L2A vía Earth Search (Element 84 / AWS Open Data)',
  atribucion: 'Contiene datos modificados de Copernicus Sentinel 2026',
  epsg: 32613, recorte: RECORTE, anchoPx: W, altoPx: H, rangos, escenas,
}, null, 2)}\n`);
