# Decisiones candidatas para cerrar la Fase 1 — NO aprobadas

**Estado:** hoja de decisión para revisar los contratos candidatos de [OpenAPI](../contracts/openapi.candidate.json) y [WebSocket/MQTT](../contracts/realtime-mqtt.candidate.json). Ningún valor de esta hoja está congelado; no describe rutas de negocio implementadas. La Fase 1 sigue incompleta mientras estas decisiones no se resuelvan y cada operación no se apruebe, modifique o excluya.

## Lo que puede conservarse sin una decisión nueva

Estas son invariantes ya documentadas, no elecciones nuevas del contrato:

- REST inicia comandos, consulta el estado canónico y permite resincronizar; la respuesta de aceptación no significa que el nodo aplicó algo.
- WebSocket autenticado es solo push backend→frontend, filtra por propietario, no sustituye REST ni promete replay durable; el aviso se emite después del commit cuando comunica un cambio persistido.
- MQTT circula entre nodo, Mosquitto y backend; el broker no escribe en PostgreSQL. PUBACK y ACK de aplicación son señales distintas; el segundo solo sigue al commit y se repite ante un evento duplicado ya persistido.
- La clasificación de eventos ocurre en el nodo; están documentados movimiento no autorizado, impacto y caída. No hay TTL automático para eventos ni solicitudes.
- SMS celular es responsabilidad del nodo. La demo semestral simula el comportamiento de SMS por Wi-Fi; no equivale a SMS celular ni acredita entrega. ECU 911 operativo está excluido.
- No hay sharing de nodos ni rol de administrador funcional. La única ruta de scaffold observada es `GET /api/v1/health`, `{ "status": "ok" }`.

Estas invariantes permiten cerrar **roles y semánticas de frontera**, pero no congelan las rutas/mensajes ni los tipos de campo.

## Decisiones que requieren confirmación explícita

| Área que bloquea | Decisión exacta pendiente | Recomendación candidata y tradeoff |
|---|---|---|
| Inventario REST y versionado | Aprobar, cambiar o excluir cada operación, método y path del inventario; confirmar `/api/v1` como estrategia y regla de compatibilidad/deprecación. | Conservar el inventario `/api/v1` para reducir churn entre frontend y backend. Es simple para el MVP, pero los paths existentes todavía son propuestas, no compromisos. |
| DTO, validación y errores REST | Campos, nulabilidad, requeridos, límites/formatos, envelope de éxito/error, códigos por endpoint y qué detalles puede ver el cliente. | Usar un envelope homogéneo (`data` / `error.code,message,requestId`) y no exponer stack/PII. Menos sorpresas; requiere aceptar una envoltura uniforme. Los límites no se deben inventar. |
| Estados HTTP y paginación | Confirmar 200/201/202/204 por operación, errores, filtros, orden y cursor/offset. | GET/PATCH/PUT → 200; creación síncrona → 201; comandos asíncronos (ubicación, eliminación de cuenta, transición) → 202; DELETE → 204. Usar `limit`+cursor opaco en historiales sin TTL; evita offsets inestables pero añade cursor/índice. Valores máximo/default y errores quedan pendientes. |
| Sesiones y autorización REST/WS | TTL/revocación de JWT, refresh (cookie o cuerpo), rotación, almacenamiento, SameSite/origen, CSRF, logout y efecto en access JWT; autenticación/revalidación del WebSocket. | Access JWT corto + refresh opaco rotatorio en cookie `HttpOnly`/`Secure`, almacenar hash y definir CSRF/origen. Mejora revocación y reduce exposición; exige CSRF/SameSite y decisión de same-site. No poner credenciales en URL. |
| Correo y anti-enumeración | Expiración, reenvío, límites, respuesta visible y estados de verificación/recuperación. | Pruebas de un solo uso almacenadas como hash, respuesta genérica y limitación de intentos; protege cuentas, con más fricción y reenvíos que el equipo debe definir. El proveedor puede abstraerse. |
| Campos editables del perfil | Decidir si email/teléfono son editables y si cada cambio requiere reverificación; campos restantes. | Mantener email/teléfono fuera del PATCH genérico hasta confirmar sus reverificaciones. Reduce cambios de identidad accidentales, a cambio de un flujo adicional. |
| Identidad y alta de nodo | Definir identidad física vs `nodeId`/asociación, prueba de posesión, procedimiento de vinculación/reaprovisionamiento, credenciales, revocación y ACL. | Separar identidad estable del dispositivo del periodo de asociación; usar prueba de posesión y credenciales únicas/revocables por nodo. Permite historial/reasignación segura; requiere que el hardware soporte el alta. |
| Reasignación vehículo–nodo | Cerrar barrera/sincronización con mensajes pendientes, atribución histórica, fallos, reintentos, cancelación y estados de transición. | Flujo asíncrono 202 + `transitionId` y fencing/época; impide atribución tardía al vehículo nuevo, pero introduce estados y recuperación adicionales. No confirmar antes de cerrar la asociación previa. |
| MQTT y Mosquitto | Versión MQTT; topic map/nombres; payload y versionado; QoS; sesiones/expiry/retención/LWT; TLS, credenciales y ACL; códigos y correlación del ACK de aplicación. | QoS 1 con IDs estables y consumidor idempotente; topics por nodo/dirección/mensaje sin slash inicial; no retener comandos/PII; MQTT 3.1.1 salvo compatibilidad probada con v5; sesiones y replay explícitos. QoS 1 duplica y requiere deduplicar; 3.1.1 es conservador, v5 ofrece más controles si lo soportan broker/firmware. ACK de aplicación después del commit es invariante, pero su payload debe aprobarse. |
| Deduplicación y borrado de eventos | Ámbito del ID estable (identidad de registro/nodo + UUID), orden de efectos, marcador de borrado y evidencia/retención para retirarlo. | Deduplicar por identidad estable del nodo + UUID de evento; no retirar marcador hasta demostrar que el nodo no puede reenviar ese ID. Evita recreación; conserva marcadores más tiempo. |
| Coordenadas | Sistema/rangos, precisión/escala, timestamp/accuracy opcionales y comportamiento cuando sensor no conoce valor; alinear REST/WS/MQTT y tipo físico. | WGS 84 lat/lon con rangos -90..90 y -180..180; incluir hora/precisión solo si se conocen y omitir datos desconocidos. Interoperable; precisión contractual debe corresponder al sensor real, no al `Decimal` de la DB. |
| Solicitud/respuesta de ubicación | Estados, timeout, vigencia, offline, respuesta tardía, borrado y comportamiento si responde después del timeout/borrado. | Correlacionar por `requestId`, registrar primero, separar `receivedAt` del tiempo medido y no presentar respuesta tardía como actual. Los límites de tiempo quedan sin valor hasta que el usuario los determine; sin ellos no se congela la semántica. |
| Fotos privadas | Upload mediado vs URL firmada, proveedor/lectura privada, unidad exacta de 10 MB, límites MIME, fallos parciales, transacción de foto principal/borrado. | Upload mediado por backend para el primer MVP: concentra autorización/validación; cuesta ancho de banda backend. JPEG/PNG, 10 fotos y máximo 10 MB/foto ya documentados; confirmar MiB vs MB. No exponer URLs públicas permanentes. |
| Notificaciones y outbox | Si usar `NotificationOutbox`; destinatario vigente, estados/reintentos/idempotencia/cancelación, PII y qué resultado puede llamarse entregado; estado SMS comunicado por nodo. | Abstraer el proveedor de correo; no usar `delivered` sin evidencia del proveedor/destino. Adoptar outbox solo con política explícita de retención/redacción/reintentos: mejora recuperación, añade worker y ciclo de vida de PII. SMS sigue en nodo; demo Wi-Fi solo simulada. |
| Salud/readiness | Mantener solo health actual o añadir liveness/readiness; dependencias que mide, autenticación/exposición y datos públicos. | Mantener `GET /api/v1/health` estable; añadir readiness separada solo si el despliegue necesita esa señal, sin hostnames/secretos. Ayuda orquestación, pero revela condiciones de dependencias si se expone mal. |
| Rendimiento | Umbrales RNF-01–03, carga, perfil de hardware, método y componentes medidos. | Acordar cargas/umbrales reproducibles antes de declarar cumplimiento. No bloquea los nombres/formas de payload, pero sí criterios cuantitativos de aceptación. |

## Qué se puede congelar ahora y qué no

**Se puede fijar sin abrir decisiones de producto:** la separación REST/WS/MQTT, las direcciones y responsabilidades documentadas, REST como fuente canónica, push WS autenticado/por propietario sin replay durable, Mosquitto como broker, orden commit→ACK de aplicación, SMS en nodo/demo Wi-Fi y los tres tipos de evento como conceptos. El único path/shape implementado que se puede registrar como baseline es `GET /api/v1/health` con `{ "status": "ok" }`.

**Requiere confirmación explícita antes de congelar:** todos los paths/métodos de negocio (49 operaciones listadas, salvo el health baseline); DTOs/campos y respuestas; códigos/envelopes/paginación; autenticación y handshake; identidad/protocolo MQTT, temas, QoS/sesiones/ACL y payloads; reasignación; borrado/deduplicación; coordenadas; estados/timeout de ubicación; carga privada de fotos; estados/outbox de notificación; y la forma/exposición de readiness. El documento OpenAPI y el catálogo realtime marcan cada candidato `PROPOSED/PENDING`; no son aprobación ni implementación.

## Bloqueos y siguiente decisión requerida

La Fase 1 **no está completa**: faltan las decisiones anteriores y la aprobación, modificación o exclusión operación por operación. La próxima acción necesaria del equipo es revisar esta tabla y confirmar o cambiar primero los defaults de **sesión/handshake WebSocket**, **identidad y protocolo MQTT**, **estados de ubicación** y **carga de fotos**; estos cambian la superficie de seguridad/firmware y los DTOs. Después se puede congelar el contrato REST restante. No iniciar Fase 2 ni implementar rutas de negocio mientras persistan estos bloqueos.

**Riesgos:** los nombres/campos candidatos pueden parecer congelados a consumidores; se nombran con `.candidate` y extensiones de estado para evitarlo. El OpenAPI no representa código implementado salvo `/api/v1/health`; no validar un consumidor contra estas propuestas como si fueran contractuales. MQTT requiere prueba de compatibilidad con el firmware y el broker reales antes de elegir versión, QoS y sesiones. Estados de sincronización, ubicación y notificaciones no deben presentar “aplicado/actual/entregado” sin la evidencia indicada.

## Fuentes

- [Plan de desarrollo](plan-desarrollo-backend.md)
- [Inventario de endpoints](inventario-endpoints-backend.md)
- [Inventario de requisitos](inventario-requisitos-backend.md)
- [OpenAPI candidato](../contracts/openapi.candidate.json)
- [WebSocket/MQTT candidato](../contracts/realtime-mqtt.candidate.json)
