# Roadmap tecnológico

[Portafolio del Capstone](README.md) · [Hoja de ruta interactiva en OBSIP](https://ovtt-observatorio.web.app/observatorio.html#hoja-ruta)

## IMT-2030 y 6G

```mermaid
gantt
  title Roadmap IMT-2030 · hitos documentados y ventanas previstas
  dateFormat YYYY-MM-DD
  axisFormat %Y
  section Hitos documentados
  Marco UIT-R M.2160               :milestone, 2023-11-01, 0d
  Informe UIT-R M.2541             :milestone, 2024-05-01, 0d
  Borrador de requisitos del WP 5D :milestone, 2026-02-01, 0d
  UIT-R M.2576-0                   :milestone, 2026-11-01, 0d
  section Ventanas previstas en OBSIP
  Recepción de candidaturas RIT    :rit, 2027-02-01, 2029-02-28
  Trabajo normativo Release 21     :rel21, 2027-03-01, 2029-03-31
```

| Fecha o ventana | Evidencia | Lectura para el Capstone |
| --- | --- | --- |
| Nov. 2023 | Marco y objetivos de IMT-2030. [UIT-R M.2160](https://www.itu.int/rec/R-REC-M.2160-0-202311-I/es) | Orienta las líneas de vigilancia desde los escenarios de uso. |
| May. 2024 | Informe sobre factibilidad técnica de IMT por encima de 100 GHz. [UIT-R M.2541](https://www.itu.int/pub/R-REP-M.2541-2024) | Sustenta la observación de experimentos sub-THz. |
| Feb. 2026 | Borrador de requisitos mínimos del WP 5D. [UIT · proceso IMT-2030](https://www.itu.int/en/itu-r/study-groups/rsg5/rwp5d/imt-2030/pages/default.aspx) | Hito de preparación técnica. |
| Nov. 2026 | Informe M.2576-0 sobre requisitos mínimos de desempeño de interfaces de radio. [UIT-R M.2576](https://www.itu.int/pub/R-REP-M.2576) | Marco para evaluar propuestas de interfaz radioeléctrica. |
| Feb. 2027–feb. 2029 | Ventana prevista en OBSIP para la recepción de candidaturas RIT. [UIT · presentación y evaluación](https://www.itu.int/en/ITU-R/study-groups/rsg5/rwp5d/imt-2030/Pages/submission-eval.aspx) | Seguimiento del calendario oficial. |
| Mar. 2027–mar. 2029 | Ventana de trabajo de Release 21 representada en OBSIP. [Presentación técnica 3GPP/ATIS, p. 20](https://cdn.atis.org/atis.org/2026/04/16110914/Combined-Slides_3GPP-Webinar-R20_2026.pdf#page=20) | Fase prevista de especificación. Las fechas pueden actualizarse. |

El Gantt interactivo añade anuncios empresariales con sus fuentes y los cruza con registros por tema y fecha. Cada anuncio conserva el alcance indicado por su emisor. Los hitos precisos al mes se dibujan desde el inicio del mes por convención. [Catálogo y fechas de OBSIP](../../public/data/catalogo.json)

## Hoja de ruta de la solución FWA

| Secuencia | Trabajo | Evidencia para avanzar |
| --- | --- | --- |
| Diseño conceptual · TRL 2 provisional | Definir sensores RS485, gateway con búfer y canal alterno celular, transporte MQTT y tablero del operador. | Arquitectura, contrato de datos, reglas de interpretación e hipótesis del operador. |
| Prueba reproducible · objetivo TRL 3 | Ejecutar escenarios controlados de pérdida de enlace, corte de energía, sobrecalentamiento e intermitencia. Documentar las lecturas y el canal alterno. | Código, escenarios reproducibles y bitácora con eventos esperados y observados. |
| Integración en laboratorio · objetivo TRL 4 | Integrar sensores y gateway reales durante 72 horas. Medir carga adicional, latencia de alerta y continuidad de reporte. | Meta de al menos 95 % de registros esperados, informe de pruebas y trazabilidad de episodios. |
| Evaluación posterior en entorno rural | Seleccionar nodos, comprobar cobertura alterna, autonomía, permisos y condiciones de operación. Diseñar un piloto con el operador. | Registros de un entorno pertinente y criterios acordados con el operador antes de ampliar el despliegue. |

Las etapas del piloto avanzan por evidencia. El escenario de conectividad e incidencias hasta 2035 es una simulación para la sustentación. [Matriz TRL](matriz-trl.md) · [Informe final](informe-final.md#viabilidad-técnica)
