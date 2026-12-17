# Proveedores de imágenes y datos satelitales

Revisión del 14 de diciembre de 2026, hecha con búsquedas web. Confirmar precios y licencias antes de cotizar.

## Recomendación

Usar datos abiertos de Sentinel-2 para demos y primeros pilotos. Contratar a un proveedor solo cuando un cliente necesite más detalle, más frecuencia o temperatura y humedad de suelo listas para usar.

| Opción | Qué da | Costo encontrado | Decisión |
|---|---|---|---|
| [Earth Search](https://github.com/Element84/earth-search) (AWS / Element 84) | Catálogo de Sentinel-2, Sentinel-1 y Landsat | Gratis; Sentinel-2 [sin cuenta](https://registry.opendata.aws/sentinel-2-l2a-cogs/) | **En uso**: descarga manual por script, sin conexión en vivo |
| [Copernicus Data Space](https://documentation.dataspace.copernicus.eu/Quotas.html) (Sentinel Hub) | Índices y estadísticas por parcela vía API | 10,000 unidades al mes gratis | Siguiente paso para un piloto con parcelas |
| Landsat 8/9 | Temperatura superficial | Datos abiertos | Después |
| [WorldCereal](https://dataspace.copernicus.eu/node/2163) | Tipo de cultivo y riego, a 10 m | Abierto; mapas globales de 2021 | Evaluar para revisión de padrón |
| [Fields of The World](https://arxiv.org/abs/2409.16252v1) | Límites de parcelas | Abierto; licencia por revisar | Evaluar para revisión de padrón |
| [Agromonitoring](https://agromonitoring.com/price) | NDVI y clima por polígono | Gratis, £20 y £200 al mes | Alternativa rápida |
| [Google Earth Engine](https://cloud.google.com/earth-engine/pricing) | Análisis a gran escala | US$500 y US$2,000 al mes, o solo por uso | Solo a escala estatal |
| [Planet](https://www.planet.com/products/planetary-variables) | Imagen diaria de ~3 m, humedad, biomasa y temperatura | Variables: cotizar con ventas | Solo con cliente que lo pague |
| [EOSDA](https://eos.com/products/crop-monitoring/white-label) | Plataforma completa con marca blanca | [US$60,000 a 150,000 al año](https://aws.amazon.com/marketplace/pp/prodview-s2okmealyzbz6) | No integrar: es competidor |

## Qué significa para nuestra propuesta

- **Mostrar NDVI no nos distingue.** EOSDA ya publica casos en México con los fondos de aseguramiento [FONCOSPA](https://eos.com/es/blog/foncospa-usa-teledeteccion-en-los-seguros-agricolas/) y [FANCAMPO](https://eos.com/es/blog/fancampo-mexico-usa-teledeteccion-en-sus-seguros/). Nuestro valor está en cruzar la imagen con padrón, operación y alertas.
- **El Gobierno federal prepara su propio centro.** La ATDT anunció en octubre de 2025 un [Centro de Procesamiento de Imágenes Satelitales](https://www.gob.mx/atdt/comunicacion/mexico-impulsa-soberania-tecnologica-con-centro-de-procesamiento-de-imagenes-satelitales). Conviene presentarnos como la capa de decisión que aprovecha esas imágenes.
- **SPOT 7 dejó de operar el [17 de marzo de 2023](https://directory.eoportal.org/satellite-missions/spot-6-7).** Solo aporta archivo histórico.

## Por confirmar

1. Con el SIAP: si ERMEX sigue recibiendo imágenes y cómo se solicita acceso.
2. Con Copernicus Data Space: si la cuota gratuita permite uso comercial.
3. Licencias y calidad en México de WorldCereal y Fields of The World.
4. Forma de descarga de la banda térmica de Landsat.
5. Precio de EOSDA: verificar a qué producto corresponde cada anuncio de AWS Marketplace.
