# Matriz TRL · supervisión de nodos rurales FWA

[Portafolio del Capstone](README.md) · [Roadmap](roadmap.md) · [Validación en OBSIP](https://ovtt-observatorio.web.app/#piloto)

**Nivel del sistema integrado al cierre del informe final: TRL 2 provisional.** La evaluación corresponde al conjunto de sensores, gateway, transporte de telemetría, reglas y tablero aplicado al diagnóstico remoto de un nodo rural. La madurez comercial de un componente y la existencia del simulador web aportan evidencias distintas de una prueba del conjunto. [Informe final](informe-final.md#viabilidad-técnica) · [Escala TRL de referencia](https://www.nasa.gov/directorates/somd/space-communications-navigation-program/technology-readiness-levels/)

| TRL | Qué se evalúa | Evidencia requerida en OBSIP | Estado |
| --- | --- | --- | --- |
| 1 | Identificación de los principios | Bibliografía, variables observables y fundamentos de telemetría, diagnóstico y conectividad. | Base documentada en el informe. |
| **2** | Formulación del concepto | Arquitectura, caso de uso, variables de diagnóstico, hipótesis operativas y reglas propuestas. | **Provisional.** Diseño conceptual documentado. |
| 3 | Prueba de concepto | Casos repetibles con anomalías controladas, bitácora de eventos esperados y observados, comportamiento del canal alterno y latencia de alerta. | Próximo objetivo. Hay una demostración web con datos sintéticos. La prueba del concepto requiere la evidencia indicada. |
| 4 | Validación de componentes en laboratorio | Integración de sensores y gateway reales durante 72 h. Registro de completitud, energía adicional y latencia. Meta propuesta de al menos 95 % de registros esperados. | Etapa propuesta. |
| 5 | Validación en entorno pertinente | Ensayo en condiciones de un nodo rural, con cobertura del canal alterno, autonomía y latencia representativas. | Etapa posterior. |
| 6 | Demostración de prototipo en entorno pertinente | Piloto instrumentado y comparación con el procedimiento actual del operador. | Etapa posterior. |
| 7 | Demostración en entorno operativo | Prueba en nodos operados por personal real, con bitácoras y escalamiento de incidencias. | Etapa posterior. |
| 8 | Sistema integrado y calificado | Pruebas de aceptación, mantenimiento, interoperabilidad y requisitos técnicos y operativos aplicables. | Etapa posterior. |
| 9 | Sistema probado en operación | Evidencia sostenida de operación con registros de continuidad, recuperación, consumo y atención de casos. | Etapa posterior. |

## Validación inmediata

| Prueba | Datos que deben conservarse | Qué permite evaluar |
| --- | --- | --- |
| Cortes y degradación controlada | Tensión, temperatura, latencia y pérdida, con marcas temporales y estado de ambos canales. | Orden de los cambios, detección y continuidad del reporte. |
| Integración del nodo | Intervalo de muestreo, lecturas esperadas y recibidas, eventos etiquetados y consumo en Wh/día. | Completitud, energía adicional y latencia de alerta. |
| Revisión de alertas | Etiqueta de referencia, alerta emitida, acción tomada y resultado. | Precisión, sensibilidad y falsas alertas si los episodios tienen etiquetas confiables. |

La viabilidad económica se evalúa por separado. Los escenarios de VAN dependen de la frecuencia de incidentes y de la proporción de visitas evitables. [Supuestos y escenarios](informe-final.md#viabilidad-económica) · [Simulador y diagnóstico](https://ovtt-observatorio.web.app/?modo=demo#operacion)
