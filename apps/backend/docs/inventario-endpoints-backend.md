# Inventario propuesto de endpoints del backend

**Estado:** inventario propuesto; no describe rutas de negocio implementadas ni un contrato completo aprobado. Para el MVP se decidió usar HTTP/REST y WebSocket entre frontend y backend. Los métodos, rutas bajo `/api/v1`, el canal `/ws`, los DTOs y el esquema de mensajes siguen siendo sugerencias a validar.

**Baseline de implementación:** la única ruta del backend actualmente implementada es `GET /api/v1/health`, que devuelve `{ "status": "ok" }`. Las operaciones de negocio y mensajes de este inventario siguen pendientes; la ruta de health no es una operación funcional del producto.

## 1. Decisión de transporte para el MVP

- **HTTP/REST:** canal obligatorio de solicitud/respuesta para consultas, altas, cambios, borrados y comandos iniciados por el usuario. La respuesta indica aceptación/resultado del backend; no significa que un nodo desconectado ya aplicó el cambio. También se usa para cargar el estado canónico y resincronizar la interfaz.
- **WebSocket:** canal autenticado, incluido en el MVP, para avisos asíncronos del backend al frontend cuando cambie un estado visible, especialmente eventos/alertas, conectividad de nodos, solicitudes de ubicación y resultados de intentos de notificación. No reemplaza las rutas HTTP ni es fuente de verdad.
- **MQTT:** comunicación entre nodo, Mosquitto y backend; no es un endpoint para el frontend. El backend persiste el evento y solo luego manda ACK de aplicación.

**Semántica de entrega:** el backend persiste primero el cambio y después emite el aviso WebSocket al propietario autorizado. La emisión es transitoria y no garantiza recepción cuando el cliente está desconectado; no se promete replay durable. Al conectarse o reconectarse, el frontend recupera por HTTP/REST el estado/historial canónico. Un aviso nunca equivale por sí solo a confirmación de entrega de SMS o correo.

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

- `nodeId` representa la asociación/registro de un nodo con su propietario; el mapeo exacto a ID físico y `device_registrations.id` debe fijarse en el contrato.
- Cada ruta protegida exige sesión válida y autorización del propietario en cada operación. Conocer un ID o URL no concede acceso.
- Los paths y métodos son **propuestas**; no se fijan DTO, códigos de error, esquema de respuesta, paginación, límites o políticas de retry no definidos en la ERS.
- IDs CU/RF expresan trazabilidad, no implementación. No se propone rol admin ni API para administrar usuarios ajenos.

## 3. API HTTP/REST propuesta

| Operación | Método y ruta sugerida | Acceso previsto | Trazabilidad | Estado / advertencia |
|---|---|---|---|---|
| Registrar cuenta | `POST /api/v1/auth/registrations` | Público | CU-01; RF-01, RF-23 | Verificación de correo antes del acceso protegido; errores anti-enumeración pendientes. |
| Solicitar envío/verificación de correo | `POST /api/v1/auth/email-verification-requests` | Público; correo sujeto al flujo | CU-01; RF-01 | Expiración, reenvío y límites pendientes. |
| Confirmar correo | `POST /api/v1/auth/email-verification-confirmations` | Prueba válida | CU-01; RF-01 | Token de un uso y manejo de expiración pendientes. |
| Crear sesión / login | `POST /api/v1/auth/sessions` | Público; cuenta verificada | CU-01; RF-01, RF-34 | Transporte/almacenamiento de tokens pendiente. |
| Renovar sesión | `POST /api/v1/auth/session-renewals` | Token de renovación | CU-01; RF-01, RF-34 | Rotación, expiración y formato pendientes. |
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
| Iniciar reasignación vehículo–nodo | `POST /api/v1/nodes/{nodeId}/vehicle-assignments` | Propietario | CU-10; RF-17, RF-24 | Operación potencialmente asíncrona; no confirmar hasta sincronizar y completar barrera. |
| Consultar transición de reasignación | `GET /api/v1/vehicle-assignment-transitions/{transitionId}` | Propietario | CU-10; RF-17 | Propuesta si se adopta flujo asíncrono; estados/cancelación pendientes. |
| Listar vehículos propios | `GET /api/v1/vehicles` | Sesión autenticada | CU-10; RF-24 | Filtros/paginación pendientes. |
| Crear vehículo | `POST /api/v1/vehicles` | Sesión autenticada | CU-10; RF-24, RF-25 | Alias/tipo y campos opcionales conforme ERS. |
| Consultar/editar/retirar vehículo | `GET/PATCH/DELETE /api/v1/vehicles/{vehicleId}` | Propietario | CU-10; RF-17, RF-24 | DELETE propuesto como retiro lógico, preservando historial. |
| Consultar marcas | `GET /api/v1/vehicle-brands` | Sesión autenticada | CU-10; RF-25 | Catálogo compartido; búsqueda pendiente. |
| Crear marca | `POST /api/v1/vehicle-brands` | Sesión autenticada | CU-10; RF-25 | Duplicados y propiedad de entradas pendientes. |
| Consultar modelos | `GET /api/v1/vehicle-brands/{brandId}/models` | Sesión autenticada | CU-10; RF-25 | Modelos limitados a marca indicada. |
| Crear modelo | `POST /api/v1/vehicle-brands/{brandId}/models` | Sesión autenticada | CU-10; RF-25 | Relación marca-modelo validada en backend. |
| Listar fotos del vehículo | `GET /api/v1/vehicles/{vehicleId}/photos` | Propietario | CU-10; RF-26, RNF-05 | Propuesta; solo mostrar referencias privadas autorizadas, sin URL pública abierta por defecto. |
| Añadir foto | `POST /api/v1/vehicles/{vehicleId}/photos` | Propietario | CU-10; RF-26, RNF-05 | Upload por backend vs URL temporal de bucket pendiente; validar privacidad, formato y tamaño. |
| Elegir foto principal | `PUT /api/v1/vehicles/{vehicleId}/photos/{photoId}/primary` | Propietario | CU-10; RF-26 | Transacción debe impedir principales concurrentes. |
| Eliminar foto | `DELETE /api/v1/vehicles/{vehicleId}/photos/{photoId}` | Propietario | CU-10; RF-26 | Si es principal, promover la más antigua restante. |
| Listar contactos propios | `GET /api/v1/emergency-contacts` | Sesión autenticada | CU-03; RF-04, RF-32 | No exponer contactos de otros usuarios. |
| Crear contacto | `POST /api/v1/emergency-contacts` | Sesión autenticada | CU-03; RF-04, RF-32 | Validar obligatorios y duplicados dentro de la lista. |
| Consultar/editar/eliminar contacto | `GET/PATCH/DELETE /api/v1/emergency-contacts/{contactId}` | Propietario | CU-03; RF-28, RF-32 | Al borrar, conservar intentos previos sin PII; sync del nodo puede quedar pendiente. |
| Consultar contactos asignados a nodo | `GET /api/v1/nodes/{nodeId}/emergency-contacts` | Propietario | CU-03; RF-04, RF-29 | Revisiones/estado deseado-aplicado sujetos al protocolo. |
| Reemplazar selección de contactos | `PUT /api/v1/nodes/{nodeId}/emergency-contacts` | Propietario | CU-03; RF-04, RF-29 | HTTP confirma configuración guardada/aceptada, no aplicación en un nodo offline. |
| Consultar estado de sincronización | `GET /api/v1/nodes/{nodeId}/contact-synchronization` | Propietario | CU-03; RF-29 | Estados/revisión/hora conocidos; esquema pendiente. |
| Consultar historial del nodo | `GET /api/v1/nodes/{nodeId}/events` | Propietario | CU-08; RF-13, RF-22 | Eventos sin TTL; orden/filtros/paginación por definir. |
| Consultar detalle de evento | `GET /api/v1/events/{eventId}` | Propietario del nodo asociado | CU-08; RF-13, RF-22 | No inventar hora, ubicación ni vehículo. |
| Consultar intentos de aviso | `GET /api/v1/events/{eventId}/notification-attempts` | Propietario del nodo asociado | CU-07, CU-08; RF-12, RF-31 | Resultado conocido; no filtrar PII de contactos borrados. |
| Borrar evento | `DELETE /api/v1/events/{eventId}` | Propietario del nodo asociado | CU-11; RF-27 | Borrar intentos y crear marcador anti-reenvío. |
| Solicitar ubicación | `POST /api/v1/nodes/{nodeId}/location-requests` | Propietario | CU-04; RF-05, RF-06, RF-21 | HTTP inicia; backend registra y envía por MQTT. La respuesta puede llegar después; timeout/HTTP status pendientes. |
| Listar solicitudes ubicación | `GET /api/v1/nodes/{nodeId}/location-requests` | Propietario | CU-04, CU-11; RF-21, RF-33 | Sin TTL automático; orden/paginación pendientes. |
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

## 6. Endpoints operativos propuestos

Como apoyo a CU-09/RF-14 y RO-03 se pueden considerar `GET /health/live` y `GET /health/ready`. Son propuesta operativa, no rutas aprobadas ni endpoints de administración; no deben confundirse con el `GET /api/v1/health` del scaffold, que sí está implementado. Liveness comprueba el proceso; readiness podría evaluar dependencias según el despliegue. Exposición, autenticación y datos devueltos deben decidirse; nunca incluir secretos, hostnames internos o PII.

## 7. Decisiones previas a congelar contrato

1. Congelar los paths/métodos REST y el contrato de mensajes WebSocket; definir qué cambios constituyen una actualización en vivo.
2. Aprobar paths, métodos, versión, DTOs, estados HTTP, envelope de error, paginación, límites y rate-limits.
3. Cerrar mecanismo de sesión/tokens, CSRF si aplica, revocación y anti-enumeración.
4. Resolver aprovisionamiento/vinculación, autorización y barrera de reasignación antes de habilitar esas operaciones.
5. Cerrar MQTT y correlación con las respuestas HTTP/WebSocket.
6. Definir estados/transiciones de evento, ubicación, sync, notificaciones y eliminación de cuenta.
7. Decidir protección/carga de fotos y coordenadas, logging seguro y política de retención.
8. Cerrar autenticación, autorización y límites del WebSocket, así como heartbeat y reconexión; mantener HTTP/REST como fuente de verdad y resincronización.

## 8. Fuentes

- [Casos de uso](../../../docs/casos-de-uso.md) — CU-01–CU-12.
- [ERS](../../../docs/requisitos-ieee830.md) — IE-01–IE-04, RF-01–RF-35, RNF-01–RNF-07, RD-01–RD-03 y RO-01–RO-03.
- [Arquitectura](../../../ARCHITECTURE.md) y [seguridad](../../../SECURITY.md).
- [Decisiones de datos](../../../docs/decisiones-diseno-datos.md), [diseño lógico PostgreSQL](../../../docs/diseno-base-datos.md), [diagrama ER](../../../docs/diagrama-entidad-relacion.md).
- [UI/UX frontend](../../frontend/docs/ui-ux.md) — propuesta de pantallas/estados, no contrato.
- [Requisitos del nodo](../../node/docs/requisitos-nodo.md).

La decisión del proyecto para el MVP es HTTP/REST más WebSocket en la comunicación frontend–backend y MQTT en la comunicación nodo–broker–backend. Esta decisión no aprueba rutas, payloads ni código implementado, y aún debe reflejarse en la ERS antes de congelar OpenAPI o desarrollar el contrato.

