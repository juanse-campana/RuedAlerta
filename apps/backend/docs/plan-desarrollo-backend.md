# Plan de desarrollo del backend y su API

**Estado:** plan de trabajo para completar y verificar el backend del MVP. El baseline documental de la Fase 0 se registró el 3 de diciembre de 2026. La Fase 1 está en curso: se prepararon contratos candidatos [OpenAPI](../contracts/openapi.candidate.json), [WebSocket/MQTT](../contracts/realtime-mqtt.candidate.json) y un [registro de decisiones pendientes](decisiones-fase-1-candidatas.md). Ningún candidato está aprobado ni congelado; siguen pendientes las decisiones de entrada y las operaciones de negocio no están implementadas. Este plan no afirma que sus fases estén completas.

Este documento ordena el trabajo desde el scaffold existente hasta una API funcional, integrada, segura y comprobada contra los requisitos del proyecto. No asigna fechas, estimaciones ni responsables; se decidirán al planificar cada fase.

## Resultado esperado

Al terminar, el backend ofrecerá los flujos REST acordados, avisos WebSocket autenticados, integración MQTT mediante Mosquitto, persistencia PostgreSQL a través de Prisma y un procedimiento reproducible para levantar y verificar el MVP.

En este plan, «API terminada al 100 %» significa que todo requisito aprobado y dentro del MVP está implementado y verificado, cada requisito tiene evidencia, no hay bloqueos de diseño ocultos y las exclusiones están documentadas. No significa alta disponibilidad, integración real con ECU 911 ni que el backend ejecute SMS celular. El intento SMS celular corresponde al nodo y depende de módem, SIM y cobertura; para la demo semestral se simula el comportamiento de SMS sobre Wi-Fi, sin que esto equivalga a entrega celular real.

## Estado inicial

Ya existen NestJS + TypeScript, Prisma 7 con adaptador PostgreSQL, el esquema inicial y dos migraciones versionadas. La única ruta implementada en el scaffold es `GET /api/v1/health`; no hay APIs de negocio, autenticación, WebSocket, consumidor MQTT, envío de correo ni worker de outbox. El schema y la migración inicial también materializan `NotificationOutbox`, pero el uso y las políticas de ese flujo siguen siendo una propuesta pendiente.

La documentación previa registra que las migraciones se aplicaron a una base local PostgreSQL 17.0. En la revisión de Fase 0 no se pudo revalidar ese estado: `pg_isready -h 127.0.0.1 -p 5432` no obtuvo respuesta y `pnpm prisma:status` terminó con error del schema engine. Esto no demuestra que las migraciones no se aplicaron; su estado actual queda sin verificar. El inventario y el diseño de datos ya distinguen este baseline físico de la lógica de negocio pendiente. Las migraciones aplicadas son inmutables: cambios posteriores van en nuevas migraciones; no usar `db push` ni `migrate reset` como mecanismo de evolución.

## Alcance del MVP

**Incluye:** autenticación y sesiones, administración de datos propios, gestión de vehículos/nodos/contactos, historial de eventos, solicitudes de ubicación y resultados conocidos de avisos. Se conserva la arquitectura inicial monolítica: un backend NestJS, un broker Mosquitto y una base PostgreSQL, con frontend Next.js. REST gestiona solicitudes y consultas; WebSocket autenticado comunica avisos asíncronos; el backend consume MQTT mediante Mosquitto. El plan no presupone escalado horizontal.

**Límites confirmados:** el nodo detecta eventos; el broker no escribe directamente en PostgreSQL; no habrá rol de administrador de producto; eventos y solicitudes de ubicación no tendrán TTL automático. El backend no ejecuta SMS celular: el intento SMS celular es responsabilidad del nodo en el sistema más amplio y requiere módem, SIM, servicio y cobertura. La demo semestral simula el comportamiento de SMS sobre Wi-Fi; esto no elimina el requisito del nodo ni equivale a un SMS celular o a entrega real. No se implementa integración operativa con ECU 911. WebSocket no sustituye REST, no es fuente de verdad y no promete replay al cliente desconectado.

## Decisiones de entrada que deben cerrarse

No inventar valores para los asuntos pendientes. Registrar cada resolución en el documento fuente y propagarla al contrato o al esquema afectado.

| Área | ¿Qué bloquea congelar? | Recomendación y motivo (pendiente de confirmación) |
|---|---|---|
| Sesiones JWT | Sí: endpoints de acceso/renovación y autenticación/revocación del WebSocket. | Acordar duración y revocación del JWT de acceso; para el frontend web, preferir refresh opaco rotatorio en cookie `HttpOnly`/`Secure` con almacenamiento solo de hash en el servidor y protección CSRF adecuada. **Motivo:** limita exposición y permite revocación por sesión; confirmar transporte, política `SameSite`/origen, controles CSRF y efecto sobre JWT ya emitidos antes de aprobar el contrato. |
| Correo | Sí: expiración, reenvío, anti-enumeración y estados visibles de verificación/recuperación e intentos de aviso; el proveedor no bloquea la forma si se abstrae. | Mantener un adaptador de correo independiente del proveedor; usar enlaces de un solo uso con hash, respuesta genérica y límites explícitos. **Motivo:** reduce dependencia de proveedor y evita revelar si existe una cuenta; confirmar expiración, reintentos y semántica de resultados antes de congelar esos flujos. |
| Fotos privadas | Sí: únicamente las rutas de carga, lectura y borrado de fotos. | Mantener los objetos privados y autorizar cada acceso del propietario. Elegir carga mediada por backend o URL firmada temporal antes de congelar el flujo de carga; no fijar proveedor sin necesidad. **Motivo:** la privacidad no debe depender de ocultar una URL; el método de carga cambia el contrato. |
| Identidad de nodos | Sí: registro/vinculación, credenciales y ACL MQTT. | Separar identidad estable del dispositivo del periodo de registro; exigir prueba de posesión y emitir credenciales revocables nuevas al reaprovisionar. **Motivo:** evita confundir dispositivo físico con propietario y permite cerrar credenciales antiguas. Confirmar el procedimiento compatible con el hardware. |
| MQTT | Sí: contrato nodo–broker–backend y flujos REST que dependen de comandos/respuestas MQTT. | Acordar versión, tópicos, payload/versionado, QoS, sesión, ACL y TLS según exposición. Mantener como invariante el ACK de aplicación posterior al commit PostgreSQL; no conectar broker directamente a DB. **Motivo:** el ACK y la persistencia tienen semánticas distintas y el firmware necesita validar el protocolo. |
| Reasignación | Sí: asignación vehículo–nodo, atribución histórica y transición de eventos. | Bloquear el cambio hasta cerrar la asociación anterior y sincronizar eventos pendientes; definir una barrera coordinada e idempotente (por ejemplo, con época/fencing) y confirmar el comportamiento ante fallos antes de congelar la operación. **Motivo:** un evento tardío no debe atribuirse al vehículo nuevo. |
| Eventos borrados | Sí: borrado REST, deduplicación y ACK/respuesta a reenvíos MQTT. | Alinear el ámbito del marcador con la identidad usada para deduplicar; retirarlo solo con evidencia confiable de que el nodo ya no puede reenviar ese ID. Acordar la prueba y retención. **Motivo:** evita recreación sin bloquear IDs válidos de una identidad nueva. |
| Coordenadas | Sí: campos de ubicación en REST, WebSocket, MQTT y tipo físico. | Acordar rangos WGS 84 y precisión a partir del error real del sensor; el `Decimal` actual (`DECIMAL(65,30)`) es provisional y no debe congelarse como contrato. **Motivo:** el tipo actual conserva decimales, pero no representa precisión de medición aprobada. |
| Outbox | No bloquea la forma general de REST/WS/MQTT; sí el flujo interno de correo e intentos. | Decidir si se usa el modelo `NotificationOutbox` ya materializado. Hasta confirmarlo, no conectar un worker; si se conserva, definir estados, destinatarios, borrado de PII, reintentos e idempotencia. **Motivo:** el artefacto físico por sí solo no aprueba un flujo ni su política de datos. |
| Ubicación | Sí: estados de solicitud/respuesta REST, MQTT y avisos WebSocket. | Definir timeout, vigencia, resultado offline, respuesta tardía y borrado. Nunca presentar una posición antigua como actual; confirmar estados y límites de tiempo antes de cerrar el contrato. **Motivo:** evita que un timeout o una respuesta tardía se interpreten como ubicación reciente. |
| Rendimiento | No bloquea el formato de interfaces; sí los criterios cuantitativos de aceptación RNF-01–RNF-03. | Acordar umbrales y condiciones reproducibles de carga/latencia antes de medir o declarar cumplimiento; no introducir cifras sin base. **Motivo:** sin carga y método definidos, la medición no permite afirmar que se cumplan los RNF. |

La Fase 1 puede preparar propuestas para las superficies afectadas, pero no debe congelarlas hasta que se confirmen sus decisiones de entrada. Paths/versionado, DTOs, errores, paginación y límites son trabajo de diseño contractual de la Fase 1; no se presentan como decisiones de producto ya aprobadas.

Una decisión previamente aprobada no se reabre sin razón y sin actualizar su fuente de verdad. No convertir silenciosamente pendientes en decisiones de implementación.

## Fases de desarrollo

Las fases son secuenciales por dependencias. Cada una se cierra con evidencia, no solo con código compilando. Fechas y responsables quedan para la planificación del equipo.

### Skills pertinentes por fase

Las skills registradas son guía contextual para quien realice el trabajo: consúltalas antes de una tarea pertinente y selecciona solo las necesarias para esa fase. No se cargan automáticamente ni es necesario leerlas todas en cada fase. Sus recomendaciones no reemplazan ni pueden contradecir los requisitos, decisiones aprobadas, contratos vigentes o pruebas de aceptación del proyecto. Los nombres de la tabla coinciden con los del registro de skills; su ámbito (proyecto o usuario) se consulta allí.

| Fase | Skills registradas pertinentes | Aporte esperado |
|---|---|---|
| 0 — Baseline y decisiones | documentation, cognitive-doc-design, system-design, write-spec | Alinear documentos, alcance, decisiones pendientes y criterios verificables sin duplicar fuentes de verdad. |
| 1 — Contratos REST, WebSocket y MQTT | system-design, api-and-interface-design, api-contract-testing, mqtt-development | Diseñar interfaces estables, revisar compatibilidad de contratos y acordar mensajes MQTT antes de implementar. |
| 2 — Fundación técnica y pruebas | nestjs-best-practices, postgresql-table-design, observability-and-instrumentation | Definir módulos NestJS, uso seguro de Prisma/migraciones y señales de salud/diagnóstico desde el inicio. |
| 3 — Cuentas y autorización | nestjs-best-practices, api-and-interface-design, api-audit, security-threat-model, postgresql-table-design | Organizar autenticación/sesiones, controles por propietario, superficies de abuso y persistencia segura. |
| 4 — Perfil, vehículos, catálogo y fotos | api-and-interface-design, nestjs-best-practices, postgresql-table-design, api-audit | Revisar contratos/validación, restricciones de datos, propiedad de recursos y acceso privado a fotos. |
| 5 — Nodos, contactos y broker | mqtt-development, esp32, nestjs-best-practices, postgresql-table-design, security-threat-model, api-audit | Acordar integración firmware–broker–backend, sincronización offline, credenciales, ACL y riesgos por frontera. |
| 6 — Ingesta e historial de eventos | mqtt-development, nestjs-best-practices, postgresql-table-design, api-contract-testing, observability-and-instrumentation | Validar payloads, deduplicación, commit antes del ACK de aplicación, pruebas con broker y diagnóstico de reintentos. |
| 7 — Solicitudes de ubicación | mqtt-development, esp32, api-and-interface-design, api-contract-testing, nestjs-best-practices, postgresql-table-design | Diseñar correlación solicitud/respuesta, estados offline/tardíos, contrato del nodo y persistencia de coordenadas. |
| 8 — Notificaciones | nestjs-best-practices, mqtt-development, postgresql-table-design, api-contract-testing, api-audit, observability-and-instrumentation | Implementar intentos/reintentos y resultados conocidos sin duplicados, filtración de PII ni falsas garantías de entrega. |
| 9 — Borrados y ciclo de vida | system-design, nestjs-best-practices, postgresql-table-design, mqtt-development, security-threat-model, api-audit, observability-and-instrumentation | Razonar sobre consistencia y revocación entre datos, broker y almacenamiento; probar estados pendientes y recuperación. |
| 10 — WebSocket | api-and-interface-design, api-contract-testing, nestjs-best-practices, api-audit, security-threat-model, observability-and-instrumentation | Verificar handshake, autorización por propietario, envelope, reconexión y publicación solo tras persistencia. |
| 11 — Endurecimiento y aceptación | documentation, cognitive-doc-design, write-spec, api-contract-testing, api-audit, security-threat-model, observability-and-instrumentation, nestjs-best-practices, mqtt-development, postgresql-table-design | Revisar cobertura de contratos/requisitos, controles de seguridad, telemetría, guías de operación y evidencia de cierre. |

### Fase 0 — Baseline y decisiones bloqueantes

**Objetivo:** establecer la fuente de verdad del MVP y eliminar contradicciones documentales.

**Entregables:** inventario con estados implementado, pendiente, propuesto o fuera de alcance; lista de decisiones abiertas con alcance bloqueado y recomendación aún pendiente; matriz CU/ERS → BE-F/BE-NF/BE-I → interfaz propuesta → criterio de prueba; confirmación de alcance y del baseline físico frente a capacidades funcionales.

**Dependencia:** ninguna.

**Criterios de salida:**
- El inventario distingue el schema/migraciones versionados de la lógica de negocio aún no implementada; la aplicación local queda marcada como no revalidada cuando la instancia no está disponible.
- El alcance coincide con ARCHITECTURE.md, SECURITY.md y la documentación del nodo.
- Cada requisito incluido tiene trazabilidad a BE-F/BE-NF/BE-I, una interfaz candidata y un criterio verificable; el criterio no equivale a una prueba ejecutada.
- Los pendientes que bloquean congelar contratos están identificados por superficie y mantienen recomendación no aprobada hasta confirmación.
- El baseline no incluye implementación de endpoints de negocio ni trabajo de Fase 1.

### Fase 1 — Congelar contratos REST, WebSocket y MQTT

**Objetivo:** acordar interfaces antes de implementar comportamiento.

**Entregables:** contrato REST versionado, recomendado en OpenAPI, con rutas, DTOs, validación, respuestas, errores, estados HTTP, paginación y semántica de comandos; contratos WebSocket y MQTT con tipos, autorización, correlación y versionado.

**Depende de:** Fase 0.

**Criterios de salida:**
- Cada operación del inventario queda aprobada, modificada o excluida.
- REST inicia acciones, consulta estado canónico y permite resincronización; WebSocket solo avisa cambios asíncronos.
- Se diferencia ACK del broker, commit PostgreSQL y ACK de aplicación.
- «Aceptado», «persistido», «aplicado por el nodo» y «entregado» tienen semánticas separadas.
- Frontend y nodo pueden validar los contratos sin depender de detalles internos de NestJS o Prisma.

### Fase 2 — Fundación técnica y de pruebas

**Objetivo:** preparar NestJS/Prisma para implementar módulos pequeños, seguros y testeables.

**Entregables:** módulos por capacidad de negocio, configuración validada, validación de límites HTTP/MQTT, manejo uniforme de errores, serialización, CORS y límites según despliegue, health/readiness, logs estructurados con redacción, pruebas unitarias/de integración/e2e y procedimiento de migraciones.

**Depende de:** Fases 0–1.

**Criterios de salida:** la aplicación inicia con configuración válida y falla sin filtrar secretos cuando falta configuración; las migraciones se aplican a una base limpia de pruebas; las pruebas de humo cubren API y DB; no hay lógica de negocio concentrada en controladores.

### Fase 3 — Cuentas, sesiones y autorización

**Objetivo:** asegurar identidad y aislamiento por propietario antes de exponer datos.

**Alcance:** registro, verificación de correo, login/logout, renovación, recuperación, perfil, sesiones persistentes/revocables y guardas de autenticación/autorización. Sin rol de administrador de producto.

**Trazabilidad:** BE-F-01, BE-F-02 y seguridad transversal.

**Criterios de salida:** pruebas cubren cuenta verificada/no verificada, login, refresh, logout, recuperación, revocación y anti-enumeración; contraseñas con hash; usuarios A/B no pueden leer ni mutar recursos ajenos; tokens/enlaces no aparecen en logs.

### Fase 4 — Perfil, vehículos, catálogo y fotos

**Objetivo:** gestionar recursos del usuario antes de asociar nodos.

**Alcance:** perfil conforme a campos editables aprobados, CRUD de vehículos, marcas/modelos compartidos, reglas de placa, fotos privadas y foto principal.

**Trazabilidad:** BE-F-02, BE-F-04, BE-F-05.

**Criterios de salida:** relaciones y restricciones se validan; límites/formato de fotos y promoción de la más antigua están probados; una URL conocida no da acceso sin autorización; se documentan fallos parciales entre PostgreSQL y almacenamiento externo.

### Fase 5 — Nodos, contactos y conexión segura al broker

**Objetivo:** vincular nodos con propietarios y sincronizar contactos de forma verificable.

**Alcance:** registro/vinculación, estado y listado de nodos, asociaciones históricas, CRUD/selección de contactos, credenciales MQTT propias, ACL y estados de configuración deseada/aplicada. No confirmar reasignación sin la barrera acordada.

**Trazabilidad:** BE-F-02/03/04/06, BE-I-02, BE-NF-01/03/05.

**Criterios de salida:** no hay dos propietarios activos para un nodo; usuario no administra nodos ajenos; ACL rechaza acciones fuera de los temas permitidos; nodo offline conserva la última lista recibida y el backend marca sincronización pendiente; reasignación no atribuye eventos al vehículo incorrecto.

### Fase 6 — Ingesta MQTT e historial de eventos

**Objetivo:** persistir eventos clasificados por el nodo y confirmar la persistencia de forma idempotente.

**Alcance:** consumidor MQTT, validación de mensajes, deduplicación por identidad acordada, asociación histórica a vehículo, ACK de aplicación posterior al commit, consultas de historial/detalle/resultados conocidos.

**Trazabilidad:** BE-F-07/08/11, BE-I-02, BE-NF-03/05.

**Criterios de salida:** reenvío de un ID no duplica evento ni efectos; DB caída no produce ACK que implique persistencia; ACK perdido tras commit permite reenvío seguro; evento tardío mantiene contexto histórico sin inventar hora/ubicación; autorización y borrado se prueban.

### Fase 7 — Solicitudes de ubicación

**Objetivo:** relacionar la solicitud del usuario con una respuesta del nodo sin presentar datos antiguos como actuales.

**Alcance:** crear/listar/consultar solicitudes, publicar por MQTT, registrar respuesta y hora de obtención, estados de timeout/indisponibilidad y borrado conforme a decisión aprobada.

**Trazabilidad:** BE-F-02/09/12, BE-I-02, BE-NF-05.

**Criterios de salida:** solo se solicita ubicación de nodos propios; solicitud se registra antes de publicar; se prueban respuesta normal, nodo offline, timeout, ausencia y respuesta tardía; REST expone estado canónico y antigüedad de ubicación.

### Fase 8 — Notificaciones y resultados de intentos

**Objetivo:** registrar cada intento y resultado conocido sin prometer entrega.

**Alcance:** correo desde backend a contactos vigentes al procesar evento; intentos por evento/canal/destinatario; estado del intento SMS comunicado por el nodo; idempotencia, errores y reintentos acordados. El backend no ejecuta SMS celular: esa capacidad corresponde al nodo. Para la demo semestral se simula el comportamiento de SMS sobre Wi-Fi; no es equivalente a SMS celular ni demuestra entrega real. ECU 911 real queda fuera del alcance operativo.

**Trazabilidad:** BE-F-06/10/11, BE-I-04/05, BE-NF-02/03/05.

**Criterios de salida:** pruebas de éxito, fallo, timeout/resultado incierto y reintento; reenvío no duplica intentos fuera de la política aprobada; borrar contacto elimina PII de intentos previos; uso de outbox depende de aprobación explícita y de una política implementada.

### Fase 9 — Borrados y ciclo de vida de cuenta

**Objetivo:** ejecutar eliminaciones y revocaciones sin recrear datos ni declarar operaciones no confirmadas.

**Alcance:** borrar evento y crear marcador anti-reenvío, borrar solicitudes, retirar vehículos, eliminación de cuenta como trabajo persistente, bloquear acciones, revocar credenciales MQTT y limpiar solo tras las confirmaciones requeridas.

**Trazabilidad:** BE-F-02/04/12/13, BE-NF-02/03/05.

**Criterios de salida:** evento borrado no se recrea mientras corresponda conservar el marcador; no se retira sin evidencia de que el nodo no puede reenviar; broker inaccesible mantiene cuenta pendiente; proceso termina solo tras confirmar revocación/limpieza; datos conservados para reanudar no incluyen PII/secretos innecesarios.

### Fase 10 — WebSocket autenticado al propietario

**Objetivo:** emitir cambios en vivo después de persistirlos y solo a usuarios autorizados.

**Alcance:** avisos de evento persistido, conectividad conocida, sincronización de contactos, ubicación, resultados de aviso y eliminación. El servidor deriva recursos de identidad autenticada, no de IDs libres del cliente.

**Trazabilidad:** BE-I-01; BE-F-02, BE-F-06–10/13; BE-NF-01/02/05.

**Criterios de salida:** se rechaza handshake no autenticado/revocado y acceso cruzado; el aviso solo se emite después del commit; mensajes versionados no filtran PII/secretos; reconexión recupera datos por REST y no presupone replay durable.

### Fase 11 — Endurecimiento, despliegue y aceptación

**Objetivo:** demostrar que el MVP funciona en una instalación propia y satisface criterios acordados.

**Entregables:** guía reproducible para backend, PostgreSQL y Mosquitto; mecanismo de instalación elegido; secretos y migraciones controladas; TLS según exposición a Internet; health/readiness; diagnóstico sin PII; matriz requisito–prueba.

**Trazabilidad:** BE-F-14, BE-NF-01–06, BE-I-01–05, CU-09 y escenarios de prueba.

**Criterios de salida:**
- Persona distinta del autor levanta el entorno de prueba limpio sin credenciales versionadas.
- Migraciones siguen el orden documentado; DB y broker son privados salvo interfaces expresamente publicadas.
- Pasan pruebas unitarias, integración PostgreSQL/MQTT, e2e y seguridad; los diez escenarios se enlazan a pruebas o demostración reproducible.
- RNF cuantitativos tienen umbrales aprobados y mediciones reproducibles.
- Guías, contratos e inventarios reflejan exactamente lo implementado y excluido.

## Cobertura resumida

| Requisitos | Fases principales |
|---|---|
| BE-F-01 cuentas/sesiones | 0–3, 11 |
| BE-F-02 autorización por propietario | 3–10 |
| BE-F-03 nodos/identidad | 0–1, 5 |
| BE-F-04 vehículos/asignación histórica | 0–1, 4–6, 9 |
| BE-F-05 fotos | 0–1, 4, 11 |
| BE-F-06 contactos/sincronización | 0–1, 5, 8, 10 |
| BE-F-07/08 eventos/idempotencia | 0–1, 5–6, 8–9 |
| BE-F-09 ubicación | 0–1, 5, 7, 10 |
| BE-F-10 avisos | 0–1, 8, 10 |
| BE-F-11 historial | 6–9 |
| BE-F-12 borrados | 0, 7, 9 |
| BE-F-13 eliminación de cuenta | 0–1, 3, 5, 9–10 |
| BE-F-14 operabilidad | 2, 11 |
| BE-NF y BE-I | Puertas transversales; cierre en fase 11 |

La tabla es un resumen y no reemplaza trazabilidad a RF/RNF/IE/CU del [inventario de requisitos backend](inventario-requisitos-backend.md).

## Puertas transversales de calidad

1. **Contrato primero:** documentar y revisar cambios de interfaz antes del código; mantener contrato e implementación sincronizados.
2. **Autorización por recurso:** autenticación o conocimiento de un ID/URL no concede propiedad.
3. **Migraciones seguras:** cambiar esquema mediante Prisma Migrate; nunca reescribir migraciones aplicadas.
4. **Reintentos seguros:** distinguir PUBACK de ACK de aplicación; IDs estables y unicidad atómica para deduplicación.
5. **Estados veraces:** separar aceptado, persistido, aplicado y entregado; no inventar hora, posición o resultado.
6. **Pruebas trazables:** todo requisito incluido tiene prueba automatizada o demostración repetible; build exitoso no es aceptación funcional.
7. **Observabilidad prudente:** correlación y diagnóstico sin tokens, teléfonos, coordenadas o contenido privado en logs.

## Definition of Done — backend/API del MVP

- [ ] Decisiones necesarias para los flujos incluidos están cerradas en sus fuentes de verdad.
- [ ] Cada BE-F incluido está implementado y tiene evidencia de prueba; propuestas/exclusiones no cuentan como funcionalidad completada.
- [ ] REST, WebSocket y MQTT están versionados y corresponden al código.
- [ ] Autenticación, autorización, MQTT ACL/TLS, privacidad de fotos y revocaciones pasan las pruebas acordadas.
- [ ] Flujos asíncronos respetan persistencia, deduplicación, ACK y estados observados.
- [ ] Pasan las pruebas unitarias, integración y e2e en un entorno limpio.
- [ ] Migraciones, README y guía de despliegue permiten reproducir el sistema y reflejan su estado real.
- [ ] La simulación de SMS por Wi-Fi no se presenta como SMS celular real ni como garantía de entrega; la responsabilidad del intento SMS celular sigue en el nodo y depende de hardware/cobertura. No se presenta ECU 911 real, alta disponibilidad o entrega garantizada como capacidad del MVP.

## Siguiente paso

La Fase 0 documentó el baseline y los bloqueos; la Fase 1 preparó contratos candidatos, pero no aprobó ni congeló ninguna superficie de negocio. Revisar y resolver las decisiones de [la hoja candidata](decisiones-fase-1-candidatas.md), y aprobar, modificar o excluir cada operación antes de declarar cerrada la Fase 1. No iniciar la Fase 2 ni módulos de negocio mientras persistan los bloqueos de contrato.

## Referencias

- [Inventario de requisitos backend](inventario-requisitos-backend.md)
- [Inventario de endpoints backend](inventario-endpoints-backend.md)
- [README del backend](../README.md)
- [Diseño PostgreSQL](../../../docs/diseno-base-datos.md)
- [Decisiones de datos](../../../docs/decisiones-diseno-datos.md)
- [Diagrama ER](../../../docs/diagrama-entidad-relacion.md)
- [Arquitectura](../../../ARCHITECTURE.md)
- [Seguridad](../../../SECURITY.md)
- [Casos de uso](../../../docs/casos-de-uso.md)
- [ERS](../../../docs/requisitos-ieee830.md)
- [Escenarios de prueba](../../../docs/escenarios-de-prueba.md)
