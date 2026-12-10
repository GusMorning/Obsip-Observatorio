# Dashboard de tendencias tecnológicas

[Abrir dashboard interactivo](https://ovtt-observatorio.web.app/observatorio.html#tendencias) · [Portafolio del Capstone](README.md)

## Qué muestra

| Vista | Qué permite revisar | Cómo interpretar sus cifras |
| --- | --- | --- |
| [Globo](https://ovtt-observatorio.web.app/observatorio.html) | Ciudades vinculadas con contextos, investigaciones y anuncios documentados. | Los puntos localizan las ciudades de las fichas. Los conteos siguen los filtros del observatorio. |
| [Tendencias](https://ovtt-observatorio.web.app/observatorio.html#tendencias) | Señales por mes y radar por tecnología. | El radar compara dos ventanas consecutivas de 90 días. Un registro puede alimentar varios temas. |
| [Evidencia](https://ovtt-observatorio.web.app/observatorio.html#evidencia) | Artículos, publicaciones de patentes y noticias con identificador, fecha y enlace. | Los resultados describen el corpus consultado. La relevancia técnica se comprueba en la fuente de cada registro. |
| [Hoja de ruta](https://ovtt-observatorio.web.app/observatorio.html#hoja-ruta) | Hitos documentados y etapas previstas. | El cruce con evidencia usa tema y fecha. |
| [Mercado](https://ovtt-observatorio.web.app/observatorio.html#mercado) | Cierres y retornos en ventanas de negociación alrededor de anuncios. | Las variaciones sirven como contexto temporal. |

## Hallazgos del informe

| Línea vigilada | Evidencia examinada | Posible prueba en Perú |
| --- | --- | --- |
| Sub-THz | Factibilidad de enlaces por encima de 100 GHz. [UIT-R M.2541](https://www.itu.int/pub/R-REP-M.2541-2024) | Medir caudal, margen y disponibilidad de un enlace corto con y sin obstáculos. |
| Superficies inteligentes reconfigurables | Resultados experimentales de un reflector pasivo estático a 140 GHz. [Dataset del prototipo](https://zenodo.org/records/19686841) | Medir SINR, superficie sobre el umbral de servicio y consumo del controlador en un punto ciego. |
| Sensado y comunicación integrados | Investigación aplicada sobre sensado distribuido. [6G-DISAC](https://cordis.europa.eu/project/id/101139130/reporting) | Evaluar detección de presencia en un entorno controlado, con métricas de localización, falsas alarmas y caudal. |
| Distribución cuántica de claves | Marco de redes de soporte a QKD. [UIT-T Y.3800](https://www.itu.int/rec/T-REC-Y.3800) | Evaluar disponibilidad, tasa de claves y costo para un enlace fijo acotado. |

Estas líneas corresponden a vigilancia y a ensayos propuestos. La solución rural del Capstone se apoya en sensores, un gateway con canal alterno y MQTT. [Decisión de diseño en el informe](informe-final.md#decisión-derivada-del-dashboard)

## Método y trazabilidad

OBSIP combina un catálogo revisado, metadatos de Crossref y fuentes de noticias configuradas. Valida fecha e identificador y deduplica registros por ID y URL normalizada. Las búsquedas por palabras pueden recuperar documentos de otras disciplinas. La revisión de pertinencia consultando títulos, resúmenes y fuentes es parte de la vigilancia. [Catálogo](../../public/data/catalogo.json) · [Configuración de fuentes y consultas](../../public/data/config.json) · [Captura publicada en el repositorio](../../public/data/feeds.json)

En el sitio publicado, abre una **cifra subrayada** o **Ver ficha de fuente** para consultar la referencia, ver la captura disponible y descargar una ficha en PDF. Las capturas del tablero y los metadatos DOI se identifican en la ficha. [Abrir el registro de evidencia](https://ovtt-observatorio.web.app/observatorio.html#evidencia)
