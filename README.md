# Obsip Observatorio

Observatorio de Vigilancia Tecnológica y Prospectiva (OVTT) del curso Servicios e Innovación en Telecomunicaciones de la UNMSM. Reúne el dashboard de tendencias hacia 6G de la semana 12 y los documentos del proyecto integrador de la semana 13.

## Desarrollo local

Desde la raíz del repositorio, ejecuta:

```bash
python3 -m http.server 8000 --directory public
```

Abre [localhost:8000](http://localhost:8000). Edita [public/index.html](public/index.html) y recarga el navegador. El HTML contiene los estilos, el mapa, el contenido del informe y la lógica de consulta. La aplicación funciona sin compilación, claves ni backend. Las consultas de artículos y noticias requieren conexión a internet.

- **Artículos.** Crossref REST API. Busca artículos de revista de los últimos 180 días.
- **Noticias.** APIs públicas de WordPress de RCR Wireless News, 6G Flagship (Universidad de Oulu) y SNS JU (Unión Europea).
- **Actualización.** El navegador consulta cada fuente al acercarse a su sección. También permite refrescar manualmente y reutiliza la última respuesta guardada durante 15 minutos. Las cifras del informe conservan su fecha de corte.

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
