# OBSIP · Observatorio de conectividad rural y 6G

Observatorio de Vigilancia Tecnológica y Prospectiva del curso Servicios e Innovación en Telecomunicaciones de la UNMSM. Proyecto reúne el atlas departamental del Perú, la supervisión de nodos rurales FWA y una simulación de conectividad e incidencias hasta 2035. Observatorio presenta un globo interactivo con artículos, patentes, noticias, hitos de IMT‑2030 y contexto bursátil. El [dashboard original de la semana 12](public/semana-12.html) queda disponible como archivo.

## Portafolio del Capstone

El [portafolio digital](docs/capstone/README.md) reúne la [hoja de ruta tecnológica](docs/capstone/roadmap.md), la [matriz TRL](docs/capstone/matriz-trl.md), el [dashboard de tendencias](docs/capstone/dashboard.md), el informe final y los avances del curso. Enlaza las demostraciones y las fichas de fuentes del sitio publicado.

## Desarrollo local

Desde la raíz del repositorio:

```bash
python3 -m http.server 8000 --directory public
```

Abre [localhost:8000](http://localhost:8000). El observatorio es estático y usa módulos JavaScript nativos.

| Ruta | Contenido |
| --- | --- |
| `public/index.html` | Supervisión rural y contexto del Perú |
| `public/observatorio.html` | Observatorio mundial 6G |
| `public/data/nodos.json` | Fuente predeterminada del inventario y las mediciones del piloto |
| `public/data/conectividad-peru.json` | Serie oficial INEI · ENAHO, mismo trimestre por año |
| `public/assets/` | Estilos, lectura de fuentes, gráficos y cálculos |
| `public/data/config.json` | Taxonomía, búsquedas y fuentes de noticias |
| `public/data/catalogo.json` | Evidencia revisada y fases fechadas con enlaces a las fuentes |
| `public/data/feeds.json` | Última captura de las consultas y estado por fuente |
| `public/data/market-baseline.json` | Rendimientos calculados para hitos seleccionados, con fechas de ventana y referencia |
| `scripts/` | Actualización de artículos, noticias y metadatos de patentes |

## Atlas departamental

La portada ofrece un mapa interactivo con selectores de departamento, capa, tecnología y alcance de cobertura. Las cifras se construyen a partir de registros clasificados como rurales del CSV de OSIPTEL. Una localidad cuenta cuando al menos un operador declara un porcentaje mayor a cero para la tecnología y el tipo de cobertura elegidos. Las estadísticas se calculan sobre centros poblados del archivo, sin ponderar por población ni asignar cobertura a todo el territorio de la localidad.

La capa de proyectos toma la hoja `2026-I` del inventario de MTC / PRONATEL. Los proyectos que abarcan más de un departamento aparecen en sus fichas y se cuentan una sola vez en el total nacional. La capa de color departamental usa los proyectos de alcance exclusivo; las fichas muestran la etapa y las notas de interrupción que publicó el MTC. Los límites simplificados provienen de geoBoundaries.

Para regenerar los JSON, descarga el CSV de [OSIPTEL](https://www.datosabiertos.gob.pe/dataset/porcentaje-de-cobertura-m%C3%B3vil-por-centro-poblado-empresa-operadora-y-tecnolog%C3%ADa), el XLSX de [MTC / PRONATEL](https://www.gob.pe/institucion/mtc/informes-publicaciones/345167-estadistica-proyectos-e-intervenciones-en-telecomunicaciones-pronatel) y el enlace `simplifiedGeometryGeoJSON` del [ADM1 de geoBoundaries](https://www.geoboundaries.org/api/current/gbOpen/PER/ADM1/). Con OpenPyXL instalado, ejecuta:

```bash
python3 scripts/build-rural-atlas.py cobertura.csv proyectos.xlsx limites.geojson
```

## Supervisión rural

La portada abre con datos oficiales del Perú. Incluye las series de INEI y ERESTEL, la consulta de cobertura de OSIPTEL y el alcance de cuatro proyectos regionales del MTC. Los indicadores se presentan con su fecha y unidad.

Abre `/?modo=demo#operacion` para mostrar cuatro nodos ficticios en la sustentación. En ese apartado también puedes importar una captura. Si seleccionas la fuente de campo, se consulta el origen cada minuto mientras la pestaña esté visible. Las mediciones simuladas quedan dentro de la demostración.

El atributo `content` del meta `obsip-telemetry` en `public/index.html` permite servir la telemetría desde la ruta configurada en el sistema de adquisición. La API debe devolver el mismo JSON que el archivo base. Puede ser una ruta del mismo origen o un endpoint HTTPS que admita CORS para el sitio. Mantén los secretos en el backend. En el Hosting público, publica exclusivamente información autorizada o anonimizada.

### Contrato de telemetría

```json
{
  "nodes": [
    {
      "id": "FWA-01",
      "name": "Nodo piloto",
      "region": "Ayacucho",
      "locality": "Centro poblado del piloto",
      "reportEverySeconds": 300,
      "probeTarget": "Servidor de prueba del operador",
      "limits": { "batteryPct": 25, "temperatureC": 55, "latencyMs": 150, "lossPct": 5 }
    }
  ],
  "readings": [
    {
      "nodeId": "FWA-01",
      "timestamp": "2026-12-08T21:30:00-05:00",
      "mains": true,
      "batteryPct": 86,
      "temperatureC": 34,
      "latencyMs": 47,
      "lossPct": 1.5
    }
  ]
}
```

`timestamp` requiere zona horaria. En cada lectura incluye al menos una señal. Los valores ausentes se muestran como **Sin dato**, y se usa la última lectura de cada nodo para decidir qué revisar. El estado **Sin reporte reciente** se asigna cuando no hay lecturas o se superan tres intervalos esperados. Los umbrales de ejemplo son provisionales y pueden sustituirse por los límites del piloto. La correlación de señales orienta al operador a revisar causas probables.

La serie de INEI compara el segundo trimestre de cada año. ERESTEL se presenta con su propia definición y corte. El enlace de OSIPTEL abre el mapa oficial para consultar cobertura móvil por localidad. Las mediciones de campo del proyecto se consultan desde el origen de telemetría configurado.

## Explorador departamental

En Proyecto, selecciona un departamento en el mapa o pulsa **Explorar departamento**. En Observatorio, usa **Abrir mapa** para consultar el calor de proyectos e iniciativas. Las flechas del mapa señalan distritos identificados por las noticias. Las publicaciones con alcance regional aparecen junto al mapa.

- Las tendencias muestran la serie anual de hogares con acceso a internet del [INEI / ENAHO](https://www.inei.gob.pe/media/MenuRecursivo/indices_tematicos/c7_1_2.xlsx). La serie de Lima conserva por separado a Lima Metropolitana y Región Lima, tal como aparecen en la fuente.
- La cartografía distrital proviene de [INEI / Peru-maps](https://github.com/Rodasluis/Peru-maps/tree/f2553240055092daa16ace1eb4ba614d09f1ca56). Para regenerar la cartografía y las series, usa `python scripts/build-territory.py distrito_simplificado.geojson c7_1_2.xlsx` con Shapely y OpenPyXL instalados.
- El catálogo `public/data/actividad-territorial.json` enlaza cada noticia e iniciativa a su fuente y guarda los ubigeos confirmados. El calor del Observatorio representa cuántas iniciativas distintas están documentadas en cada distrito. La cartera regional de PRONATEL conserva su alcance indicado en la fuente.
- El calor del Proyecto usa la fuente configurada en **Supervisión FWA** o una captura importada. Añade los campos opcionales `latitude` y `longitude` (grados decimales WGS84) a cada nodo y `connectedDevices` (entero no negativo) y/o `trafficMbps` (tasa de tráfico observada, no negativa, en Mbps) a sus lecturas. El mapa usa la última lectura de cada nodo dentro de tres intervalos de reporte y escala el brillo según el máximo departamental. Las capturas anteriores siguen siendo compatibles.
- **Ver simulación** carga nodos y lecturas ficticios identificados como simulación. La fuente incluida `data/nodos.json` está vacía hasta que se conecte telemetría de campo.

## Informe final del piloto

En **Supervisión FWA**, cada nodo muestra lecturas, evidencia para las hipótesis operativas e indicadores observados de continuidad. **Descargar bitácora** exporta la captura de ese nodo, el diagnóstico y los indicadores en un JSON reutilizable. **Validación del piloto** indica el TRL 2 provisional y las metas de prueba propuestas. **Viabilidad económica** reproduce las tablas de escenarios y sensibilidad del VAN del informe final.

Una captura contiene el inventario en `nodes` y las lecturas en `readings`. Además de los campos anteriores, una lectura admite `node_id`, `timestamp_utc` (ISO 8601 con zona), `temperature_c`, `humidity_pct`, `voltage_v`, `current_a`, `latency_ms`, `packet_loss_pct` y `sensor_status`. También admite `primary_link_up` y `backup_link_up` como booleanos explícitos. Se descartan retransmisiones con datos idénticos para el mismo nodo y marca temporal. Si cambian los valores para esa clave, se rechaza la captura. El umbral de tensión es opcional y se configura por nodo en `limits.voltageV`.

La completitud se estima sobre intervalos únicos desde la primera lectura de la ventana observada de hasta 72 horas. La disponibilidad muestra la proporción de observaciones explícitas del enlace principal en el mes en curso. El tiempo medio de recuperación solo incluye secuencias subida–caída–recuperación observadas sin huecos mayores a 1,5 veces el intervalo. Un silencio de telemetría se presenta como falta de reporte. Los indicadores de simulación se identifican con su origen.

## Simulador de incidencias

**Simular una incidencia** reproduce el período 2026–2035 para los 25 departamentos. La referencia observada es ENAHO 2024. El escenario cierra cada año el 6 % de la brecha de acceso restante. Lima conserva las dos series de ENAHO.

La línea de tiempo usa casos deterministas de caída del enlace, corte de energía, sobrecalentamiento y comunicación intermitente. La tensión, la temperatura, la latencia y la pérdida se alinean con el inicio del evento y con el estado de los canales principal y alterno. Los huecos indican periodos sin lectura. Se puede pausar, cambiar de año o inspeccionar un minuto con los controles. El boletín muestra los cambios de estado y puede narrar sus titulares si el navegador admite síntesis de voz. La simulación respeta la preferencia de movimiento reducido.

El timelapse agrega enlaces esquemáticos al mapa y representa una comunidad que se construye por etapas. La obra avanza con el año aunque los canales se interrumpan. Las rutas, los edificios y los refuerzos son parte de la simulación.

## Globo del Observatorio

El Observatorio abre con un globo ortográfico. Arrastra o usa las flechas con el globo enfocado para girar. Usa los botones de zoom o pellizca en una pantalla táctil. El selector permite centrar cualquier ubicación documentada, aunque esté en el otro hemisferio.

Las ubicaciones, notas y fuentes están en `public/data/globo-hitos.json`. Las coordenadas corresponden a las ciudades. La geometría simplificada viene de [Natural Earth](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/). El visor usa una compilación local de D3 Geo con licencia en `public/assets/vendor/globe-geo-LICENSE.txt`. Los conteos y la actividad mensual se calculan con los filtros del registro de evidencia.

## Fuentes

- **Artículos y noticias.** El botón de actualización consulta Crossref y las fuentes de noticias configuradas. La captura que se sirve junto al portal funciona si una fuente falla. Una búsqueda por tecnología obtiene una muestra ordenada por relevancia. Se excluyen artículos sin fecha completa y se deduplican por DOI. El radar compara ventanas consecutivas de 90 días. Los recuentos describen el corpus observado.
- **Patentes.** El catálogo base enlaza publicaciones WIPO y USPTO. La ingesta de EPO OPS requiere `EPO_CONSUMER_KEY` y `EPO_CONSUMER_SECRET` en los secretos de GitHub Actions. El recolector consulta una muestra de publicaciones con título o resumen pertinente y conserva número, fecha, solicitantes y clasificación IPC cuando la fuente los incluye. La unidad es el documento publicado. La cobertura por familias y el estado legal quedan para una etapa posterior.
- **Revisión.** El registro permite revisar, corroborar o descartar noticias y adjuntar notas en el navegador. En la pestaña Noticias se pueden recuperar las descartadas. Para compartir una decisión permanente con el equipo, edita `public/data/catalogo.json` y adjunta las fuentes correspondientes.
- **Gantt.** Distingue fases programadas de anuncios documentados. El cruce trae evidencia por coincidencia temática y fecha con un margen de 30 días alrededor de cada fase o hito. Los hitos que carecen de día exacto se dibujan por mes y quedan fuera de los cálculos de mercado.
- **Mercado.** Los cierres que sustentan el cálculo histórico provienen de [Nasdaq Historical Quotes](https://www.nasdaq.com/market-activity/stocks/eric/historical) y del [Nasdaq Composite, FRED](https://fred.stlouisfed.org/series/NASDAQCOM). El gráfico de TradingView ofrece contexto más reciente según su disponibilidad. Alpha Vantage consulta los últimos 100 cierres sin ajuste cuando configuras una clave y usa QQQ como referencia. También puedes importar un CSV autorizado con columnas `date,symbol,close`. El retorno por ventana es `(cierre final / cierre inicial − 1) × 100`. La diferencia de retornos es descriptiva.

## Actualizar la captura

La tarea de GitHub Actions ejecuta los recolectores los lunes y jueves. También se puede ejecutar manualmente desde GitHub. La actualización de datos en el repositorio se publica en Firebase al volver a desplegar el sitio.

```bash
node scripts/update-feeds.mjs
python3 scripts/update-patents.py
```

Con `--history`, el primer comando agrega tres muestras retrospectivas de 180 días. Los colectores conservan la captura previa de la fuente cuando falla una consulta. El navegador y GitHub Actions acceden a las fuentes con sus respectivos límites y permisos.

## Documentos

| Semana | Entregable | Archivos |
| --- | --- | --- |
| 12 | Dashboard de tendencias tecnológicas hacia 6G | [Informe PDF](docs/semana-12/semana12_dashboard_6g.pdf) · [LaTeX](docs/semana-12/semana12_dashboard_6g.tex) |
| 13 | Conectividad inteligente y sostenible para comunidades rurales, versión conceptual | [Informe PDF](docs/semana-13/semana13_avance1_capstone.pdf) · [LaTeX](docs/semana-13/semana13_avance1_capstone.tex) |
| 13 | Supervisión remota de nodos de conectividad rural, avance del 30 de noviembre | [Informe PDF](docs/semana-13/S13_Avance_1_Capstone_UNMSM.pdf) |

La semana 12 incluye también el [borrador en LaTeX](docs/semana-12/semana12_dashboard_6g_borrador.tex).

La copia pública del avance del 30 de noviembre omite los códigos de matrícula de la portada.

## Firebase Hosting

La configuración sirve `public/` en [ovtt-observatorio.web.app](https://ovtt-observatorio.web.app/). Con una sesión autorizada en Firebase, ejecuta desde la raíz:

```bash
firebase deploy --only hosting --project ovtt-observatorio
```

[Guía oficial de Firebase Hosting](https://firebase.google.com/docs/hosting/quickstart).
