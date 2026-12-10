# Informe final del Capstone

Servicios e Innovación en Telecomunicaciones · Universidad Nacional Mayor de San Marcos

[Volver al portafolio](README.md) · [Informe final en PDF](informe-final-grupo-09.pdf)

## Resumen
Este trabajo contiene los productos del observatorio de vigilancia tecnológica (OVTT) en un proyecto de innovación para supervisar a distancia nodos de acceso fijo inalámbrico (FWA) en zonas rurales del Perú. Parte de un problema operativo, la revisión separada de los datos de energía, temperatura y conectividad, y de un dashboard de vigilancia sobre 6G e IMT-2030 que llevó a enfocar la propuesta en el mantenimiento de la red existente. Se describe una arquitectura por capas MQTT, gateway con canal alterno celular, reglas de umbral y tablero que evalúa su viabilidad técnica, normativa, económica y de sostenibilidad. Para un piloto de 30 nodos con inversión inicial de S/ 74 528, el escenario base arroja un VAN de S/ 46 830 y una TIR de 40,3 % a tres años, mientras que el escenario pesimista es negativo. El resultado depende de dos parámetros que solo un operador puede confirmar, y el proyecto permanece en TRL 2 provisional.

*Palabras clave:* vigilancia tecnológica, nodos rurales, FWA, IoT, MQTT, 6G, viabilidad económica, ODS 9

**Supervisión remota de nodos de conectividad rural: diseño, vigilancia tecnológica y viabilidad de un proyecto de innovación**

En las zonas rurales del Perú el acceso residencial a internet ha avanzado con rapidez, pero la continuidad del servicio en cada nodo depende de la energía, del enlace y del mantenimiento, y las encuestas de acceso no la miden (Organismo Supervisor de Inversión Privada en Telecomunicaciones [OSIPTEL], 2026). Este trabajo contine la definición del problema y la oportunidad, el dashboard de vigilancia sobre 6G e IMT-2030 y el diseño de la solución con su evaluación de viabilidad. El propósito es proponer y evaluar una solución de supervisión remota que ayude al personal de operación y mantenimiento a decidir si una incidencia se resuelve a distancia o requiere una visita técnica. Todas las cifras de desempeño son metas o escenarios propuestos, no resultados medidos.
## Problema y oportunidad
### Contexto y usuarios
El proyecto se centra en el personal de operación y mantenimiento que atiende incidencias en nodos FWA que prestan conectividad rural. Según la Encuesta Residencial de Servicios de Telecomunicaciones (ERESTEL), el 85,8 % de los hogares rurales tenía acceso a internet fijo o móvil en 2025, frente al 41,5 % en 2019, y el promedio nacional fue de 96,0 % (OSIPTEL, 2026). Estas cifras dimensionan el acceso residencial, pero no la continuidad del servicio, que requiere registros de operación, interrupciones y atención de incidencias.
### Planteamiento del problema
La hipótesis es que, cuando los datos de energía, temperatura y conectividad se revisan por separado, el operador dispone de información insuficiente para interpretar una alerta y decidir qué inspección priorizar. Si un nodo deja de enviar datos, la ausencia de mensajes es compatible con un corte de energía, una interrupción del enlace o una falla del monitoreo. La consecuencia posible es que el equipo tarde más en decidir entre una revisión remota y una visita técnica. La existencia y la frecuencia de este problema deben comprobarse con incidencias reales del operador. Un estudio de campo en la red rural de Internet para Todos encontró que la mayoría de las fallas es temporal y que el 93,4 % de las caídas de red eléctrica dura menos de 4 horas (Perino et al., 2020), lo que justifica distinguir entre fallas de energía, de enlace y de equipo antes de despachar personal.
### Oportunidad de innovación y validación
La oportunidad consiste en integrar el contexto eléctrico, ambiental y de conectividad de cada nodo en una vista de supervisión remota que facilite la lectura conjunta de señales relacionadas en el tiempo y muestre qué observaciones sustentan cada alerta. El operador conserva la decisión sobre el diagnóstico y la intervención, y el alcance se limita a la supervisión y priorización de incidencias en nodos rurales FWA. Para validar el problema se propone entrevistar al personal de operación y revisar incidencias históricas anonimizadas que incluyan las señales disponibles, el momento de la primera alerta y la acción tomada. Con casos comparables se medirían el tiempo hasta la primera decisión, la coincidencia de la prioridad con el criterio del operador y la proporción de alertas descartadas.
## Vigilancia tecnológica: dashboard sobre 6G e IMT-2030
La pregunta de vigilancia del dashboard fue qué evidencia existe sobre las tecnologías emergentes asociadas a 6G y qué aplicaciones tendría sentido evaluar en las telecomunicaciones del Perú, tomando como caso de aplicación el mantenimiento de nodos rurales. La vigilancia fue documental y selectiva: se consultaron revisiones científicas, documentos técnicos de la Unión Internacional de Telecomunicaciones (UIT) y de ETSI, fichas de proyectos de la Smart Networks and Services Joint Undertaking (SNS JU; s. f.) y de CORDIS, y los observatorios de la Comisión Europea y de la CEPAL. En cada fuente se registró el tipo de evidencia: marco técnico, revisión, prototipo medido o proyecto de investigación.
### Panel de indicadores
La Tabla 1 y la Figura 1 resumen los indicadores. Los porcentajes describen acceso residencial; para evaluar la continuidad del servicio se necesitan observaciones de disponibilidad, interrupciones y tiempos de recuperación. Además, la Recomendación UIT-R M.2160 establece seis escenarios de uso para IMT-2030, entre ellos conectividad ubicua, inteligencia artificial y comunicaciones, y sensado y comunicaciones integradas. El marco fija objetivos de desarrollo, y el borrador de requisitos fija los umbrales mínimos que deberán cumplir las interfaces candidatas (Unión Internacional de Telecomunicaciones [UIT], s. f., 2023).

**Tabla 1**

*Panel de indicadores del dashboard*

| **Indicador** | **Valor** | **Cómo leerlo** |
| --- | :---: | --- |
| Hogares rurales con acceso a internet fijo o móvil, 2019 | 41,5 % | Línea base de acceso residencial |
| Hogares rurales con acceso a internet fijo o móvil, 2025 | 85,8 % | Aumento de 44,3 puntos porcentuales respecto a 2019 |
| Hogares peruanos con acceso a internet fijo o móvil, 2025 | 96,0 % | Referencia nacional; diferencia de 10,2 puntos porcentuales frente al indicador rural |
| Requisitos mínimos de desempeño para interfaces radio IMT-2030 | 20 en borrador | El WP 5D concluyó el borrador en febrero de 2026; la aprobación estaba prevista para diciembre de 2026 |
*Nota.* Datos de OSIPTEL (2026) y de la UIT (s. f.).

**Figura 1**

*Hogares con acceso a internet fijo o móvil*

![Figura 1. Acceso a internet en hogares rurales y a nivel nacional según ERESTEL](figuras/acceso-internet-erestel.png)

*Nota.* Elaboración propia con datos de OSIPTEL (2026).
### Radar de tendencias y evidencia
La Tabla 2 contrasta cuatro líneas de tendencia con su evidencia verificable, una aplicación posible en el Perú y el indicador que permitiría contrastarla en un ensayo posterior. La utilidad en el Perú es una hipótesis del grupo. En particular, la cifra de más de 82 % en la superficie reflectante estática mide la eficiencia de reflexión del prototipo; una evaluación de cobertura o de ahorro energético requeriría medir el sistema completo con un escenario base comparable (Phan et al., 2026).

**Tabla 2**

*Radar de tendencias y evidencia*

| **Tendencia** | **Señal verificable y estado de la evidencia** | **Posible aplicación en el Perú** | **Indicador para contrastarla** |
| --- | --- | --- | --- |
| Enlaces sobre 100 GHz y sub-THz | Estudio de factibilidad de la UIT sobre 100 GHz; plataformas experimentales punto a punto en banda D; una revisión identifica pérdidas, bloqueo y alineación del haz como retos (Comisión Europea, s. f.-b; Shome et al., 2025; UIT, s. f.) | Enlace corto de alta capacidad en un campus o recinto industrial con trayecto despejado | Caudal útil a distancia definida, margen de enlace y disponibilidad con y sin obstrucción |
| Superficies inteligentes reconfigurables (RIS) | ETSI documenta escenarios y requisitos; revisión de modelos electromagnéticos; mediciones de un reflector estático a 140 GHz con eficiencias superiores al 82 % (Bidabadi et al., 2025; Comisión Europea, s. f.-b; ETSI, 2023; Phan et al., 2026) | Mejorar la señal en un punto ciego de un recinto con geometría estable; la reconfiguración dinámica requeriría su propia prueba | Variación de SINR frente al escenario base, zonas sobre el umbral de servicio y consumo del controlador |
| Sensado y comunicaciones integradas (ISAC) | IMT-2030 lo identifica como escenario de uso; la literatura estudia su integración con cómputo e IA; el primer informe de 6G-DISAC registra la preparación de cinco plataformas de demostración (Comisión Europea, s. f.-a; UIT, 2023; Zhang et al., 2026) | Ensayo controlado de presencia o movimiento en un recinto industrial, con autorización para tratar los datos | Error de localización, tasa de falsas alarmas y caudal de comunicación durante el sensado |
| Comunicaciones cuánticas | La Recomendación UIT-T Y.3800 describe redes con distribución cuántica de claves; es una línea de investigación y normalización paralela a los escenarios de IMT-2030 (UIT, 2019, 2023) | Distribución de claves en un enlace fijo de infraestructura crítica si la seguridad y el costo lo justifican | Tasa de claves secretas, disponibilidad del canal y costo por enlace |
*Nota.* Elaboración propia a partir de las fuentes citadas.
### Implicancias para el Perú y actualización del dashboard
El Observatorio Europeo 5G distingue cobertura básica, cobertura por banda y despliegue autónomo (Comisión Europea, 2026), y la Comisión Económica para América Latina y el Caribe (CEPAL, s. f.) estudia la conectividad efectiva según el plan de acceso y los dispositivos del hogar. Ambos enfoques ayudan a formular un seguimiento peruano que combine acceso, capacidad y continuidad. Por ello se propone caracterizar primero la red existente mediante disponibilidad mensual, tiempo medio de recuperación y energía por nodo, lo que permitiría evaluar si la telemetría y el diagnóstico remoto ayudan a priorizar inspecciones.

Como criterio de sostenibilidad se compararían el consumo total por sitio (kWh/mes), la energía por volumen de datos (Wh/GB), las visitas técnicas y los equipos adicionales, bajo condiciones equivalentes de servicio. Una mejora de eficiencia por GB puede coexistir con un mayor consumo mensual, y en RIS y sub-THz el balance debe incluir el control, el procesamiento y los equipos del enlace (Comisión Europea, s. f.-b; ETSI, 2023; Shome et al., 2025). El dashboard debe actualizarse con el estado del informe de requisitos de la UIT, con la ventana de febrero de 2027 a febrero de 2029 prevista para recibir propuestas de interfaces radio candidatas (UIT, s. f.), y con los resultados de ensayos y nuevas ediciones de ERESTEL y del Observatorio Europeo 5G.
### Decisión derivada del dashboard
El dashboard dejó planteada una pregunta: si una zona rural ya cuenta con acceso móvil, pero sufre interrupciones frecuentes, ¿qué mejora medible justificaría invertir en capacidad 6G frente a reforzar la energía, el transporte y el mantenimiento de la red existente? Como los requisitos mínimos de IMT-2030 estaban en borrador y el problema identificado es de continuidad y no de acceso, la solución no depende de 6G y se concentra en el mantenimiento de la red actual. La Tabla 3 resume los hallazgos del OVTT que orientaron las demás decisiones de diseño.

**Tabla 3**

*Hallazgos del OVTT que sustentan el diseño*

| **Origen** | **Hallazgo** | **Decisión de diseño** |
| --- | --- | --- |
| IoT y protocolos | MQTT 5.0 distribuye telemetría a varios consumidores sin acoplar cada sensor con cada aplicación; CoAP encaja mejor en la consulta de recursos en dispositivos restringidos (Banks et al., 2019; Shelby et al., 2014) | MQTT con QoS 1, TLS y deduplicación por identificador y marca temporal |
| IA en redes | ETSI describe arquitecturas de gestión con IA, pero es un antecedente y no demuestra que el sistema propuesto funcione (ETSI, 2019) | Se inicia con reglas de umbral; el detector de anomalías queda como segunda fase por evaluar |
| Matriz TRL | El nivel defendible es TRL 2 provisional; TRL 3 exige una prueba reproducible con resultados (NASA Earth Science Technology Office, s. f.) | Se define lo necesario para esa prueba y no se declaran resultados |
| Línea base rural | El acceso rural pasó de 41,5 % en 2019 a 85,8 % en 2025 (OSIPTEL, 2026) | El interés está en la continuidad, que ese dato no mide |
| Estudio de campo en Perú | La mayoría de las fallas es temporal; el 93,4 % de las caídas eléctricas dura menos de 4 horas (Perino et al., 2020) | Distinguir fallas de energía, de enlace y de equipo antes de despachar personal |
*Nota.* Elaboración propia con base en los productos S11 y S12 del OVTT.
## Diseño de la solución
### Arquitectura
La organización por capas se mantiene como forma de explicar la solución, no como arquitectura obligatoria para todo sistema IoT. La Figura 2 muestra el recorrido del dato desde el sensor hasta la decisión del operador, con una capa transversal de gestión de identidades, permisos por tema, actualizaciones y trazabilidad.

**Figura 2**

*Arquitectura propuesta por capas*

![Figura 2. Arquitectura propuesta por capas para la supervisión de nodos FWA](figuras/arquitectura-nodo-fwa.png)

*Nota.* Elaboración propia.
### Componentes y datos
La Tabla 4 reúne los componentes de referencia. Cada nodo enviaría un registro por minuto con nueve campos definidos (node_id, timestamp_utc, temperature_c, humidity_pct, voltage_v, current_a, latency_ms, packet_loss_pct y sensor_status) en el tema nodo/{id}/telemetria. Un mensaje JSON de ejemplo ocupa unos 191 bytes, es decir, unos 8,3 MB al mes por nodo; aun si el tráfico real fuese cinco veces mayor por la cabecera y el cifrado, quedaría muy por debajo del GB del plan prepago considerado (Bitel, 2026). El intervalo de un minuto es un valor inicial de prueba y no un requisito normativo. La compatibilidad física entre los transmisores RS485 y el gateway debe comprobarse en laboratorio, porque podría requerirse un convertidor, y el presupuesto incluye una contingencia por ese motivo. La medición eléctrica solo la harán personas autorizadas y sin intervenir circuitos energizados.

**Tabla 4**

*Componentes de referencia*

| **Elemento** | **Especificación de referencia** |
| --- | --- |
| Gateway | Router industrial LTE Teltonika RUT241, con MQTT y conmutación entre enlaces (WAN failover); consumo de 1,34 W con datos móviles activos y máximo de 6,5 W |
| Temperatura y humedad | Transmisor RS485 Modbus (IP34) |
| Tensión de alimentación | Transmisor de tensión AC 0–1000 V con salida RS485 |
| Corriente | Transmisor de corriente AC con salida RS485 (precio «desde») |
| Broker y tablero | Eclipse Mosquitto (MQTT 5.0, licencia EPL) y Grafana OSS (AGPL-3.0), sin costo de licencia |
| Servidor | Instancia Linux con IPv4 en la nube (US$ 7 al mes) |
*Nota.* Fuentes: Teltonika Networks (s. f.), Marugged (2026), DFRobot (2026), ComWinTop (s. f.-a, s. f.-b), Eclipse Foundation (s. f.), Grafana Labs (s. f.) y Amazon Web Services (s. f.).
### Fases de análisis
La fase 1 usa reglas de umbral definidas con el responsable del nodo (Tabla 5). La fase 2 evaluaría un detector de anomalías no supervisado (Isolation Forest, disponible en scikit-learn con licencia BSD; scikit-learn developers, 2026) solo si la fase 1 deja datos suficientes. Una anomalía no equivale a una falla, y el modelo no controla el nodo.

**Tabla 5**

*Reglas iniciales de interpretación*

| **Observación antes del corte** | **Lectura probable** | **Acción sugerida** |
| --- | --- | --- |
| La tensión de red cae y se mantiene baja | Corte de energía comercial | Seguir la autonomía de la batería; evitar la cuadrilla mientras el nodo opere |
| Temperatura en aumento y luego pérdida de contacto | Sobrecalentamiento o falla del equipo | Programar visita con el repuesto probable |
| Tensión y temperatura normales; se pierde el enlace principal y el canal alterno responde | Falla del enlace o del equipo de radio | Revisar a distancia; visita si no se recupera |
| Se pierden ambos canales sin variaciones previas | Falla del gateway o de su alimentación | Visita; marcar causa indeterminada hasta confirmar |
*Nota.* Elaboración propia.
## Viabilidad técnica
Los componentes son productos comerciales y de software abierto. El mayor riesgo está en el nodo: si la telemetría viajara solo por el enlace supervisado, una falla de ese enlace dejaría al sistema sin datos. Por eso el gateway tiene un canal alterno celular y un búfer local que retiene registros durante los cortes, cuya duración depende del almacenamiento y de la frecuencia de muestreo. Faltan por comprobar la cobertura celular en cada nodo candidato, la autonomía de la batería con la carga adicional y la tasa de falsas alertas.

La progresión de pruebas tendría dos etapas. La primera (TRL 2 a 3) sería una prueba reproducible con telemetría simulada y anomalías controladas, con código y bitácora. La segunda (TRL 3 a 4) integraría sensores reales en laboratorio durante 72 horas, con la meta de recibir al menos 95 % de los registros esperados. Los indicadores serían completitud, precisión de episodios, sensibilidad, latencia de alerta, falsas alarmas por nodo y semana, y energía adicional en Wh/día. Son metas propuestas y no resultados obtenidos; si no existen etiquetas confiables de fallas, no se reportarán precisión ni sensibilidad.
## Viabilidad normativa
El Reglamento General de Calidad de los Servicios Públicos de Telecomunicaciones obliga a reportar por el SISREP las interrupciones del acceso a internet fijo de 10 minutos o más (OSIPTEL, 2024). La solución no sustituye ese reporte, pero podría aportar la hora de inicio y de fin de cada evento. La Resolución 282-2023-CD/OSIPTEL establece compensaciones a los abonados por interrupciones atribuibles a la operadora (OSIPTEL, 2023); el monto depende de la renta del usuario, por lo que ese ahorro no se cuantificó.

Los datos de tensión, corriente y temperatura de un nodo no son datos personales. Si se registrara información de usuarios o del personal, se aplicaría la Ley 29733 y su reglamento, el Decreto Supremo 016-2024-JUS (Ministerio de Justicia y Derechos Humanos, 2024). El alcance se limitó a variables del nodo y excluyó el tráfico de usuarios. No se prevé espectro adicional, pues el canal alterno es un servicio móvil comercial; el operador debe confirmar las condiciones de su contrato y los requisitos eléctricos de instalación del sitio.
## Viabilidad económica
### Supuestos y costos
Esta sección compara escenarios y no afirma un ahorro real: sin cotizaciones, inventario ni historial de incidentes no puede afirmarse ahorro económico. Los costos provienen de fuentes consultadas en noviembre de 2026. Los dólares se convirtieron con el tipo de cambio interbancario de venta de S/ 3,413 del 10 de noviembre (Banco Central de Reserva del Perú [BCRP], 2026). Las cifras no incluyen IGV, y la contingencia de 25 % sobre equipos cubre envío, importación y adaptadores. Las Tablas 6 y 7 detallan la inversión del piloto de 30 nodos remotos y el costo de una visita.

**Tabla 6**

*Inversión y costo operativo del piloto de 30 nodos remotos*

| **Concepto** | **Cálculo** | **Monto (S/)** |
| --- | --- | ---: |
| Equipos por nodo | (237 + 29,90 + 65,90 + 23,57) US$ × 3,413 × 1,25 | 1 520 |
| Equipos, 30 nodos | 30 × 1 520 | 45 611 |
| Desarrollo de la plataforma | 6 meses-persona × S/ 2 645 (ingreso promedio de egresados de Ingeniería de Telecomunicaciones) | 15 870 |
| Instalación en campo | 10 viajes (3 nodos por ruta) × S/ 1 305 (Tabla 7) | 13 047 |
| **Inversión inicial (año 0)** |  | **74 528** |
| Servidor en la nube | US$ 7 × 12 × 3,413 | 287 |
| Datos del canal alterno | 30 nodos × S/ 10 × 12 (prepago, 1 GB por 30 días) | 3 600 |
| Soporte de la plataforma | 0,10 × S/ 2 645 × 12 (10 % de un ingeniero) | 3 174 |
| Repuestos y reposición | 10 % anual del costo de equipos (decisión del grupo) | 4 561 |
| **Costo operativo anual** |  | **11 622** |
*Nota.* Equipos: Marugged (2026), DFRobot (2026) y ComWinTop (s. f.-a, s. f.-b); servidor: Amazon Web Services (s. f.); datos: Bitel (2026); ingreso de egresados: Ministerio de Educación (s. f.).

**Tabla 7**

*Costo de una visita a un nodo remoto*

| **Componente** | **Cálculo** | **Monto (S/)** |
| --- | --- | ---: |
| Combustible | 300 km ida y vuelta ÷ 15 km por galón = 20 galones × S/ 24,42 | 488 |
| Viáticos | 2 técnicos × S/ 320 al día (escala nacional del DS 007-2013-EF, como referencia) | 640 |
| Mano de obra | 2 técnicos × S/ 2 645 ÷ 30 días | 176 |
| **Costo por visita** |  | **1 305** |
*Nota.* Combustible: Infobae (2026); viáticos: Ministerio de Economía y Finanzas (MEF, 2013); mano de obra: Ministerio de Educación (s. f.). Los 300 km y el rendimiento de 15 km por galón son parámetros de diseño del grupo.

La distancia de 300 km es coherente con la red de Internet para Todos, cuyos sitios están en promedio a unos 8 km de una carretera principal y algunos a más de 100–200 km (Perino et al., 2020); si el operador tiene rutas más cortas, el ahorro por visita será menor. El beneficio considerado es el costo de las visitas que se evitarían: nodos × incidencias por nodo al año que hoy terminan en visita × proporción que se resolvería o descartaría a distancia × costo por visita. Los dos parámetros de operación no tienen fuente pública y solo puede darlos un operador. En el caso base se usan 5 incidencias por nodo al año y 30 % evitable; este último valor es bajo frente a lo observado en el estudio de campo, donde la mayoría de las fallas es temporal (Perino et al., 2020). La evaluación usa una tasa de descuento de 8 % real, la tasa social de descuento del MEF (s. f.), con inversión en el año 0 y flujo constante en los años 1 a 3.
### Resultados por escenario
**Tabla 8**

*Resultados por escenario (inversión inicial de S/ 74 528)*

| **Variable** | **Pesimista** | **Base** | **Favorable** |
| --- | :---: | :---: | :---: |
| Incidencias por nodo al año que hoy terminan en visita | 3 | 5 | 8 |
| Proporción evitable a distancia | 15 % | 30 % | 40 % |
| Visitas evitadas al año (30 nodos) | 14 | 45 | 96 |
| Ahorro anual (S/) | 17 614 | 58 713 | 125 254 |
| Costo operativo anual (S/) | 11 622 | 11 622 | 11 622 |
| Flujo neto anual, años 1 a 3 (S/) | 5 992 | 47 091 | 113 633 |
| **VAN a 3 años, 8 % (S/)** | **−59 086** | **46 830** | **218 314** |
| **TIR a 3 años** | **−47,5 %** | **40,3 %** | **141,7 %** |
*Nota.* Elaboración propia. VAN = valor actual neto; TIR = tasa interna de retorno.

**Tabla 9**

*Flujo de caja del escenario base (S/)*

| **Año** | **Inversión** | **Flujo neto** | **Factor 1/(1,08)^t** | **Valor presente** |
| :---: | ---: | ---: | ---: | ---: |
| 0 | −74 528 | −74 528 | 1,0000 | −74 528 |
| 1 | — | 47 091 | 0,9259 | 43 603 |
| 2 | — | 47 091 | 0,8573 | 40 373 |
| 3 | — | 47 091 | 0,7938 | 37 383 |
| **VAN** |  |  |  | **46 830** |
*Nota.* Elaboración propia.

El escenario base tiene VAN positivo (S/ 46 830) y TIR de 40,3 %. El pesimista es negativo: con tres incidencias por nodo y 15 % evitable no se recupera la inversión en tres años. El punto de equilibrio está en unas 31 visitas evitadas al año, algo más de una por nodo; es la cifra que el operador debe confirmar con sus registros, pues por debajo de ella el piloto no se justifica con estos costos. La Tabla 10 muestra la sensibilidad del VAN a los dos parámetros que dependen del operador.

**Tabla 10**

*VAN (S/) según incidencias por nodo y proporción evitable*

| **Incidencias por nodo al año** | **15 % evitable** | **20 %** | **30 %** | **40 %** |
| :---: | ---: | ---: | ---: | ---: |
| 3 | −59 086 | −43 955 | −13 693 | 16 569 |
| 4 | −43 955 | −23 781 | 16 569 | 56 918 |
| 5 | −28 824 | −3 606 | 46 830 | 97 267 |
| 6 | −13 693 | 16 569 | 77 092 | 137 616 |
| 8 | 16 569 | 56 918 | 137 616 | 218 314 |
*Nota.* Elaboración propia.
## Sostenibilidad, impacto social y ODS
Con 1,34 W por gateway, el consumo es de unos 12 kWh al año por nodo y 352 kWh para los 30 nodos; con el máximo de 6,5 W serían 57 kWh por nodo (Teltonika Networks, s. f.). Los sensores suman algo más y el total se medirá en laboratorio como energía adicional en Wh/día. En nodos con batería o paneles, esa carga reduce la autonomía, por lo que el balance debe considerar el sistema completo y no solo un equipo.

En el caso base se evitarían 45 visitas al año, con 20 galones de diésel cada una: 900 galones y unas 9,2 toneladas de CO₂ según el factor de 10,21 kg por galón de la U.S. Environmental Protection Agency (EPA, 2025). Es un factor de Estados Unidos, usado por falta de uno peruano comparable, y la cifra depende de los 300 km supuestos; se presenta como estimación de orden de magnitud y condicionada a que las visitas se eviten. Una alerta errónea podría aumentar los traslados, por lo que se medirán visitas y kilómetros por nodo en periodos comparables.

En lo social, el beneficio esperado es una recuperación más rápida del servicio en localidades rurales, donde el acceso residencial ya llegó a 85,8 % pero la continuidad no está medida (OSIPTEL, 2026). No se cuantificó cuántos usuarios atiende cada nodo, por lo que el impacto se expresará con la disponibilidad mensual y el tiempo medio de recuperación definidos en el dashboard. Los equipos adicionales generan residuos electrónicos, que deben considerarse al elegir proveedores y reponer repuestos. La propuesta se vincula con el ODS 9, por su orientación a una infraestructura fiable y resiliente (meta 9.1; Naciones Unidas, s. f.), y con el ODS 12, por el uso eficiente de recursos y la vida útil de los equipos. Esa vinculación es una propuesta: la contribución solo se demostraría comparando escenarios equivalentes.
## Conclusiones y limitaciones
El proyecto responde a un problema de continuidad, no de acceso: el acceso residencial rural ya avanzó, pero el personal de operación revisa por separado señales que juntas permitirían distinguir una falla de energía, de enlace o de equipo. La vigilancia tecnológica mostró que las líneas asociadas a 6G e IMT-2030 aún no ofrecen evidencia suficiente para sustentar una inversión en este caso, por lo que la solución se basa en tecnologías disponibles: MQTT, un gateway con canal alterno celular, reglas de umbral y un tablero de código abierto.

En lo económico, el piloto de 30 nodos exige S/ 74 528 de inversión inicial y es viable en el escenario base (VAN de S/ 46 830; TIR de 40,3 %) pero no en el pesimista, y necesita al menos unas 31 visitas evitadas al año. Esta conclusión es condicional, porque depende de dos parámetros sin fuente pública. Las limitaciones principales son que el proyecto está en TRL 2 provisional, que no se ha probado la compatibilidad de los sensores ni medido el consumo, que los costos son estimaciones sin cotizaciones formales y que no se dispone de incidencias reales. Los siguientes pasos son obtener registros de incidencias de un operador, ejecutar la primera etapa de pruebas con telemetría simulada y medir en laboratorio la completitud, la latencia de alerta y la energía adicional.

## Referencias
Amazon Web Services. (s. f.). *Amazon Lightsail bundles*. https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-bundles.md

Banco Central de Reserva del Perú. (2026, 12 de noviembre). *Resumen informativo semanal*. https://www.bcrp.gob.pe/docs/Publicaciones/Nota-Semanal/2026/resumen-informativo-2026-11-12.pdf

Banks, A., Briggs, E., Borgendale, K., & Gupta, R. (Eds.). (2019). *MQTT version 5.0* (OASIS Standard). OASIS. https://docs.oasis-open.org/mqtt/mqtt/v5.0/os/mqtt-v5.0-os.html

Bidabadi, S., Ouameur, M. A., Bagaa, M., Massicotte, D., Figueiredo, F. D., & Chaaban, A. (2025). Physically-consistent EM models-aware RIS-aided communication — A survey. *Computer Networks, 257*, Artículo 110963.

Bitel. (2026). *Planes prepago*. https://bitel.com.pe/planes/prepago/new-prepago

Comisión Económica para América Latina y el Caribe. (s. f.). *Una propuesta de CEPAL para el cierre de la brecha*. Observatorio de Desarrollo Digital.

Comisión Europea. (2026, 17 de junio). *Digital Decade 2026 – 5G Observatory report*. European 5G Observatory.

Comisión Europea. (s. f.-a). *6G-DISAC: 6G for distributed intelligent sensing and communication. Periodic reporting*. CORDIS.

Comisión Europea. (s. f.-b). *TERahertz ReconfigurAble METAsurfaces for ultra-high rate wireless communications. Results*. CORDIS.

ComWinTop. (s. f.-a). *AC 0–1000 V input 4–20 mA/RS485 output DIN type voltage transmitter*. https://store.comwintop.com/collections/all?page=2

ComWinTop. (s. f.-b). *AC current transmitters*. https://store.comwintop.com/collections/power-meter-sensor

DFRobot. (2026). *RS485 temperature & humidity sensor (IP34)*. https://www.dfrobot.com/product-2279.html

Eclipse Foundation. (s. f.). *Eclipse Mosquitto*. https://mosquitto.org/

ETSI. (2019). *Network transformation: Orchestration, network and service management framework* (White Paper No. 32). https://www.etsi.org/images/files/ETSIWhitePapers/ETSI_White_Paper_Network_Transformation_2019_N32.pdf

ETSI. (2023). *Reconfigurable Intelligent Surfaces (RIS): Use cases, deployment scenarios and requirements* (ETSI GR RIS 001 V1.1.1).

Grafana Labs. (s. f.). *Grafana OSS*. https://grafana.com/oss/grafana/

Infobae. (2026, 30 de noviembre). *Este es el precio de la gasolina en Lima hoy lunes 30 de noviembre*. https://www.infobae.com/peru/2026/11/30/este-es-el-precio-de-la-gasolina-en-lima-hoy-lunes-30-de-noviembre/

Marugged. (2026). *Teltonika RUT241*. https://marugged.com/rut241/

Ministerio de Economía y Finanzas. (s. f.). *Tasa social de descuento de largo plazo*. https://www.mef.gob.pe/contenidos/inv_publica/docs/parametros_evaluacion_social/Tasa_Social_Descuento_Largo_Plazo.pdf

Ministerio de Economía y Finanzas. (2013). *Decreto Supremo N.° 007-2013-EF*. https://www.mef.gob.pe/es/por-instrumento/decreto-supremo/9657-decreto-supremo-n-007-2013-ef/file

Ministerio de Educación. (s. f.). *Ponte en Carrera: ¿Cómo va el empleo?* https://ponteencarrera.minedu.gob.pe/pec-portal-web/inicio/como-va-el-empleo

Ministerio de Justicia y Derechos Humanos. (2024). *Decreto Supremo N.° 016-2024-JUS, Reglamento de la Ley N.° 29733*. https://www.gob.pe/institucion/anpd/normaslegales/6554453-n-016-2024-jus

Naciones Unidas. (s. f.). *Goal 9: Industry, innovation and infrastructure*. https://sdgs.un.org/goals/goal9

NASA Earth Science Technology Office. (s. f.). *Technology readiness levels*. https://esto.nasa.gov/trl/

Organismo Supervisor de Inversión Privada en Telecomunicaciones. (2023). *Usuarios serán compensados económicamente ante interrupciones en el servicio de internet fijo*. https://www.osiptel.gob.pe/portal-del-usuario/noticias/osiptel-usuarios-seran-compensados-economicamente-ante-interrupciones-en-el-servicio-de-internet-fijo/

Organismo Supervisor de Inversión Privada en Telecomunicaciones. (2024). *Reglamento General de Calidad de los Servicios Públicos de Telecomunicaciones* (Resolución N.° 214-2024-CD). https://www.osiptel.gob.pe/media/mbsnzoiu/resol214-2024-cd.pdf

Organismo Supervisor de Inversión Privada en Telecomunicaciones. (2026, 19 de mayo). *ERESTEL 2025: Aumenta a 96 % los hogares peruanos que tienen acceso a internet fijo o móvil*. OSIPTEL.

Perino, D., Yang, X., Serra, J., Lutu, A., & Leontiadis, I. (2020). Experience: Advanced network operations in (un)-connected remote communities. En *MobiCom ’20*. ACM. https://doi.org/10.1145/3372224.3380893

Phan, T., Kong, D., & Soh, J. (2026). *Passive reflective metasurface for D-band (140 GHz): Simulation and measurement results* [Conjunto de datos]. Zenodo.

scikit-learn developers. (2026). *IsolationForest*. https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.IsolationForest.html

Shelby, Z., Hartke, K., & Bormann, C. (2014). *The Constrained Application Protocol (CoAP)* (RFC 7252). IETF. https://datatracker.ietf.org/doc/html/rfc7252

Shome, S., Das, S., Das, S., & Pal, D. (2025). An extensive review of THz communication in 6G: Facilitating technologies with edge computing and native AI. *Franklin Open, 13*, Artículo 100434.

Smart Networks and Services Joint Undertaking. (s. f.). *Interactive map of SNS projects*. SNS JU.

Teltonika Networks. (s. f.). *RUT241 power consumption*. https://wiki.teltonikanetworks.com/view/RUT241_Power_Consumption

Unión Internacional de Telecomunicaciones. (s. f.). *IMT towards 2030 and beyond (IMT-2030)*. Grupo de Trabajo 5D de la UIT-R.

Unión Internacional de Telecomunicaciones. (2019). *Overview on networks supporting quantum key distribution* (Recomendación UIT-T Y.3800).

Unión Internacional de Telecomunicaciones. (2023). *Framework and overall objectives of the future development of IMT for 2030 and beyond* (Recomendación UIT-R M.2160-0).

U.S. Environmental Protection Agency. (2025). *Emission factors for greenhouse gas inventories*. https://www.epa.gov/system/files/documents/2025-01/ghg-emission-factors-hub-2025.pdf

Zhang, Y., Wang, X., Luo, X., Pei, X., Li, F., Han, D., & Li, T. (2026). A survey on AI-empowered task-oriented sensing, communication, and computation in 6G networks. *Computer Science Review, 60*, Artículo 100899.
