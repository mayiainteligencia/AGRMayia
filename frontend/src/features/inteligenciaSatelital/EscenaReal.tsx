import React, { useEffect, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { Badge } from '../../components/ui/Badge';
import { brandingConfig } from '../../config/branding';
import { RANGOS } from './data/capas';

const { colores } = brandingConfig;
const BASE = '/assets/satelital/';

type Indice = 'ndvi' | 'ndwi' | 'ndre';
type Vista = 'natural' | Indice;

interface Escena {
  id: string;
  fecha: string;
  nubosidadEscena: number;
  pixelesValidos: number;
  /** porcentajes sigue el orden de RANGOS[capa]. */
  estadisticas: Record<Indice, { promedio: number; porcentajes: number[] }>;
}
interface Manifiesto {
  zona: string;
  fuente: string;
  atribucion: string;
  anchoPx: number;
  altoPx: number;
  escenas: Escena[];
}

const VISTAS: { id: Vista; label: string; ayuda: string }[] = [
  { id: 'natural', label: 'Color natural', ayuda: 'La zona como se vería a simple vista. Lo blanco y rectangular son, en su mayoría, invernaderos y techos.' },
  { id: 'ndvi', label: 'NDVI', ayuda: 'Vigor de la vegetación. Un valor bajo no siempre es un cultivo dañado: también lo dan el pueblo, los invernaderos y el suelo sin sembrar.' },
  { id: 'ndwi', label: 'NDWI', ayuda: 'Agua contenida en la vegetación, no en el suelo. Los invernaderos pueden salir altos por el plástico. Calculado a 20 m.' },
  { id: 'ndre', label: 'NDRE', ayuda: 'Señal relacionada con la clorofila, útil para comparar el desarrollo de los cultivos. Calculado a 20 m.' },
];

const fmtFecha = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });

export const EscenaReal: React.FC = () => {
  const [datos, setDatos] = useState<Manifiesto | null>(null);
  const [error, setError] = useState(false);
  const [indice, setIndice] = useState<number | null>(null);
  const [vista, setVista] = useState<Vista>('natural');

  useEffect(() => {
    const control = new AbortController();
    fetch(`${BASE}escena.json`, { signal: control.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((m: Manifiesto) => setDatos(m))
      .catch(() => { if (!control.signal.aborted) setError(true); });
    return () => control.abort();
  }, []);

  if (!datos) {
    return (
      <Card padding={20}>
        <p style={{ margin: 0, fontSize: 13, color: colores.textoMedio }}>
          {error ? 'No se pudo cargar la escena real. El resto de la demostración sigue disponible.' : 'Cargando escena real…'}
        </p>
      </Card>
    );
  }

  const sel = indice ?? datos.escenas.length - 1;
  const escena = datos.escenas[sel];
  const info = VISTAS.find(v => v.id === vista)!;
  const est = vista === 'natural' ? null : escena.estadisticas[vista];

  return (
    <Card padding={20}>
      <SectionHeader
        title={`Escena real — ${datos.zona}`}
        subtitle="Imagen de Sentinel-2 e índices calculados por nosotros a partir de sus bandas"
        action={<Badge variant="success">DATO REAL</Badge>}
      />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {VISTAS.map(v => (
          <button key={v.id} type="button" aria-pressed={vista === v.id} className={`sat-pill-btn ${vista === v.id ? 'is-active' : ''}`} onClick={() => setVista(v.id)}>
            {v.label}
          </button>
        ))}
        <span style={{ width: 1, background: colores.borde, margin: '0 4px' }} />
        {datos.escenas.map((e, i) => (
          <button key={e.id} type="button" aria-pressed={sel === i} className={`sat-pill-btn ${sel === i ? 'is-active' : ''}`} onClick={() => setIndice(i)}>
            {fmtFecha(e.fecha)}
          </button>
        ))}
      </div>

      <div className="sat-viewer-grid" style={{ display: 'grid', gridTemplateColumns: '1.9fr 1fr', gap: 18 }}>
        <img
          src={`${BASE}${escena.fecha}-${vista}.png`}
          width={datos.anchoPx}
          height={datos.altoPx}
          alt={`${info.label} de ${datos.zona}, ${fmtFecha(escena.fecha)}`}
          style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 12, background: colores.fondoTerciario }}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 12.5, color: colores.textoMedio, lineHeight: 1.5 }}>
          <p style={{ margin: 0 }}>{info.ayuda}</p>
          {est && vista !== 'natural' && (
            <div>
              <div style={{ fontWeight: 700, color: colores.textoClaro, marginBottom: 8 }}>
                Promedio de la imagen: {est.promedio.toFixed(2)}
              </div>
              {RANGOS[vista].map((r, i) => (
                <div key={r.etiqueta} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, background: r.color, flexShrink: 0 }} />
                  <span style={{ flex: 1 }}>{r.etiqueta}</span>
                  <strong style={{ color: colores.textoClaro, fontVariantNumeric: 'tabular-nums' }}>{est.porcentajes[i].toFixed(1)}%</strong>
                </div>
              ))}
              <p style={{ margin: '8px 0 0', fontSize: 11.5, color: colores.textoOscuro }}>
                Incluye todo lo visible: cerro, pueblo, invernaderos y cultivos.
              </p>
            </div>
          )}
          <div style={{ marginTop: 'auto', fontSize: 11.5, color: colores.textoOscuro, overflowWrap: 'anywhere' }}>
            <div>Zona de 10 × 6 km · {escena.nubosidadEscena}% de nubes en la escena completa</div>
            <div>Píxeles utilizables según la máscara oficial: {escena.pixelesValidos}%</div>
            <div>Escena {escena.id}</div>
            <div>{datos.atribucion}. {datos.fuente}.</div>
          </div>
        </div>
      </div>
    </Card>
  );
};
