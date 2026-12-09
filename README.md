# Obsip Observatorio

Observatorio de Vigilancia Tecnológica y Prospectiva del curso Servicios e Innovación en Telecomunicaciones de la UNMSM. El portal reúne artículos, publicaciones de patentes, noticias, hitos de IMT‑2030 y contexto bursátil. El [dashboard original de la semana 12](public/semana-12.html) queda disponible como archivo.

## Desarrollo local

Desde la raíz del repositorio:

```bash
python3 -m http.server 8000 --directory public
```

Abre [localhost:8000](http://localhost:8000). El observatorio es estático y usa módulos JavaScript nativos.

| Ruta | Contenido |
| --- | --- |
| `public/index.html` | Interfaz del observatorio |
| `public/assets/` | Estilos, lectura de fuentes, gráficos y cálculos |
| `public/data/config.json` | Taxonomía, búsquedas y fuentes de noticias |
| `public/data/catalogo.json` | Evidencia revisada y fases fechadas con enlaces a las fuentes |
| `public/data/feeds.json` | Última captura de las consultas y estado por fuente |
| `public/data/market-baseline.json` | Rendimientos calculados para hitos seleccionados, con fechas de ventana y referencia |
| `scripts/` | Actualización de artículos, noticias y metadatos de patentes |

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

La configuración recuperada sirve `public/`. Con la CLI de Firebase y una sesión autorizada en el proyecto de destino, ejecuta desde la raíz:

```bash
firebase deploy --only hosting --project ID_DEL_PROYECTO
```

[Guía oficial de Firebase Hosting](https://firebase.google.com/docs/hosting/quickstart).
