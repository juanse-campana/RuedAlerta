# Arquitectura inicial de RuedAlerta

**Estado:** propuesta inicial para revisión. La problemática y los límites del proyecto están en [problem-statement.md](docs/problem-statement.md); los flujos funcionales, en [casos-de-uso.md](docs/casos-de-uso.md).

## Alcance

Una instalación autogestionada admitirá varios usuarios y varios nodos por usuario. Cada nodo corresponde al prototipo instalado en una bicicleta o motocicleta. La primera versión tendrá **un broker MQTT, un backend, un frontend y una base de datos**. El backend se plantea como una aplicación monolítica; los demás componentes son procesos o servicios separados. No se propone un clúster ni un API Gateway para esta etapa.

```text
Nodos de bicicletas y motocicletas
          ↕ MQTT
    Eclipse Mosquitto (uno)
          ↕ MQTT
 Backend NestJS/TypeScript ↔ PostgreSQL
          ↕ HTTP/REST; WebSocket push al frontend
      Frontend Next.js
          ↕
       Usuarios
```

El correo, la red celular para SMS, el almacenamiento externo de imágenes y ECU 911 son externos al diagrama. El proveedor de correo, módem y almacenamiento no se han seleccionado. La integración directa con ECU 911 sigue sujeta a validación y no se presupone disponible.

## Tecnologías seleccionadas

- **Backend:** NestJS con TypeScript, organizado inicialmente como un monolito.
- **Frontend:** Next.js con TypeScript y App Router, inicializado en `apps/frontend/`. Los detalles de implementación se definirán más adelante.
- **Persistencia backend:** PostgreSQL, con Prisma ORM para el acceso a datos y Prisma Migrate para migraciones versionadas.
- **Broker MQTT:** Eclipse Mosquitto.

El frontend y el esqueleto del backend están inicializados. El backend tiene un esquema Prisma inicial y migraciones versionadas; estas se aplicaron a la base local de desarrollo `ruedalerta_dev` en PostgreSQL 17.0. La API de negocio y el broker aún no están implementados. La versión PostgreSQL y los procedimientos de despliegue para otras instalaciones siguen pendientes.

## Responsabilidades

| Componente | Responsabilidad prevista |
|---|---|
| Nodo | Detectar eventos, persistirlos y comunicarse por MQTT mediante Wi-Fi; intentará SMS mediante módem y red celular independientes del broker. El hardware celular aún no está seleccionado. |
| Broker | Distribuir mensajes; admitir credenciales únicas/revocables por nodo y ACL por `deviceId`/dirección con mínimo privilegio; persistencia en disco y sesión backend persistente. |
| Backend | Gestionar usuarios, vinculación y permisos de nodos, procesar eventos, solicitudes de ubicación y notificaciones, y ofrecer HTTP/REST y WebSocket autenticado al frontend. |
| Base de datos | Almacenar usuarios, nodos, asociaciones, contactos, eventos y estados necesarios. Existe un esquema inicial en Prisma; políticas operativas, despliegue y límites de retención distintos de los eventos quedan pendientes. |
| Frontend | Permitir gestionar nodos y contactos, solicitar ubicación y consultar eventos y alertas autorizados. |

El backend es el consumidor de los mensajes y responsable de persistir datos; se decidió que Mosquitto no escribe directamente en PostgreSQL. Node-RED y los componentes de sensores del planteamiento original son alternativas por evaluar, no partes obligatorias de este diseño.

## Flujos principales

**Evento:** el nodo detecta movimiento no autorizado, impacto o caída → asigna un ID estable y guarda el evento en flash → lo publica mediante MQTT → el backend lo registra idempotentemente en PostgreSQL → tras confirmar commit, envía ACK de aplicación QoS 1 → el nodo libera el evento al validar ACK; PUBACK no equivale a commit y duplicados reciben re-ACK sin efectos repetidos. Según el evento y la configuración, el backend gestiona la notificación. Los contactos y el canal hacia ECU 911 son externos y su entrega no está garantizada.

**Ubicación solicitada:** REST persiste y responde `202` + `requestId` → backend publica MQTT con la misma correlación/deadline → nodo responde con `requestId`, coordenadas y `capturedAt` si conocido → backend persiste y notifica por WS. Respuestas tardías se conservan como historia, no ubicación actual; timeout/estados exactos pendientes.

## Interfaces y límites de responsabilidad

| Límite | Comunicación prevista | Responsabilidad y decisiones restantes |
|---|---|---|
| Nodo ↔ broker | MQTT a través de una red disponible | El nodo publica eventos y recibe solicitudes. Cada nodo usa `deviceId` inmutable, credenciales únicas/revocables y ACL de mínimo privilegio. Topic prefix aprobado: `ruedalerta/v1/nodes/{deviceId}/{direction}/{messageType}` sin slash inicial; split up/down. MQTT 5 aún requiere prueba de compatibilidad; 3.1.1 se usará si compatibilidad 5 no se confirma. |
| Broker ↔ backend | MQTT | Payload común UTF-8 JSON con `schemaVersion`, `messageId`, `correlationId` para request/response y timestamp solo si conocido. QoS 1 para evento/control/ACK crítico; ACK de aplicación tras commit y re-ACK idempotente. Backend usa client ID estable, sesión persistente y persistencia en disco del broker. Schemas por mensaje y límites pendientes. |
| Frontend ↔ backend | HTTP/REST para consultas, CRUD y comandos; WebSocket autenticado para avisos asíncronos del backend al frontend | Decisión de transporte para el MVP. HTTP/REST sigue siendo la vía de solicitud/respuesta y la fuente para recuperar el estado canónico. WebSocket comunica cambios útiles en vivo —eventos persistidos, conectividad del nodo, ubicación y resultados conocidos de avisos—, pero no garantiza entrega cuando el frontend está desconectado. Al reconectar, el frontend vuelve a consultar por HTTP/REST. El estado se persiste antes de emitir; WSS, cookie same-site preferida, allowlist Origin, sesión activa y filtrado por propietario desde identidad del servidor están aprobados. Nunca token en URL. Envelope común con `messageId/type/schemaVersion/occurredAt/resourceId/data`; schemas por evento, heartbeat y límites siguen pendientes. Fallback ticket WS requiere nueva operación REST aprobada. |
| Backend ↔ PostgreSQL | Prisma ORM para el acceso a datos; Prisma Migrate para cambios de esquema versionados | El esquema Prisma inicial y sus migraciones están implementados y aplicados localmente. PostgreSQL 17.0 es la instancia local usada; la versión objetivo de despliegue, los privilegios de producción, retención y recuperación siguen pendientes. |
| Backend ↔ canales externos | Correo y bucket privado | Email solo después de persistir evento; foto cargada por REST mediada backend, referencia en DB, lectura tras autorización owner y URL firmada corta; borrado promueve principal atómicamente y limpia objeto después. Outbox/retry/PII policy y proveedor concreto pendientes. |
| Nodo ↔ red móvil | SMS mediante módem y SIM por seleccionar | Intentará SMS a contactos locales para los tres eventos; cobertura y servicio necesarios, sin garantía de entrega. |

Estas interfaces describen el diseño previsto: no implican que existan contratos implementados ni garantías de entrega. WebSocket no sustituye HTTP/REST ni el almacenamiento persistente. MQTT se reserva para la comunicación nodo–broker–backend; el frontend no se conecta directamente a Mosquitto. Los requisitos relacionados se encuentran en la [ERS](docs/requisitos-ieee830.md).

## Datos y permisos previstos

Una instalación admitirá varios usuarios y varios nodos por usuario. Cada nodo físico tendrá un identificador único y un solo propietario a la vez. El vehículo es una entidad diferenciada: el nodo podrá reasignarse a otro vehículo. La primera versión no permitirá compartir nodos: el backend comprobará que el usuario sea propietario antes de consultar o actuar sobre uno. El registro y la transferencia de propiedad siguen pendientes.

Las personas se registrarán e iniciarán sesión con correo y contraseña; deberán verificar el correo antes de utilizar la cuenta y podrán recuperar la contraseña mediante un enlace enviado por correo. Las contraseñas no se almacenarán en texto plano. No habrá rol de administrador en la aplicación en la primera versión; la administración técnica de la instalación es una responsabilidad distinta y no implica privacidad frente a quien controle la infraestructura. Proveedor de correo, sesiones y mecanismos de verificación y recuperación siguen pendientes.

Cada usuario mantendrá su lista de contactos de emergencia y seleccionará qué contactos propios se asignan a cada nodo. La selección deseada persiste en backend y se reenvía explícitamente al reconectar; no se retienen mensajes de contactos/PII. El nodo mantiene la última revisión aplicada hasta recibir y confirmar la revisión vigente.

Se guardarán eventos, no lecturas continuas de sensores. Cada evento tendrá identidad de nodo e ID de evento estable, tipo, instante de ocurrencia cuando sea confiable, instante de recepción en el servidor y, cuando estén disponibles, ubicación e instante de obtención. Los reintentos usarán la misma identidad y el backend evitará duplicados por la combinación nodo + ID de evento. La confirmación MQTT del broker no demuestra que PostgreSQL haya guardado el evento. Cada evento conservará el vehículo asociado en el momento en que ocurrió, aunque el nodo se reasigne posteriormente.

Se mantendrán el estado actual conocido del nodo y la última comunicación observada, sin historial de conexiones en la etapa inicial. Solo se retiene estado de conectividad/LWT no sensible; no se retienen eventos, comandos, contactos o payloads PII. Las solicitudes de ubicación son independientes de los eventos y tendrán identidad, estado y respuesta registrados. Se almacenarán también usuarios, vehículos, asociaciones y contactos según el modelo que se diseñe. Los eventos no tendrán TTL y se conservarán hasta que el usuario los elimine; estructura de tablas, marcas mínimas de borrado, eliminación de cuenta y reglas para ubicación antigua o ausente requieren diseño detallado.

Cada nodo utilizará credenciales propias y revocables y acceso mínimo por tema; el backend tendrá permisos diferenciados. Cuando el broker se exponga a internet se utilizará TLS con validación del certificado del servidor. La gestión concreta de credenciales y su almacenamiento aún no están definidos; no se supone que las contraseñas deban guardarse en PostgreSQL.

## Decisiones recientes de datos y notificación

Las decisiones aprobadas sobre cuentas, unicidad de datos, vehículos, catálogo compartido, fotografías privadas, retención y eliminación se recogen en [decisiones para el diseño de datos](docs/decisiones-diseno-datos.md). Esta referencia no es un esquema implementado.

Ante cualquiera de los tres eventos, el nodo intentará SMS con la última revisión aplicada, independiente de MQTT, y reportará el resultado al reconectar. El backend persiste y reenvía explícitamente la revisión vigente; el broker no retiene contactos/PII. El backend intentará correos a los contactos vigentes al procesar el evento, incluso si llega tarde. Los destinatarios de ambos canales pueden diferir. Cada intento tendrá su resultado conocido, sin afirmar entrega no demostrada.

Eliminación de cuenta: la cuenta queda pendiente, se bloquean las acciones y el procesamiento asociados y se reintenta revocar las credenciales MQTT antes de completar el borrado y desvinculación. La política de respaldos y los fallos que no se resuelven con reintentos quedan pendientes o fuera del MVP.

## Reasignación de nodo a otro vehículo

La reasignación inicia por REST con `202` y `transitionId`; la asignación vieja sigue vigente hasta el ACK del nodo para la revisión exacta. Mensajes/eventos incluyen generación/época para proteger atribución histórica. Offline/fallo mantiene transición pendiente; timeout, cancelación y barrera/cola exacta pendientes.

El cambio físico no puede impedirse desde el software: el usuario deberá seguir el procedimiento acordado. El tratamiento de un nodo perdido, dañado o cambiado físicamente sin sincronizar sigue pendiente; no se presume una recuperación garantizada.

## Fallos y comportamiento por definir

| Situación | Impacto a considerar | Pendiente antes de implementación |
|---|---|---|
| Nodo o red sin conexión | El evento o la solicitud de ubicación puede no llegar a tiempo. | La cola persistente antes del envío está acordada; definir capacidad, caducidad de solicitudes, reintentos e información de estado. |
| Broker o backend no disponible | Se interrumpe el procesamiento del flujo correspondiente. | Definir recuperación, persistencia y observabilidad; una única instancia no aporta redundancia. |
| Ubicación no disponible o antigua | No se puede proporcionar una posición actual fiable. | Definir vigencia, espera y presentación; no mostrar una posición antigua como actual. |
| Mensaje duplicado o repetido | Podrían duplicarse registros o intentos de alerta. | Usar la combinación nodo + ID de evento para deduplicar; definir generación de IDs y evitar efectos secundarios duplicados. |
| Canal de notificación falla | El contacto puede no recibir el aviso. | Definir reintentos y estados verificables; no afirmar entrega sin evidencia. |

Los escenarios propuestos y sus limitaciones se mantienen en [escenarios de prueba](docs/escenarios-de-prueba.md). No hay resultados de ejecución ni objetivos numéricos de disponibilidad, capacidad o latencia acordados.

## Decisiones y compromisos iniciales

| Decisión | Beneficio buscado | Compromiso y revisión futura |
|---|---|---|
| Un backend monolítico | Empezar con un único servicio y límites internos claros. | Si la carga o la operación lo justifican, evaluar replicación o separación; no asumir que ya es necesaria. |
| Un broker Mosquitto | Mantener un único punto de comunicación MQTT para la primera versión. | Su indisponibilidad afecta el flujo; evaluar recuperación o clúster solo cuando se definan necesidades y capacidad. |
| PostgreSQL | Persistencia centralizada para el sistema inicial. | La operación, copias de seguridad, recuperación y cualquier replicación siguen por diseñar. |
| Despliegue propio como objetivo | Permitir que una persona o institución opere su instalación. | El mecanismo se decidirá después; revisar cómo encajan posibles servicios gestionados con ese objetivo. |

## Despliegue y límites

El proyecto no busca lucro y se concibe para que cada usuario o institución monte su propio prototipo y despliegue los servicios en infraestructura propia local o cloud. Esto no elimina posibles costos de hardware, conectividad o servicios externos; la licencia sigue pendiente. El broker debe ser accesible por los nodos cuando estén fuera de la red local, sin asumir cobertura permanente.

Un único broker, backend y base de datos simplifican el despliegue, pero cada uno puede interrumpir su función si falla. No se promete alta disponibilidad ni entrega infalible. La autenticación de personas, la implementación de credenciales individuales revocables, la autorización por nodo y la protección de coordenadas deben definirse y comprobarse; el transporte expuesto a internet utilizará TLS con validación del servidor. También se deben estudiar desconexiones, persistencia, mensajes duplicados, recuperación y notificaciones fallidas antes de considerar el sistema apto para emergencias.

## Pendiente de decisión

- Versiones, configuración del broker, bibliotecas de integración, conectividad del nodo y fuente de ubicación.
- Procedimientos de registro, verificación y recuperación de cuenta; vinculación y transferencia de propiedad; protocolo seguro de reasignación y tratamiento de excepciones. El uso compartido de nodos no está incluido inicialmente.
- Criterios de detección, armado/desarmado y tratamiento de falsas alarmas.
- Definir periodo de cancelación, proveedores, compatibilidad celular, reintentos, sincronización, resultado y política de avisos. SMS directo y correo del backend están previstos para los tres eventos.
- Factibilidad y procedimiento de integración con ECU 911; no simular una integración como operativa.
- Reglas de ubicación sin señal, tiempos de espera, historial y privacidad.
- Diseño detallado de los 10 escenarios de prueba y alcance de la simulación Wokwi.

## Organización del repositorio

| Ruta | Responsabilidad prevista |
|---|---|
| `apps/backend/` | Aplicación del servidor y lógica de negocio. |
| `apps/frontend/` | Interfaz de usuario. |
| `apps/broker/` | Configuración y recursos de despliegue del broker elegido; no implica desarrollar un broker propio. |
| `apps/node/` | Firmware, simulación y recursos del nodo físico según se definan. |
| `docs/` | Problemática, casos de uso y documentación de producto. |

El frontend tiene un proyecto inicial de Next.js. El backend tiene un scaffold NestJS, `GET /api/v1/health`, un esquema Prisma inicial y migraciones versionadas; las capacidades de negocio, autenticación, WebSocket y consumidor MQTT aún no están implementadas. La documentación registra aplicación local del esquema, pero su estado no se revalidó en el baseline del 3 de diciembre de 2026. Mosquitto aún no está configurado para el proyecto y el mecanismo de despliegue sigue pendiente; debe revisarse con los requisitos, incluidos posibles servicios cloud gestionados.
