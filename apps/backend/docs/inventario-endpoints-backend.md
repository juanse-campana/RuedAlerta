# Inventario de endpoints del backend

**Estado de decisión:** están aprobadas las 49 operaciones REST por método y path, así como las reglas comunes de validación, envolturas de respuesta, semántica base de códigos HTTP, paginación y versionado descritas aquí. Esto no aprueba DTOs/respuestas por operación, restricciones exactas de campos, mapeo de estados por endpoint, filtros/orden específicos, ni implica implementación. Las políticas base de sesión están aprobadas; sus parámetros y autenticación WebSocket siguen pendientes.

**Baseline de implementación:** la única ruta actualmente implementada en el scaffold es `GET /api/v1/health`, que devuelve `{ "status": "ok" }`. Las demás operaciones aprobadas y los mensajes WebSocket/MQTT siguen sin implementarse; las decisiones de transporte, seguridad y flujos descritas aquí no equivalen a implementación. La ruta health no es una operación funcional del producto.

## 1. Decisión de transporte para el MVP

- **HTTP/REST:** canal obligatorio de solicitud/respuesta para consultas, altas, cambios, borrados y comandos iniciados por el usuario. La respuesta indica aceptación/resultado del backend; no significa que un nodo desconectado ya aplicó el cambio. También se usa para cargar el estado canónico y resincronizar la interfaz.
- **WebSocket:** canal `WSS` autenticado, solo servidor→frontend, para avisos asíncronos al propietario sobre eventos, conectividad, ubicación y resultados conocidos de notificación. En despliegue same-site se preferirá cookie de sesión y se validará `Origin` contra allowlist explícita; el backend deriva identidad y autorización de propietario del servidor y no acepta IDs de usuario/recurso provistos por el cliente como autorización. Nunca credenciales en URL. Si no es viable same-site, ticket WS corto y de un solo uso es fallback condicional y requiere aprobar una nueva operación REST antes de usarlo. WebSocket no sustituye REST ni es fuente de verdad.
- **MQTT:** comunicación entre nodo, Mosquitto y backend; no es un endpoint para el frontend. El backend persiste el evento y solo luego manda ACK de aplicación.

**Semántica de entrega:** el backend persiste primero el cambio y después emite el aviso WebSocket al propietario autorizado. El envelope común previsto incluye `messageId`, `type`, `schemaVersion`, `occurredAt`, `resourceId` y `data`; schemas exactos por evento siguen pendientes. La emisión es transitoria y no garantiza recepción ni replay durable; al conectar/reconectar, el frontend recupera estado canónico por HTTP/REST. Límites, heartbeat y detalles adicionales del handshake siguen pendientes. Un aviso no acredita entrega de SMS/correo.

```mermaid
flowchart LR
  U[Usuario] --> F[Frontend Next.js]
  F -->|HTTP REST: consultas y comandos| B[Backend NestJS]
  B -.->|WebSocket: avisos asíncronos| F
  N[Nodo ESP32] <-->|MQTT| M[Mosquitto]
  M <-->|MQTT interno| B
  B -->|commit transaccional| DB[(PostgreSQL)]
```

## 2. Convenciones

- `deviceId` identifica de forma estable e inmutable al nodo físico y es distinto del usuario, vehículo y registro/asignación. Las ACL MQTT se basan en esa identidad autenticada, no en IDs del cliente.
- Cada ruta protegida exige sesión válida y autorización del propietario en cada operación. Conocer un ID o URL no concede acceso.
- Las 49 combinaciones de método/path y las reglas comunes REST de la sección 7 están **aprobadas**. Los esquemas concretos y restricciones por operación, el mapeo de estados/códigos por endpoint, filtros/orden específicos, límites de dominio y políticas de retry siguen pendientes.
- IDs CU/RF expresan trazabilidad, no implementación. No se propone rol admin ni API para administrar usuarios ajenos.

## 3. Operaciones HTTP/REST aprobadas

| Operación | Método y ruta aprobados | Acceso previsto | Trazabilidad | Estado / advertencia |
|---|---|---|---|---|
| Registrar cuenta | `POST /api/v1/auth/registrations` | Público | CU-01; RF-01, RF-23 | Verificación de correo antes del acceso protegido; errores anti-enumeración pendientes. |
| Solicitar envío/verificación de correo | `POST /api/v1/auth/email-verification-requests` | Público; correo sujeto al flujo | CU-01; RF-01 | Expiración, reenvío y límites pendientes. |
| Confirmar correo | `POST /api/v1/auth/email-verification-confirmations` | Prueba válida | CU-01; RF-01 | Token de un uso y manejo de expiración pendientes. |
| Crear sesión / login | `POST /api/v1/auth/sessions` | Público; cuenta verificada | CU-01; RF-01, RF-34 | Access JWT en `Authorization: Bearer` aprobado; quedan pendientes claims, firma/keys, TTL y efecto de logout sobre access JWT emitidos. |
| Renovar sesión | `POST /api/v1/auth/session-renewals` | Token de renovación | CU-01; RF-01, RF-34 | Refresh opaco de un solo uso y rotatorio en cookie `HttpOnly`/`Secure`; almacenar hash asociado a sesión; reuso de un token anterior revoca esa sesión. TTL, nombre/Path/SameSite, CSRF/Origin y evidencia/retención para detectar reuso quedan pendientes. |
| Cerrar sesión actual | `DELETE /api/v1/auth/sessions/current` | Sesión autenticada | CU-01; RF-34 | Revoca renovación; no define efecto sobre JWT ya emitido. |
| Solicitar recuperación | `POST /api/v1/auth/password-recovery-requests` | Público | CU-01; RF-01 | Respuesta no debe revelar si la cuenta existe; mecanismo pendiente. |
| Confirmar recuperación | `POST /api/v1/auth/password-recovery-confirmations` | Prueba válida | CU-01; RF-01 | Reglas de contraseña e invalidación de sesiones pendientes. |
| Consultar perfil propio | `GET /api/v1/me` | Sesión autenticada | CU-01; RF-23 | Solo datos autorizados. |
| Editar perfil | `PATCH /api/v1/me` | Sesión autenticada | CU-01; RF-23 | **Pendiente:** edición de correo/teléfono, reverificación y campos editables. |
| Solicitar eliminación de cuenta | `POST /api/v1/me/account-deletion-requests` | Sesión autenticada y confirmación explícita | CU-12; RF-30, RF-34 | Trabajo asíncrono; no declarar completado antes de confirmación de revocación MQTT. |
| Consultar eliminación en curso | `GET /api/v1/me/account-deletion-requests/current` | Usuario autorizado o mecanismo seguro de estado | CU-12; RF-30 | Acceso tras bloquear la cuenta requiere decisión. |
| Listar nodos propios | `GET /api/v1/nodes` | Sesión autenticada | CU-02; RF-02, RF-03, RF-16, RF-20 | Solo propiedad del usuario actual. |
| Consultar nodo y estado | `GET /api/v1/nodes/{nodeId}` | Propietario | CU-02; RF-03, RF-16, RF-20 | Estado conocido/última comunicación no prueba persistencia de eventos. |
| Iniciar registro/vinculación | `POST /api/v1/node-registrations` | Sesión y prueba de posesión (pendiente) | CU-02; RF-02, RF-16 | No implementar hasta definir aprovisionamiento, identidad y propiedad. |
| Iniciar reasignación vehículo–nodo | `POST /api/v1/nodes/{nodeId}/vehicle-assignments` | Propietario | CU-10; RF-17, RF-24 | Respuesta asíncrona `202` con `transitionId`; la asignación anterior conserva autoridad hasta ACK del nodo de la revisión exacta. Mensajes/eventos incluyen generación/época para no reasignar eventos tardíos. Offline/fallo queda pendiente; cancelación, timeout y barrera detallada siguen pendientes. |
| Consultar transición de reasignación | `GET /api/v1/vehicle-assignment-transitions/{transitionId}` | Propietario | CU-10; RF-17 | Consultar el estado de la transición `202`; vocabulario, timeout y cancelación siguen pendientes. |
| Listar vehículos propios | `GET /api/v1/vehicles` | Sesión autenticada | CU-10; RF-24 | Paginación común por cursor; filtros y orden específicos pendientes. |
| Crear vehículo | `POST /api/v1/vehicles` | Sesión autenticada | CU-10; RF-24, RF-25 | Alias/tipo y campos opcionales conforme ERS. |
| Consultar/editar/retirar vehículo | `GET/PATCH/DELETE /api/v1/vehicles/{vehicleId}` | Propietario | CU-10; RF-17, RF-24 | DELETE propuesto como retiro lógico, preservando historial. |
| Consultar marcas | `GET /api/v1/vehicle-brands` | Sesión autenticada | CU-10; RF-25 | Catálogo compartido; búsqueda pendiente. |
| Crear marca | `POST /api/v1/vehicle-brands` | Sesión autenticada | CU-10; RF-25 | Duplicados y propiedad de entradas pendientes. |
| Consultar modelos | `GET /api/v1/vehicle-brands/{brandId}/models` | Sesión autenticada | CU-10; RF-25 | Modelos limitados a marca indicada. |
| Crear modelo | `POST /api/v1/vehicle-brands/{brandId}/models` | Sesión autenticada | CU-10; RF-25 | Relación marca-modelo validada en backend. |
| Listar fotos del vehículo | `GET /api/v1/vehicles/{vehicleId}/photos` | Propietario | CU-10; RF-26, RNF-05 | Autorizar cada lectura como propietario y entregar acceso mediante URL firmada de corta duración; no publicar URL permanente. |
| Añadir foto | `POST /api/v1/vehicles/{vehicleId}/photos` | Propietario | CU-10; RF-26, RNF-05 | MVP: carga mediada por backend a bucket privado. Mantener máximo 10 fotos/10 MB; unidad decimal/binaria y MIME/fallo de carga exactos pendientes. |
| Elegir foto principal | `PUT /api/v1/vehicles/{vehicleId}/photos/{photoId}/primary` | Propietario | CU-10; RF-26 | Transacción debe impedir principales concurrentes. |
| Eliminar foto | `DELETE /api/v1/vehicles/{vehicleId}/photos/{photoId}` | Propietario | CU-10; RF-26 | Promover atómicamente la siguiente foto principal; limpiar el objeto privado después, con reintento seguro si falla el bucket. |
| Listar contactos propios | `GET /api/v1/emergency-contacts` | Sesión autenticada | CU-03; RF-04, RF-32 | No exponer contactos de otros usuarios. |
| Crear contacto | `POST /api/v1/emergency-contacts` | Sesión autenticada | CU-03; RF-04, RF-32 | Validar obligatorios y duplicados dentro de la lista. |
| Consultar/editar/eliminar contacto | `GET/PATCH/DELETE /api/v1/emergency-contacts/{contactId}` | Propietario | CU-03; RF-28, RF-32 | Al borrar, conservar intentos previos sin PII; sync del nodo puede quedar pendiente. |
| Consultar contactos asignados a nodo | `GET /api/v1/nodes/{nodeId}/emergency-contacts` | Propietario | CU-03; RF-04, RF-29 | Revisiones/estado deseado-aplicado sujetos al protocolo. |
| Reemplazar selección de contactos | `PUT /api/v1/nodes/{nodeId}/emergency-contacts` | Propietario | CU-03; RF-04, RF-29 | HTTP confirma configuración guardada/aceptada, no aplicación en un nodo offline. |
| Consultar estado de sincronización | `GET /api/v1/nodes/{nodeId}/contact-synchronization` | Propietario | CU-03; RF-29 | Estados/revisión/hora conocidos; esquema pendiente. |
| Consultar historial del nodo | `GET /api/v1/nodes/{nodeId}/events` | Propietario | CU-08; RF-13, RF-22 | Eventos sin TTL; paginación común por cursor; filtros y orden específicos pendientes. |
| Consultar detalle de evento | `GET /api/v1/events/{eventId}` | Propietario del nodo asociado | CU-08; RF-13, RF-22 | No inventar hora, ubicación ni vehículo. |
| Consultar intentos de aviso | `GET /api/v1/events/{eventId}/notification-attempts` | Propietario del nodo asociado | CU-07, CU-08; RF-12, RF-31 | Resultado conocido; no filtrar PII de contactos borrados. |
| Borrar evento | `DELETE /api/v1/events/{eventId}` | Propietario del nodo asociado | CU-11; RF-27 | Borrar intentos y crear marcador anti-reenvío. |
| Solicitar ubicación | `POST /api/v1/nodes/{nodeId}/location-requests` | Propietario | CU-04; RF-05, RF-06, RF-21 | Persistir la solicitud y responder `202` con `requestId`; publicar solicitud MQTT con esa correlación y deadline. Respuesta del nodo incluye el mismo ID, coordenadas y `capturedAt` si se conoce; backend persiste antes de avisar por WS. Timeout exacto pendiente; respuesta tardía es historial y no ubicación actual. |
| Listar solicitudes ubicación | `GET /api/v1/nodes/{nodeId}/location-requests` | Propietario | CU-04, CU-11; RF-21, RF-33 | Sin TTL automático; paginación común por cursor; filtros y orden específicos pendientes. |
| Consultar solicitud/respuesta | `GET /api/v1/location-requests/{requestId}` | Propietario | CU-04; RF-05, RF-06, RF-21 | Estado y momento de obtención conocidos; respuesta tardía pendiente. |
| Borrar solicitud/respuesta | `DELETE /api/v1/location-requests/{requestId}` | Propietario | CU-11; RF-21, RF-33 | Solo propia; comportamiento ante respuesta tardía pendiente. |

### 3.1 Transporte por operación

Todas las rutas de la sección 3 se invocan por **HTTP/REST**. WebSocket no sustituye una ruta de lectura o escritura: se usa en los flujos siguientes para avisar al frontend de cambios asíncronos, evitando polling periódico. Las rutas REST siguen siendo necesarias para iniciar la acción, consultar el estado actual y recuperar datos tras una desconexión. Las rutas no listadas en esta tabla son **HTTP/REST únicamente** para el MVP.

| Rutas REST relacionadas | Uso de HTTP/REST | Aviso WebSocket complementario |
|---|---|---|
| `GET /api/v1/nodes`; `GET /api/v1/nodes/{nodeId}` | Cargar la lista y el estado conocido del nodo. | `node.connectivity.changed` cuando cambia la conectividad observada; el frontend actualiza el indicador mientras está conectado. |
| `GET /api/v1/nodes/{nodeId}/events`; `GET /api/v1/events/{eventId}` | Cargar historial y detalle persistidos. | `event.registered` avisa que hay un evento nuevo persistido; el frontend puede volver a consultar el historial o detalle por REST. |
| `GET /api/v1/events/{eventId}/notification-attempts` | Consultar resultados conocidos de avisos. | `notification.attempt.updated` avisa de un cambio de estado conocido; no confirma por sí solo que correo o SMS se haya entregado. |
| `PUT /api/v1/nodes/{nodeId}/emergency-contacts`; `GET /api/v1/nodes/{nodeId}/contact-synchronization` | Guardar la selección y consultar el estado deseado/aplicado. | `contacts.synchronization.changed` informa una confirmación o un estado aún pendiente del nodo; el cambio de contactos se inicia por REST. |
| `POST /api/v1/nodes/{nodeId}/location-requests`; `GET /api/v1/nodes/{nodeId}/location-requests`; `GET /api/v1/location-requests/{requestId}` | Iniciar la solicitud y consultar lista/estado/respuesta persistidos. | `location.request.updated` avisa que llegó una respuesta o se conoce una indisponibilidad; el backend entrega la solicitud al nodo por MQTT. |
| `POST /api/v1/me/account-deletion-requests`; `GET /api/v1/me/account-deletion-requests/current` | Iniciar y consultar el proceso. | `account.deletion.updated` puede avisar mientras la sesión siga autorizada y el canal permanezca activo; la consulta REST debe seguir disponible mediante un mecanismo seguro. |

**HTTP/REST únicamente:** autenticación y sesiones, perfil, registro y reasignación de nodos, vehículos, marcas/modelos, fotos, operaciones CRUD de contactos, eliminación de eventos y solicitudes, y endpoints operativos. La reasignación sigue por REST porque todavía no se definió un evento WebSocket para su transición.

Las acciones del usuario inician por HTTP. Una respuesta HTTP de “guardado” no debe significar que nodo offline ya sincronizó contactos o completó una solicitud de ubicación; el backend comunica estados observados.

## 4. WebSocket de avisos para el MVP

**Decisión:** incluir un canal autenticado `/ws` del backend al frontend para informar cambios en datos visibles al usuario. El servidor determina y filtra los recursos a partir de la identidad autenticada y su autorización de propietario. Las operaciones de lectura/escritura siguen en HTTP/REST. No aceptar suscripciones arbitrarias basadas solo en un ID de nodo.

| Mensaje de servidor previsto | Propósito | Trazabilidad | Límite |
|---|---|---|---|
| `event.registered` | Nuevo evento persistido disponible en historial | CU-05–CU-08; RF-13, RF-19, RF-22 | Enviar solo después de commit. |
| `node.connectivity.changed` | Cambio conocido de conexión/última comunicación | CU-02; RF-20, RN-07 | No implica eventos persistidos ni avisos entregados. |
| `contacts.synchronization.changed` | Nodo confirma lista o sigue pendiente | CU-03; RF-29 | “Aplicada” solo tras confirmación correspondiente. |
| `location.request.updated` | Solicitud recibió respuesta o indisponibilidad | CU-04; RF-05, RF-06, RF-21 | Puede dirigir a leer detalle REST; ubicación con hora explícita. |
| `notification.attempt.updated` | Resultado de los intentos de correo ejecutados por el backend y estado de los intentos SMS reportado por el nodo; la simulación de comportamiento SMS sobre Wi-Fi se limita a la demo semestral. | CU-07; RF-12, RF-31 | No afirmar “entregado” sin evidencia; la simulación por Wi-Fi no equivale a SMS celular ni confirma entrega. |
| `account.deletion.updated` | Estado de eliminación persistente cambió | CU-12; RF-30 | Consultar estatus después del bloqueo requiere mecanismo seguro aún pendiente. |

**Detalles por cerrar antes de implementar:** transporte exacto de credenciales en el handshake (sin credenciales en URL ni logs), esquema/envelope con IDs estables, marcas de tiempo y correlación, autorización/revalidación de sesión, heartbeat, límites de conexiones/mensajes y manejo de reconexión. La recuperación de estado se hace mediante HTTP/REST; replay durable no forma parte de la decisión del MVP.

WebSocket se limita a avisos asíncronos: para CRUD, validaciones y resultado inmediato HTTP es más simple; usar WebSocket para todo obliga a construir correlación, errores y protocolo redundante.

## 5. MQTT: flujos internos, no endpoints frontend

| Flujo | Dirección | Trazabilidad | Regla |
|---|---|---|---|
| Eventos clasificados | Nodo → Mosquitto → backend | IE-02; CU-05–CU-06; RF-07–RF-09, RF-18–RF-19, RF-22, RF-35 | Tema/payload/QoS/sesión/versionado pendientes; persistir antes del ACK de aplicación. |
| ACK de aplicación | Backend → Mosquitto → nodo | RF-18–RF-19; RN-06; RNF-06 | Solo posterior al commit y correlacionado con nodo+evento. PUBACK no basta. |
| Solicitud de ubicación | Backend → Mosquitto → nodo | CU-04; RF-05, RF-21 | Correlación por ID; tiempo de espera/desconexión pendientes. |
| Respuesta de ubicación | Nodo → Mosquitto → backend | RF-05, RF-06, RF-21, RF-22 | No presentar posición antigua como actual. |
| Cambios de contactos y confirmación | Backend ↔ nodo | CU-03; RF-04, RF-29 | Pendiente hasta confirmación; nodo offline mantiene lista anterior. |
| Estado/resultado SMS | Nodo → Mosquitto → backend | RF-20, RF-31; RN-07 | Resultado conocido no equivale a recepción por el contacto. |

No definir nombres de tópicos/QoS aquí: corresponden al contrato MQTT y seguridad del broker, aún pendientes. El navegador no se conecta a Mosquitto.

## 6. Endpoints operativos aprobados

Los paths y métodos `GET /health/live` y `GET /health/ready` forman parte de las 49 operaciones REST aprobadas como superficie; esto no fija su semántica, dependencias evaluadas, exposición, autenticación ni datos devueltos. No son endpoints de administración y no deben confundirse con `GET /api/v1/health` del scaffold, que sí está implementado. Liveness comprueba el proceso; readiness podría evaluar dependencias según el despliegue. Nunca incluir secretos, hostnames internos o PII.

## 7. Flujos WebSocket, MQTT y asíncronos aprobados

- **WebSocket:** usar WSS; same-site session cookie preferida en despliegues same-site; allowlist de `Origin`; identidad/sesión activa y propietario verificados por servidor; nunca token en URL. Un ticket WS de un solo uso y corto plazo solo sería alternativa si se aprueba otra operación REST. Avisos server→client después de persistir; sin replay durable y con resincronización REST. Envelope común previsto: `messageId`, `type`, `schemaVersion`, `occurredAt`, `resourceId`, `data`.
- **MQTT:** credenciales únicas/revocables por nodo y ACL de mínimo privilegio; identidad estable `deviceId`, separada de usuario/vehículo. Prefijo aprobado sin slash inicial: `ruedalerta/v1/nodes/{deviceId}/{direction}/{messageType}`, separando dirección `up`/`down`. UTF-8 JSON con `schemaVersion`, `messageId` estable, `correlationId` para request/response y timestamp solo cuando se conoce; campos exactos por mensaje siguen pendientes. QoS 1 para eventos, comandos y ACK críticos, con idempotencia/deduplicación. PUBACK no es commit; ACK de aplicación solo tras commit, repetible para duplicado persistido. Retener solo conectividad/LWT no sensible; nunca eventos, comandos, contactos ni PII. Contactos deseados se persisten y reenvían explícitamente al reconectar.
- **Sesiones/reconexión MQTT:** backend con client ID estable, sesión persistente y persistencia en disco del broker; el nodo puede usar sesión limpia porque mantiene eventos pendientes en flash hasta ACK de aplicación y el backend reenvía la revisión vigente de contactos. Reintentos del nodo usan backoff exponencial con jitter; límites de cola, expiración y valores de backoff pendientes. Si soporte MQTT 5 no se confirma en firmware, usar MQTT 3.1.1 como baseline; prueba de compatibilidad aún pendiente. TLS con validación de certificado si el broker se expone a red pública; no credenciales/PII en temas o logs.
- **Ubicación:** REST persiste y devuelve `202` + `requestId`; mensaje MQTT lleva correlación/deadline; respuesta repite ID, coordenadas y hora de captura si conocida; persistir antes de WS. Respuestas tardías son históricas. Timeout, estados y política tras borrar request pendientes.
- **Reasignación:** `202` + `transitionId`; la asignación vieja sigue vigente hasta ACK exacto de revisión del nodo. Incluir generación/época en mensajes y eventos para que eventos tardíos no se atribuyan al vehículo nuevo. Offline/fallo deja la transición pendiente; timeout/cancelación/barrera detallada pendientes.
- **Fotos:** solo REST, no MQTT/WS. Carga mediada por backend a bucket privado; guardar referencia en DB, autorización del propietario antes de lectura y URL firmada corta; sin URL pública permanente. Al borrar, promover principal atómicamente y luego limpiar objeto con recuperación/reintento seguro.
- **Avisos:** backend intenta email después de persistir evento; nodo intenta SMS independientemente de MQTT y reporta resultado al reconectar. Demo Wi-Fi solo simula SMS, no acredita SMS celular ni entrega. No afirmar `delivered` sin evidencia. Uso del outbox y políticas de retry/idempotencia/PII siguen pendientes.

## 8. Reglas REST comunes aprobadas

- Versionado: conservar `/api/v1`; los cambios compatibles dentro de esa versión serán aditivos. Un cambio incompatible requiere una nueva versión, como `/api/v2`.
- Validación: validar en servidor con allowlist de campos, rechazar campos no permitidos y no aplicar coerción implícita. En `PATCH`, campo omitido significa sin cambios; `null` solo se acepta cuando el DTO correspondiente lo permita. Las restricciones detalladas se definen por DTO.
- Respuestas: éxitos bajo `data`. Errores bajo `error` con `code`, mensaje seguro y `requestId`; incluir errores por campo cuando aplique. No exponer stack traces, PII ni detalles internos.
- Estados base: `200` para consultas/actualizaciones, `201` para creación síncrona, `202` para comandos asíncronos y `204` para `DELETE` sin cuerpo. Errores comunes: `400` entrada inválida, `401` sesión ausente o inválida, `404` recurso inexistente o no autorizado (ocultando su existencia cuando corresponda) y `409` conflicto. El mapeo exacto por operación queda pendiente.
- Paginación: cursor opaco, `limit` por defecto `20` y máximo `100`, con orden estable. Filtros y orden se permiten solo mediante allowlist específica de cada endpoint.
- Sesión: access JWT enviado por `Authorization: Bearer`. Refresh opaco de un solo uso/rotatorio mediante cookie `HttpOnly`/`Secure`, guardando su hash ligado a una sesión; reusar un refresh anterior revoca esa sesión. Se debe conservar evidencia no reversible suficiente para relacionar el token previo con la sesión/familia y detectar el reuso; mecanismo exacto y retención quedan pendientes.

**Todavía pendiente antes de congelar el contrato completo:** DTOs y respuestas por operación, restricciones concretas de campos, errores y estados por endpoint, filtros/orden específicos y límites de dominio; TTLs, claims, firma/rotación de keys, efecto preciso del logout sobre access JWT emitidos, nombre/Path/SameSite de cookie, CSRF/Origin, anti-enumeración, autenticación/handshake/revalidación WebSocket y contratos MQTT. El OpenAPI completo sigue `PROPOSED/PENDING`; su aprobación no equivale a implementación.
4. Resolver aprovisionamiento/vinculación, autorización y barrera de reasignación antes de habilitar esas operaciones.
5. Cerrar MQTT y correlación con las respuestas HTTP/WebSocket.
6. Definir estados/transiciones de evento, ubicación, sync, notificaciones y eliminación de cuenta.
7. Decidir protección/carga de fotos y coordenadas, logging seguro y política de retención.
8. Cerrar autenticación, autorización y límites del WebSocket, así como heartbeat y reconexión; mantener HTTP/REST como fuente de verdad y resincronización.

## 9. Fuentes

- [Casos de uso](../../../docs/casos-de-uso.md) — CU-01–CU-12.
- [ERS](../../../docs/requisitos-ieee830.md) — IE-01–IE-04, RF-01–RF-35, RNF-01–RNF-07, RD-01–RD-03 y RO-01–RO-03.
- [Arquitectura](../../../ARCHITECTURE.md) y [seguridad](../../../SECURITY.md).
- [Decisiones de datos](../../../docs/decisiones-diseno-datos.md), [diseño lógico PostgreSQL](../../../docs/diseno-base-datos.md), [diagrama ER](../../../docs/diagrama-entidad-relacion.md).
- [UI/UX frontend](../../frontend/docs/ui-ux.md) — propuesta de pantallas/estados, no contrato.
- [Requisitos del nodo](../../node/docs/requisitos-nodo.md).

La decisión del proyecto para el MVP es HTTP/REST más WebSocket en la comunicación frontend–backend y MQTT en la comunicación nodo–broker–backend. Las 49 operaciones REST y reglas comunes están aprobadas, pero el contrato completo sigue abierto y las operaciones de negocio no están implementadas; la aprobación debe reflejarse en la ERS antes de congelar OpenAPI.

