import React, { useMemo, useState } from 'react';
import {
  Satellite, Layers, MapPin, ShieldCheck, Droplets, Thermometer,
  Sprout, AlertTriangle, CheckCircle2, Cpu, Database, Landmark,
  ScanLine, Clock, Radio, SlidersHorizontal,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import { Card } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { CustomTooltip } from '../../components/charts/CustomTooltip';
import {
  AgentStrip, LiveFeed, Sugerencia, useLiveFeed,
  type FeedEvent,
} from '../../components/command/CommandKit';
import { brandingConfig } from '../../config/branding';
import {
  SATELLITE_SOURCES,
  SPECTRAL_LAYERS,
  TIME_LABELS,
  SAT_POLYGONS,
  REGIONAL_HEALTH_BARS,
  PIPELINE_STEPS,
  GOV_USE_CASES,
  promedioNdvi,
  poligonosConAlerta,
  superficieSinDiscrepancia,
  SUPERFICIE_TOTAL,
  type SatSourceId,
  type TimeStepId,
  type SatPolygon,
  type PolygonStatus,
} from './data/satelital.dummy';
import { RANGOS, colorCapa, type SpectralLayerId } from './data/capas';
import { EscenaReal } from './EscenaReal';

const { colores } = brandingConfig;

/* ─── Helpers visuales por capa espectral ───────────────── */
function valorCapa(poly: SatPolygon, layer: SpectralLayerId, timeStep: TimeStepId): number {
  const snap = poly.snapshots[timeStep];
  return layer === 'frontera' ? snap.fronteraScore : snap[layer];
}

function getLayerMetricLabel(poly: SatPolygon, layer: SpectralLayerId, timeStep: TimeStepId): string {
  const s = poly.snapshots[timeStep];
  switch (layer) {
    case 'ndvi': return `NDVI ${s.ndvi.toFixed(2)}`;
    case 'ndwi': return `NDWI ${s.ndwi.toFixed(2)}`;
    case 'ndre': return `NDRE ${s.ndre.toFixed(2)}`;
    case 'lst': return `${s.lst.toFixed(1)} °C`;
    case 'frontera': return `${s.fronteraScore}% conf.`;
  }
}

const STATUS_BADGE: Record<PolygonStatus, { label: string; variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }> = {
  optimo:       { label: 'Óptimo',        variant: 'success' },
  estres:       { label: 'Estrés Hídrico', variant: 'warning' },
  fitosanitario:{ label: 'Fitosanitario', variant: 'info'    },
  siniestro:    { label: 'Siniestro',     variant: 'danger'  },
  discrepancia: { label: 'Discrepancia',  variant: 'neutral' },
};

const fmtMxn = (n: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n);

const INITIAL_FEED: FeedEvent[] = [
  { id: 1, sev: 'ok',   texto: 'Escena Sentinel-2 preparada — región de demostración', hora: '17:12:04' },
  { id: 2, sev: 'warn', texto: 'Aumento térmico de +4.4 °C en DEMO-0189 (Municipio B)',           hora: '17:14:22' },
  { id: 3, sev: 'crit', texto: 'Sin señal de cultivo en DEMO-0351 (Municipio F): verificar en campo',      hora: '17:18:45' },
  { id: 4, sev: 'info', texto: 'Sentinel-1 SAR usado como apoyo en zonas con nubes',         hora: '17:21:10' },
];

const FEED_PLANTILLAS: Omit<FeedEvent, 'id' | 'hora'>[] = [
  { sev: 'ok',   texto: 'Escena Sentinel-2 procesada — NDVI y NDWI actualizados' },
  { sev: 'warn', texto: 'Estrés hídrico progresivo detectado en Municipio B (P-02)' },
  { sev: 'crit', texto: 'Posible siniestro por helada en Municipio D: programar visita de campo' },
  { sev: 'info', texto: 'Padrón de demostración comparado con la cobertura observada' },
];

/* ═══════════════════════════════════════════════════
   COMPONENT
   ═══════════════════════════════════════════════════ */
export const InteligenciaSatelital: React.FC = () => {
  const [sourceId, setSourceId] = useState<SatSourceId>('sentinel2');
  const [layerId, setLayerId] = useState<SpectralLayerId>('ndvi');
  const [timeStep, setTimeStep] = useState<TimeStepId>(2);
  const [selectedPolyId, setSelectedPolyId] = useState<string>('P-02');
  const [showCloudMask, setShowCloudMask] = useState<boolean>(false);
  const [showScanline, setShowScanline] = useState<boolean>(true);
  const [activePipeline, setActivePipeline] = useState<number>(0);

  const source = useMemo(() => SATELLITE_SOURCES.find(s => s.id === sourceId)!, [sourceId]);
  const layer = useMemo(() => SPECTRAL_LAYERS.find(l => l.id === layerId)!, [layerId]);
  const elegirFuente = (id: SatSourceId) => {
    setSourceId(id);
    const { capas } = SATELLITE_SOURCES.find(s => s.id === id)!;
    if (!capas.includes(layerId)) setLayerId(capas[0]);
  };
  const timeInfo = TIME_LABELS[timeStep];
  const selectedPoly = useMemo(
    () => SAT_POLYGONS.find(p => p.id === selectedPolyId) ?? SAT_POLYGONS[0],
    [selectedPolyId],
  );
  const selectedSnap = selectedPoly.snapshots[timeStep];
  const tieneNdvi = source.capas.includes('ndvi');
  const sinEvidencia = selectedPoly.evidencia.filter(c => !source.capas.includes(c));

  const feed = useLiveFeed(FEED_PLANTILLAS, INITIAL_FEED, 4500, 8);

  /* KPIs dinámicos según fuente + momento temporal */
  const avgNdvi = promedioNdvi(timeStep).toFixed(2);
  const deltaNdvi = timeStep === 0 ? null : Number(avgNdvi) - Number(promedioNdvi((timeStep - 1) as TimeStepId).toFixed(2));

  /* Serie temporal para Recharts del polígono seleccionado */
  const polyChartData = useMemo(() => {
    const expected = [0.70, 0.73, 0.76, 0.78];
    return TIME_LABELS.map((t, i) => ({
      fecha: t.label,
      ndviReal: selectedPoly.snapshots[i].ndvi,
      ndviEsperado: expected[i],
      umbralSiniestro: 0.35,
    }));
  }, [selectedPoly]);

  const tableColumns: DataTableColumn<SatPolygon>[] = [
    {
      key: 'claveSiap',
      header: 'Clave demo',
      nowrap: true,
      render: r => (
        <span style={{ fontWeight: 700, color: colores.primario, fontFamily: 'monospace', fontSize: 12 }}>
          {r.claveSiap}
        </span>
      ),
    },
    {
      key: 'municipio',
      header: 'Municipio / Polígono',
      render: r => (
        <div>
          <div style={{ fontWeight: 600, color: colores.textoClaro }}>{r.municipio}</div>
          <div style={{ fontSize: 11, color: colores.textoOscuro }}>{r.nombre} · {r.hectareas} ha</div>
        </div>
      ),
    },
    {
      key: 'cultivoDeclarado',
      header: 'Declarado vs Satélite',
      render: r => (
        <div>
          <div style={{ fontSize: 12, color: colores.textoMedio }}>{r.cultivoDeclarado}</div>
          <div style={{ fontSize: 11, fontWeight: 600, color: r.status === 'discrepancia' || r.status === 'siniestro' ? colores.peligro : colores.secundario }}>
            → {r.cultivoDetectado}
          </div>
        </div>
      ),
    },
    {
      key: 'metric',
      header: layer.corto,
      align: 'right',
      nowrap: true,
      render: r => (
        <span style={{ fontWeight: 700, color: colores.textoClaro, fontVariantNumeric: 'tabular-nums' }}>
          {getLayerMetricLabel(r, layerId, timeStep)}
        </span>
      ),
    },
    {
      key: 'subsidioMxn',
      header: 'Apoyo simulado',
      align: 'right',
      nowrap: true,
      render: r => <span style={{ fontWeight: 600 }}>{fmtMxn(r.subsidioMxn)}</span>,
    },
    {
      key: 'status',
      header: 'Estado simulado',
      render: r => {
        const cfg = STATUS_BADGE[r.status];
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
      },
    },
    {
      key: 'inspect',
      header: 'Visor',
      align: 'right',
      render: r => (
        <button
          type="button"
          onClick={() => setSelectedPolyId(r.id)}
          style={{
            padding: '5px 10px',
            borderRadius: 8,
            border: `1px solid ${selectedPolyId === r.id ? colores.secundario : colores.borde}`,
            background: selectedPolyId === r.id ? colores.secundario : colores.fondoTerciario,
            color: selectedPolyId === r.id ? '#fff' : colores.textoMedio,
            fontSize: 11,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {selectedPolyId === r.id ? 'En foco' : 'Inspeccionar'}
        </button>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <style>{`
        @keyframes sat-sweep {
          0%   { transform: translateY(-100%); }
          100% { transform: translateY(440px); }
        }
        @keyframes sat-pulse {
          0%, 100% { opacity: 0.9; }
          50%      { opacity: 0.45; }
        }
        .sat-poly {
          cursor: pointer;
          transition: opacity 0.2s ease, stroke-width 0.2s ease, filter 0.2s ease;
        }
        .sat-poly:hover {
          opacity: 0.96 !important;
          filter: brightness(1.12);
        }
        .sat-pill-btn {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 8px 13px;
          border-radius: 10px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text-2);
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.18s ease;
          font-family: inherit;
        }
        .sat-pill-btn:hover {
          border-color: #52B788;
          color: #2D6A4F;
        }
        .sat-pill-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .sat-pill-btn.is-active {
          background: linear-gradient(135deg, #1A3C2E 0%, #2D6A4F 100%);
          border-color: #52B788;
          color: #FFFFFF;
          box-shadow: 0 4px 12px rgba(26,60,46,0.28);
        }
        @media (max-width: 1023px) {
          .sat-viewer-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>

      {/* ════════════════════════════════════════════
          1. HERO GUBERNAMENTAL + MODELO BYOI
      ════════════════════════════════════════════ */}
      <div style={{
        background: 'linear-gradient(135deg, #091B12 0%, #143325 48%, #1E4D38 100%)',
        borderRadius: 20,
        padding: '28px 30px',
        position: 'relative',
        overflow: 'hidden',
        border: '1px solid rgba(82,183,136,0.22)',
        boxShadow: '0 12px 32px rgba(9,27,18,0.22)',
      }}>
        <div style={{
          position: 'absolute', top: -70, right: -50, width: 240, height: 240,
          borderRadius: '50%', background: 'rgba(82,183,136,0.08)',
          border: '1px solid rgba(82,183,136,0.16)', pointerEvents: 'none',
        }} />
        <div style={{
          position: 'relative', zIndex: 1,
          display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 20,
        }}>
          <div style={{ flex: '1 1 480px', minWidth: 0 }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '5px 13px', borderRadius: 20,
              background: 'rgba(82,183,136,0.16)', border: '1px solid rgba(82,183,136,0.32)',
              marginBottom: 12,
            }}>
              <Landmark size={13} color="#6EE7B7" />
              <span style={{ fontSize: 10.5, fontWeight: 800, color: '#6EE7B7', letterSpacing: '0.09em', textTransform: 'uppercase' }}>
                Propuesta Sector Público · Bring Your Own Imagery (BYOI)
              </span>
            </div>
            <h1 style={{ fontSize: 30, fontWeight: 800, color: '#FFFFFF', margin: '0 0 8px', letterSpacing: '-0.5px', lineHeight: 1.15 }}>
              Inteligencia Satelital &amp; Soberanía Territorial
            </h1>
            <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.72)', margin: 0, maxWidth: 700, lineHeight: 1.55 }}>
              Propuesta para conectar las imágenes satelitales a las que el Gobierno puede acceder (<strong>ERMEX SPOT</strong>,{' '}
              <strong>Copernicus Sentinel-2/SAR</strong> y <strong>PlanetScope</strong>) al cerebro{' '}
              <strong>MAYIA</strong> para apoyar la vigilancia de la frontera agrícola, la revisión de subsidios y la atención de siniestros.
            </p>
          </div>

          {/* Ficha técnica de la fuente conectada */}
          <div style={{
            flex: '0 1 330px',
            background: 'rgba(255,255,255,0.07)',
            border: '1px solid rgba(255,255,255,0.14)',
            backdropFilter: 'blur(10px)',
            borderRadius: 14,
            padding: '14px 18px',
            color: '#fff',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', color: '#6EE7B7', textTransform: 'uppercase' }}>
                Fuente Satelital Elegida
              </span>
              <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: 'rgba(16,185,129,0.2)', color: '#6EE7B7' }}>
                SIMULADA
              </span>
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 2 }}>{source.nombre}</div>
            <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.65)', marginBottom: 10 }}>{source.operador}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 11 }}>
              <div><span style={{ color: 'rgba(255,255,255,0.5)' }}>Resolución:</span> <strong>{source.resolucion}</strong></div>
              <div><span style={{ color: 'rgba(255,255,255,0.5)' }}>Revisita:</span> <strong>{source.revisita}</strong></div>
              <div><span style={{ color: 'rgba(255,255,255,0.5)' }}>Latencia:</span> <strong>{source.latencia}</strong></div>
              <div><span style={{ color: 'rgba(255,255,255,0.5)' }}>Costo imagen:</span> <strong>{source.costoGobierno}</strong></div>
            </div>
          </div>
        </div>
      </div>

      <div role="note" style={{
        display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 16px', borderRadius: 12,
        background: '#FFFBEB', border: '1px solid #F59E0B', color: '#92400E', fontSize: 12.5, lineHeight: 1.5,
      }}>
        <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>
          <strong>Demostración con datos simulados.</strong> Solo la sección «Escena real» usa imágenes satelitales reales.
          Los polígonos, productores, apoyos y alertas son ficticios y no describen a ningún predio ni beneficiario.
        </span>
      </div>

      <EscenaReal />

      {/* AgentStrip Jarvis */}
      <AgentStrip
        agente="BRAIN™ #S — Percepción Remota & Geointeligencia"
        rol="Motor Multi-Satelital"
        estado="Simulación"
        icon={Satellite}
        acciones={[
          `Ingestando teselas de ${source.nombre} (${source.resolucion})…`,
          `Calculando ${source.capas.map(c => SPECTRAL_LAYERS.find(l => l.id === c)!.corto).join(', ')} por polígono…`,
          'Comparando padrón de demostración contra cobertura observada…',
          'Señalando polígonos que conviene verificar en campo…',
        ]}
      />

      {/* Selector de Fuente Satelital */}
      <Card padding={16}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Radio size={16} color={colores.secundario} />
            <span style={{ fontSize: 13, fontWeight: 700, color: colores.textoClaro }}>
              Conector de Fuente Satelital (Simular flujo con constelación de Gobierno):
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {SATELLITE_SOURCES.map(s => (
              <button
                key={s.id}
                type="button"
                className={`sat-pill-btn ${sourceId === s.id ? 'is-active' : ''}`}
                onClick={() => elegirFuente(s.id)}
              >
                <Satellite size={13} />
                <span>{s.nombre}</span>
              </button>
            ))}
          </div>
        </div>
        <p style={{ margin: '10px 0 0', fontSize: 12, color: colores.textoOscuro }}>
          <strong>Valor agregado ({source.nombre}):</strong> {source.ventaja} · <strong>Bandas:</strong> {source.bandas} ·{' '}
          <strong>Nubosidad simulada:</strong> {source.nubosidadTipica}
        </p>
      </Card>

      {/* 4 KPIs */}
      <div className="rg-4">
        <StatCard
          id={101}
          label="Superficie Simulada"
          value={SUPERFICIE_TOTAL.toLocaleString('es-MX')}
          unit="ha"
          accentColor="#2D6A4F"
          icon={<Layers size={18} />}
        />
        <StatCard
          id={102}
          label="NDVI Promedio Simulado"
          value={tieneNdvi ? avgNdvi : 'n/d'}
          unit={!tieneNdvi ? 'esta fuente no lo mide' : deltaNdvi === null ? 'promedio' : `${deltaNdvi > 0 ? '+' : ''}${deltaNdvi.toFixed(2)} en 15 días`}
          accentColor="#059669"
          icon={<Sprout size={18} />}
        />
        <StatCard
          id={103}
          label="Polígonos con Alerta"
          value={String(poligonosConAlerta())}
          unit={`de ${SAT_POLYGONS.length} simulados`}
          accentColor="#D97706"
          icon={<AlertTriangle size={18} />}
        />
        <StatCard
          id={104}
          label="Superficie sin Discrepancia"
          value={superficieSinDiscrepancia().toFixed(1)}
          unit="% simulado"
          accentColor="#0284C7"
          icon={<ShieldCheck size={18} />}
        />
      </div>

      {/* ════════════════════════════════════════════
          2. VISOR SATELITAL MULTIESPECTRAL INTERACTIVO
      ════════════════════════════════════════════ */}
      <Card padding={20}>
        <SectionHeader
          title="Visor Territorial con Datos Simulados"
          subtitle="Selecciona una capa espectral, según lo que permita el satélite elegido, y recorre la línea temporal. El estado y el hallazgo corresponden siempre al pase actual"
          action={
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`sat-pill-btn ${showCloudMask ? 'is-active' : ''}`}
                onClick={() => setShowCloudMask(v => !v)}
              >
                <SlidersHorizontal size={12} />
                <span>{showCloudMask ? 'Ocultar Fusión SAR Anti-Nubes' : 'Simular Nubes + Fusión SAR'}</span>
              </button>
              <button
                type="button"
                className={`sat-pill-btn ${showScanline ? 'is-active' : ''}`}
                onClick={() => setShowScanline(v => !v)}
              >
                <ScanLine size={12} />
                <span>Escaneo Orbital</span>
              </button>
            </div>
          }
        />

        {/* Selector de Capa Espectral / Variable Planetaria */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {SPECTRAL_LAYERS.map(l => (
            <button
              key={l.id}
              type="button"
              className={`sat-pill-btn ${layerId === l.id ? 'is-active' : ''}`}
              disabled={!source.capas.includes(l.id)}
              title={source.capas.includes(l.id) ? undefined : `${source.nombre} no ofrece esta capa`}
              onClick={() => setLayerId(l.id)}
            >
              {l.id === 'ndvi' && <Sprout size={13} />}
              {l.id === 'ndwi' && <Droplets size={13} />}
              {l.id === 'ndre' && <Layers size={13} />}
              {l.id === 'lst' && <Thermometer size={13} />}
              {l.id === 'frontera' && <ShieldCheck size={13} />}
              <span>{l.nombre}</span>
            </button>
          ))}
        </div>

        {/* Barra de fórmula física + variable equivalente Planet */}
        <div style={{
          display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
          gap: 10, padding: '10px 14px', borderRadius: 10,
          background: colores.fondoTerciario, border: `1px solid ${colores.borde}`,
          marginBottom: 16, fontSize: 12,
        }}>
          <div style={{ color: colores.textoMedio }}>
            <strong style={{ color: colores.textoClaro }}>{layer.nombre}:</strong> {layer.descripcion}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <Badge variant="info">{layer.variablePlanet}</Badge>
            <code style={{
              padding: '3px 8px', borderRadius: 6,
              background: colores.fondoSecundario, border: `1px solid ${colores.borde}`,
              fontSize: 11, fontWeight: 700, color: colores.secundario,
            }}>
              {layer.formula}
            </code>
          </div>
        </div>

        {/* Layout Visor (Izq) + Ficha Diagnóstica Polígono (Der) */}
        <div
          className="sat-viewer-grid"
          style={{ display: 'grid', gridTemplateColumns: '1.55fr 1fr', gap: 18, alignItems: 'stretch' }}
        >
          {/* Mapa SVG interactivo */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{
              position: 'relative',
              borderRadius: 16,
              overflow: 'hidden',
              background: 'radial-gradient(circle at 30% 25%, #162E22 0%, #0A1811 70%, #06100B 100%)',
              border: '1px solid rgba(82,183,136,0.3)',
              boxShadow: 'inset 0 0 40px rgba(0,0,0,0.45)',
            }}>
              {/* HUD superior sobre mapa */}
              <div style={{
                position: 'absolute', top: 10, left: 12, right: 12, zIndex: 4,
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                pointerEvents: 'none', flexWrap: 'wrap', gap: 8,
              }}>
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  padding: '4px 10px', borderRadius: 20,
                  background: 'rgba(9,27,18,0.82)', border: '1px solid rgba(82,183,136,0.35)',
                  color: '#D1FAE5', fontSize: 10.5, fontWeight: 700, fontFamily: 'monospace',
                }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#52B788', animation: 'sat-pulse 1.6s infinite' }} />
                  SIMULACIÓN · {source.resolucion}
                </div>
                <div style={{
                  padding: '4px 10px', borderRadius: 20,
                  background: 'rgba(9,27,18,0.82)', border: '1px solid rgba(255,255,255,0.16)',
                  color: '#fff', fontSize: 10.5, fontWeight: 600,
                }}>
                  {timeInfo.tag} · {timeInfo.fecha}
                </div>
              </div>

              <svg viewBox="0 0 800 440" style={{ width: '100%', height: 'auto', display: 'block' }}>
                <defs>
                  <pattern id="satGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(82,183,136,0.12)" strokeWidth="0.7" />
                  </pattern>
                  <linearGradient id="scanGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgba(82,183,136,0)" />
                    <stop offset="50%" stopColor="rgba(82,183,136,0.32)" />
                    <stop offset="100%" stopColor="rgba(82,183,136,0)" />
                  </linearGradient>
                </defs>

                {/* Fondo ortofoto estilizado + cuadrícula UTM */}
                <rect width="800" height="440" fill="url(#satGrid)" />

                {/* Cauce de río / canal principal de riego */}
                <path
                  d="M 10,162 Q 210,152 435,156 T 790,188"
                  fill="none"
                  stroke="#38BDF8"
                  strokeOpacity="0.35"
                  strokeWidth="6"
                  strokeDasharray="10 5"
                />
                <path
                  d="M 465,20 Q 470,220 428,430"
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="2.5"
                />

                {/* Polígonos catastrales agrícolas */}
                {SAT_POLYGONS.map(poly => {
                  const fill = colorCapa(layerId, valorCapa(poly, layerId, timeStep));
                  const isSel = poly.id === selectedPolyId;
                  return (
                    <g key={poly.id} onClick={() => setSelectedPolyId(poly.id)}>
                      <polygon
                        className="sat-poly"
                        points={poly.points}
                        fill={fill}
                        fillOpacity={isSel ? 0.88 : 0.68}
                        stroke={isSel ? '#FFFFFF' : 'rgba(255,255,255,0.55)'}
                        strokeWidth={isSel ? 3.2 : 1.3}
                        strokeDasharray={poly.status === 'discrepancia' ? '6 3' : undefined}
                      />
                      {/* Etiqueta dentro del polígono */}
                      <rect
                        x={poly.cx - 48}
                        y={poly.cy - 18}
                        width={96}
                        height={34}
                        rx={7}
                        fill="rgba(9,27,18,0.82)"
                        stroke={isSel ? '#6EE7B7' : 'rgba(255,255,255,0.22)'}
                        strokeWidth={isSel ? 1.4 : 0.8}
                        style={{ pointerEvents: 'none' }}
                      />
                      <text
                        x={poly.cx}
                        y={poly.cy - 3}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="10.5"
                        fontWeight="700"
                        style={{ pointerEvents: 'none', fontFamily: 'monospace' }}
                      >
                        {poly.municipio}
                      </text>
                      <text
                        x={poly.cx}
                        y={poly.cy + 11}
                        textAnchor="middle"
                        fill="#6EE7B7"
                        fontSize="10"
                        fontWeight="700"
                        style={{ pointerEvents: 'none' }}
                      >
                        {getLayerMetricLabel(poly, layerId, timeStep)}
                      </text>
                    </g>
                  );
                })}

                {/* Simulación de máscara de nubes + reconstrucción Radar SAR */}
                {showCloudMask && (
                  <g style={{ pointerEvents: 'none' }}>
                    <ellipse cx="305" cy="115" rx="115" ry="52" fill="rgba(226,232,240,0.22)" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="5 4" />
                    <ellipse cx="590" cy="260" rx="105" ry="48" fill="rgba(226,232,240,0.22)" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="5 4" />
                    <text x="305" y="118" textAnchor="middle" fill="#E0F2FE" fontSize="10.5" fontWeight="700">
                      NUBE ENMASCARADA → FUSIÓN SAR ACTIVA
                    </text>
                    <text x="590" y="263" textAnchor="middle" fill="#E0F2FE" fontSize="10.5" fontWeight="700">
                      NUBE ENMASCARADA → FUSIÓN SAR ACTIVA
                    </text>
                  </g>
                )}

                {/* Línea de escaneo orbital */}
                {showScanline && (
                  <rect
                    x="0"
                    y="0"
                    width="800"
                    height="24"
                    fill="url(#scanGrad)"
                    style={{ animation: 'sat-sweep 4.5s linear infinite', pointerEvents: 'none' }}
                  />
                )}
              </svg>

              {/* Leyenda inferior del visor */}
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '9px 14px', background: 'rgba(9,27,18,0.9)',
                borderTop: '1px solid rgba(82,183,136,0.2)', flexWrap: 'wrap', gap: 8,
              }}>
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.72)' }}>
                  Haz clic en cualquier polígono para ver su detalle
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, fontSize: 10.5, color: '#fff' }}>
                  {RANGOS[layerId].map(r => (
                    <span key={r.etiqueta} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ width: 10, height: 10, borderRadius: 3, background: r.color }} /> {r.etiqueta}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Selector Timeline Multitemporal */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
              padding: '10px 14px', borderRadius: 12,
              background: colores.fondoTerciario, border: `1px solid ${colores.borde}`,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: colores.textoClaro }}>
                <Clock size={14} color={colores.secundario} />
                <span>Serie Temporal:</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, flex: 1 }}>
                {TIME_LABELS.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    className={`sat-pill-btn ${timeStep === t.id ? 'is-active' : ''}`}
                    style={{ padding: '6px 11px', fontSize: 11.5 }}
                    onClick={() => setTimeStep(t.id)}
                  >
                    <span>{t.label}</span>
                    <span style={{ opacity: 0.75, fontSize: 10 }}>({t.fecha})</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Ficha Diagnóstica Satelital del Polígono Seleccionado */}
          <div style={{
            background: colores.fondoTerciario,
            border: `1px solid ${colores.borde}`,
            borderRadius: 16,
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <MapPin size={14} color={colores.secundario} />
                  <span style={{ fontSize: 11, fontWeight: 800, color: colores.secundario, fontFamily: 'monospace' }}>
                    {selectedPoly.claveSiap} · {selectedPoly.id}
                  </span>
                </div>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: colores.textoClaro }}>
                  {selectedPoly.nombre}
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: 12, color: colores.textoOscuro }}>
                  {selectedPoly.municipio} · {selectedPoly.cooperativa}
                </p>
              </div>
              <Badge variant={STATUS_BADGE[selectedPoly.status].variant}>
                {STATUS_BADGE[selectedPoly.status].label}
              </Badge>
            </div>

            {/* Datos Catastrales vs Satélite */}
            <div style={{
              display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10,
              padding: 12, borderRadius: 12,
              background: colores.fondoSecundario, border: `1px solid ${colores.borde}`,
            }}>
              <div>
                <div style={{ fontSize: 10, color: colores.textoOscuro, textTransform: 'uppercase', fontWeight: 700 }}>Superficie / Régimen</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: colores.textoClaro, marginTop: 2 }}>
                  {selectedPoly.hectareas} ha · {selectedPoly.modalidad}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 10, color: colores.textoOscuro, textTransform: 'uppercase', fontWeight: 700 }}>Apoyo / Subsidio</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: colores.textoClaro, marginTop: 2 }}>
                  {fmtMxn(selectedPoly.subsidioMxn)}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 10, color: colores.textoOscuro, textTransform: 'uppercase', fontWeight: 700 }}>Cultivo Declarado</div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: colores.textoMedio, marginTop: 2 }}>
                  {selectedPoly.cultivoDeclarado}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 10, color: colores.textoOscuro, textTransform: 'uppercase', fontWeight: 700 }}>Detectado por Satélite</div>
                <div style={{
                  fontSize: 12.5, fontWeight: 700, marginTop: 2,
                  color: selectedPoly.status === 'optimo' ? colores.exito : colores.peligro,
                }}>
                  {selectedPoly.cultivoDetectado}
                </div>
              </div>
            </div>

            {/* 4 métricas espectrales instantáneas */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              {[
                { id: 'ndvi' as const, k: 'NDVI', v: selectedSnap.ndvi.toFixed(2), ok: selectedSnap.ndvi >= 0.58 },
                { id: 'ndwi' as const, k: 'NDWI', v: selectedSnap.ndwi.toFixed(2), ok: selectedSnap.ndwi >= 0.1 },
                { id: 'ndre' as const, k: 'NDRE', v: selectedSnap.ndre.toFixed(2), ok: selectedSnap.ndre >= 0.35 },
                { id: 'lst' as const, k: 'LST',  v: `${selectedSnap.lst.toFixed(1)}°`, ok: selectedSnap.lst < 33 },
              ].map(m => ({ ...m, hay: source.capas.includes(m.id) })).map(m => (
                <div key={m.k} style={{
                  padding: '9px 6px', borderRadius: 10, textAlign: 'center',
                  background: colores.fondoSecundario,
                  border: `1px solid ${!m.hay ? colores.borde : m.ok ? 'rgba(5,150,105,0.25)' : 'rgba(220,38,38,0.3)'}`,
                }}>
                  <div style={{ fontSize: 9.5, fontWeight: 700, color: colores.textoOscuro }}>{m.k}</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: !m.hay ? colores.textoOscuro : m.ok ? colores.exito : colores.peligro, marginTop: 2 }}>
                    {m.hay ? m.v : 'n/d'}
                  </div>
                </div>
              ))}
            </div>

            {/* Diagnóstico y acción sugerida */}
            <div style={{
              padding: 13, borderRadius: 12,
              background: colores.fondoSecundario,
              borderLeft: `3.5px solid ${selectedPoly.status === 'optimo' ? colores.exito : selectedPoly.status === 'estres' ? colores.advertencia : colores.peligro}`,
            }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: colores.textoClaro, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
                Hallazgo Simulado · Pase Actual
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: colores.textoMedio, lineHeight: 1.45 }}>
                {selectedPoly.anomalia}
              </p>
              {sinEvidencia.length > 0 && (
                <p style={{ margin: '6px 0 0', fontSize: 11.5, color: colores.textoOscuro }}>
                  Se apoya en {sinEvidencia.map(c => SPECTRAL_LAYERS.find(l => l.id === c)!.corto).join(' y ')}, que viene de otra fuente: {source.nombre} no lo mide.
                </p>
              )}
              <Sugerencia key={selectedPoly.id} accion={selectedPoly.accionSugerida} />
            </div>
          </div>
        </div>
      </Card>

      {/* ════════════════════════════════════════════
          3. GRÁFICAS ANALÍTICAS (RECHARTS)
      ════════════════════════════════════════════ */}
      <div className="rg-2">
        <Card>
          <SectionHeader
            title={`NDVI Simulado en el Tiempo — ${selectedPoly.claveSiap}`}
            subtitle={tieneNdvi ? 'Datos simulados: NDVI contra curva esperada y umbral de referencia (0.35)' : `${source.nombre} no mide NDVI; la curva vendría de una fuente óptica`}
          />
          <div style={{ width: '100%', height: 250 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={polyChartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="satNdviGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#52B788" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#52B788" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="fecha" tick={{ fontSize: 11, fill: 'var(--text-3)' }} />
                <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: 'var(--text-3)' }} />
                <Tooltip content={<CustomTooltip />} />
                <ReferenceLine y={0.35} stroke="#DC2626" strokeDasharray="4 4" label={{ value: 'Umbral Siniestro (0.35)', fill: '#DC2626', fontSize: 10, position: 'insideTopRight' }} />
                <Area type="monotone" dataKey="ndviEsperado" name="Esperado Fenológico" stroke="#9CA3AF" strokeDasharray="5 5" fill="none" strokeWidth={2} />
                <Area type="monotone" dataKey="ndviReal" name="NDVI simulado" stroke="#2D6A4F" fill="url(#satNdviGrad)" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <SectionHeader
            title="Superficie Simulada por Estado"
            subtitle="Suma de los 9 polígonos de demostración, en hectáreas"
          />
          <div style={{ width: '100%', height: 250 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={REGIONAL_HEALTH_BARS} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="estado" tick={{ fontSize: 11, fill: 'var(--text-3)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-3)' }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="hectareas" name="Hectáreas" radius={[6, 6, 0, 0]}>
                  {REGIONAL_HEALTH_BARS.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* ════════════════════════════════════════════
          4. ARQUITECTURA DE IMPLEMENTACIÓN TÉCNICA (4 PASOS)
      ════════════════════════════════════════════ */}
      <Card>
        <SectionHeader
          title="Cómo se Implementa sobre las Imágenes del Gobierno (Arquitectura en 4 Etapas)"
          subtitle="Diseño propuesto, compatible con servidores on-premise de dependencias públicas o nube gubernamental"
        />
        <div className="rg-4">
          {PIPELINE_STEPS.map((st, idx) => {
            const isActive = activePipeline === idx;
            return (
              <button
                key={st.paso}
                type="button"
                onClick={() => setActivePipeline(idx)}
                style={{
                  textAlign: 'left',
                  padding: 16,
                  borderRadius: 14,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  background: isActive ? 'linear-gradient(135deg, rgba(26,60,46,0.12), rgba(82,183,136,0.08))' : colores.fondoTerciario,
                  border: `1.5px solid ${isActive ? colores.acento : colores.borde}`,
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{
                    fontSize: 11, fontWeight: 900, padding: '3px 9px', borderRadius: 20,
                    background: isActive ? colores.secundario : colores.fondoSecundario,
                    color: isActive ? '#fff' : colores.secundario,
                    border: `1px solid ${colores.borde}`,
                  }}>
                    FASE {st.paso}
                  </span>
                  {idx === 0 && <Database size={16} color={colores.secundario} />}
                  {idx === 1 && <Layers size={16} color={colores.info} />}
                  {idx === 2 && <Cpu size={16} color={colores.acentoBerry} />}
                  {idx === 3 && <CheckCircle2 size={16} color={colores.exito} />}
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: colores.textoClaro }}>{st.titulo}</div>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: colores.secundario }}>{st.subtitulo}</div>
                <p style={{ margin: 0, fontSize: 11.5, color: colores.textoOscuro, lineHeight: 1.45 }}>{st.detalle}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 'auto', paddingTop: 6 }}>
                  {st.tags.map(tag => (
                    <span key={tag} style={{
                      fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 6,
                      background: colores.fondoSecundario, border: `1px solid ${colores.borde}`,
                      color: colores.textoMedio,
                    }}>
                      {tag}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* ════════════════════════════════════════════
          5. CASOS DE USO DE GOBIERNO (BENCHMARK PLANET + SIAP)
      ════════════════════════════════════════════ */}
      <div className="rg-4">
        {GOV_USE_CASES.map(uc => (
          <Card key={uc.titulo} padding={18} style={{ borderTop: `3px solid ${colores.secundario}` }}>
            <div style={{ fontSize: 10.5, fontWeight: 800, color: colores.secundario, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
              {uc.impacto}
            </div>
            <h3 style={{ margin: '0 0 8px', fontSize: 14.5, fontWeight: 700, color: colores.textoClaro, lineHeight: 1.3 }}>
              {uc.titulo}
            </h3>
            <p style={{ margin: 0, fontSize: 12, color: colores.textoOscuro, lineHeight: 1.5 }}>
              {uc.descripcion}
            </p>
          </Card>
        ))}
      </div>

      {/* ════════════════════════════════════════════
          6. TABLA DE AUDITORÍA TERRITORIAL + TELEMETRÍA EN VIVO
      ════════════════════════════════════════════ */}
      <div className="rg-2-1" style={{ gap: 20 }}>
        <Card padding={0}>
          <div style={{ padding: '18px 22px 12px' }}>
            <SectionHeader
              title="Padrón de Demostración"
              subtitle="Haz clic en 'Inspeccionar' para enfocar el polígono en el visor superior"
              style={{ marginBottom: 0 }}
            />
          </div>
          <DataTable<SatPolygon>
            columns={tableColumns}
            rows={SAT_POLYGONS}
            rowKey={r => r.id}
            minWidth={720}
          />
        </Card>

        <LiveFeed items={feed} titulo="Actividad simulada" />
      </div>
    </div>
  );
};

export default InteligenciaSatelital;
