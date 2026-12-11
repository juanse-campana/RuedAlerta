# Inventario de requisitos del backend de RuedAlerta

**Estado:** inventario de responsabilidades y requisitos derivados de la documentación del proyecto. Los identificadores `BE-F`, `BE-NF` y `BE-I` organizan este inventario y **no sustituyen** los IDs de la ERS. El estado de cada requisito distingue documentación, propuesta y evidencia de implementación; la presencia de una tabla o migración no demuestra que exista lógica de negocio.

## 1. Propósito y límites

Este inventario define responsabilidades del backend NestJS/TypeScript en la arquitectura inicial: aplicación monolítica, un broker Mosquitto, PostgreSQL y un frontend Next.js. Para el MVP, frontend y backend usarán HTTP/REST para solicitudes y WebSocket autenticado para avisos asíncronos del servidor al cliente. Las 49 operaciones REST y reglas comunes están aprobadas; los detalles por operación y el contrato WebSocket siguen pendientes. El nodo se comunica con el backend a través de MQTT y Mosquitto. El backend valida autorización y persiste datos de aplicación; no se plantea una conexión directa broker–PostgreSQL.

```mermaid
flowchart LR
  U[Usuario] --> F[Frontend]
  F -->|HTTP/REST: consultas, cambios y comandos| B[Backend NestJS]
  B -.->|WebSocket autenticado: avisos en vivo| F
  N[Nodo ESP32] <-->|MQTT| M[Mosquitto]
  M <-->|MQTT| B
  B -->|transacción| DB[(PostgreSQL)]
  B --> E[Correo externo]
  B --> S[Almacenamiento privado de fotos]
```

**Límites:** la detección física de eventos y el intento de SMS celular corresponden al nodo; el backend no ejecuta SMS celular. MQTT transporta mensajes, pero no prueba que PostgreSQL haya guardado un evento. Para la demo semestral se simula el comportamiento de SMS sobre Wi-Fi; esa simulación no equivale a SMS celular ni confirma entrega, y no elimina la capacidad de SMS celular prevista para el nodo en el sistema más amplio. No se contempla un rol de administrador de producto ni un panel administrativo. La integración operativa con ECU 911 queda fuera del MVP.

### Convención de estado

- **Implementado (parcial):** existe código o artefacto versionado para la parte indicada; no implica que la capacidad completa esté implementada, probada o aprobada.
- **Documentado/confirmado:** requisito o límite presente en documentación vigente; no significa implementado.
- **Propuesta técnica:** descomposición o verificación sugerida; requiere aceptación antes de convertirse en contrato.
- **Pendiente:** decisión o parámetro aún no cerrado.
- **Fuera de alcance:** excluido del MVP; solo puede incorporarse mediante una decisión de alcance explícita.

### Estado de implementación del baseline (3 de diciembre de 2026)

| Elemento | Estado | Evidencia y límite |
|---|---|---|
| `GET /api/v1/health` | Implementado (parcial) | El scaffold NestJS devuelve `{ "status": "ok" }`; hay pruebas unitarias y e2e definidas, pero no se ejecutaron en esta Fase 0. No es una API de negocio. |
| Prisma ORM 7, schema inicial y dos migraciones | Implementado como artefactos | Existen `apps/backend/prisma/schema.prisma` y dos migraciones versionadas. La documentación previa registra aplicación a la base local; el estado de esa instancia no se pudo revalidar en esta revisión porque PostgreSQL no respondió en `127.0.0.1:5432`. |
| APIs de negocio, autenticación, WebSocket, consumidor MQTT, envío de correo y worker de outbox | Pendiente / no implementado | El código del scaffold solo contiene health, bootstrap y acceso Prisma; no acredita estas capacidades. |
| `NotificationOutbox` | Modelo y tabla materializados; flujo propuesto y pendiente | Está en el schema y en la migración inicial, pero no hay worker ni políticas aprobadas de destinatarios, reintentos, idempotencia o borrado. Su presencia física no autoriza depender del outbox. |

## 2. Actores y autorización

| Actor | Interacción | Regla |
|---|---|---|
| Usuario autenticado | Gestiona sus vehículos, nodos, contactos y registros; solicita ubicación y eliminación. | El backend verifica propiedad y autorización para cada recurso/operación. No se comparten nodos inicialmente. |
| Usuario no autenticado | Registro, verificación, inicio de sesión y recuperación. | No obtiene acceso protegido hasta cumplir las condiciones de cuenta. |
| Nodo | Publica eventos/resultados y recibe solicitudes, confirmaciones y configuración mediante MQTT. | `deviceId` físico estable, credenciales únicas/revocables y ACL de mínimo privilegio por nodo/dirección; prefijo de temas aprobado. Aprovisionamiento/rotación y prueba efectiva de ACL pendientes. |
| Operador de instalación | Despliega y opera la instalación. | Actor operativo, no administrador funcional. CU-09 no justifica API para administrar usuarios. |
| Contacto / ECU 911 | Destinatarios de intentos de aviso. | No son usuarios de la aplicación; ECU 911 es condicional y no se asume integración real. |

El modelo lógico se detalla en [diseño PostgreSQL](../../../docs/diseno-base-datos.md) y [diagrama ER](../../../docs/diagrama-entidad-relacion.md); estos documentos no sustituyen el esquema físico ni sus restricciones. Prisma ORM 7 y Prisma Migrate están seleccionados. El schema inicial y dos migraciones sí existen en el repositorio; la aplicación local está registrada en documentación previa, pero no se revalidó en el baseline actual. El diseño de datos mantiene decisiones físicas y funcionales pendientes.

## 3. Requisitos funcionales

| ID inventario | Estado | Requisito/responsabilidad del backend | Trazabilidad | Comprobación propuesta |
|---|---|---|---|---|
| BE-F-01 | Base de sesión aprobada; parámetros pendientes | Gestionar registro, verificación por correo, inicio de sesión y recuperación; access JWT por `Authorization: Bearer`; refresh opaco de un solo uso/rotatorio en cookie `HttpOnly`/`Secure`, hash asociado a sesión y revocar la sesión ante reuso. No guardar contraseñas en texto plano. | CU-01, CU-12; RF-01, RF-23, RF-34; RNF-04 | Probar login, renovación, rotación y reuso que revoca la sesión. Proveedor, TTLs, claims/firma/keys, cookie (nombre/Path/SameSite), CSRF/Origin, efecto de logout en JWT emitido y mecanismo/retención de evidencia no reversible para reuso siguen pendientes. |
| BE-F-02 | Documentado/confirmado | Aislar datos por propietario: un usuario puede tener varios nodos, no compartirlos en el MVP y no hay rol admin funcional. | CU-02–CU-04, CU-08, CU-10–CU-12; RF-03, RF-16; RNF-04/05 | Con usuarios A/B, intentar leer, modificar, descargar foto, pedir ubicación y borrar recursos de B desde A; denegar sin filtrar datos. Revalidar en cada operación. |
| BE-F-03 | Función documentada; procedimiento pendiente | Gestionar identidades de nodos y periodos de asociación con usuario; impedir dos propietarios simultáneos. Distinguir nodo, credenciales y vehículo. | CU-02, CU-10, CU-12; RF-02, RF-16, RF-17 | Vincular dos nodos a un usuario; impedir doble propietario activo. Aprovisionamiento, prueba de posesión y transferencia están pendientes. |
| BE-F-04 | Flujo base aprobado; detalles pendientes | Gestionar vehículos, placas opcionales, catálogo compartido de marcas/modelos y asociaciones; reasignación REST asíncrona `202` + `transitionId`; conservar autoridad anterior hasta ACK de revisión exacta y usar generación/época para atribución histórica. | CU-10; RF-17, RF-24, RF-25 | Probar ACK/no ACK, evento tardío de época previa y autorización. Timeout, cancelación y barrera de cola detallada pendientes. |
| BE-F-05 | Política de acceso/carga aprobada; parámetros pendientes | Gestionar hasta diez fotos privadas por vehículo, máximo 10 MB cada una; carga REST mediada a bucket privado, DB conserva referencia; lectura requiere autorización del propietario y URL firmada corta. Al borrar principal promover atómicamente y limpiar objeto de bucket tras commit con reintento seguro. | CU-10; RF-26; RNF-05 | Probar acceso cruzado/URL caducada, límite 10, promoción atómica y limpieza recuperable. MIME exactos, MB decimal/binario y compensación detallada pendientes. |
| BE-F-06 | Documentado; protocolo pendiente | Gestionar contactos propios y selección por nodo. Un contacto puede asignarse a varios nodos; un nodo puede quedar sin contactos. Informar sincronización pendiente/aplicada; un nodo offline conserva su última lista. | CU-03; RF-04, RF-28, RF-29, RF-32; IE-02 | Probar propiedad, obligatorios, duplicados por usuario, lista vacía y asignación reutilizada. Desconectar nodo y comprobar que el estado solo cambia a aplicado tras confirmación. |
| BE-F-07 | Documentado | Recibir/registrar los tres tipos de evento (movimiento no autorizado, impacto, caída), sin ejecutar detección de sensores en el servidor. Registrar ID estable, tipo, nodo, hora de recepción y hora/ubicación de ocurrencia solo si se conocen con fiabilidad. | CU-05–CU-06; RF-07–RF-09, RF-15, RF-22, RF-35; IE-02 | Probar eventos con y sin hora/ubicación; no inventar valores. Con señales inocuas definidas no debe generarse alerta; la clasificación/umbral corresponde al nodo y sigue pendiente. |
| BE-F-08 | Documentado | Procesar eventos idempotentemente por identidad de registro/nodo + UUID estable. Publicar ACK de aplicación solo después del commit PostgreSQL; repetir ACK si se reenvía un evento ya persistido, sin duplicar registro ni efectos. | CU-05–CU-06; RF-18, RF-19, RF-35; RN-02–RN-06; RNF-06 | Perder ACK y reenviar el mismo ID: un evento lógico y ACK repetible. Con broker accesible y BD no disponible, no confirmar persistencia. PUBACK no equivale a commit. |
| BE-F-09 | Flujo base aprobado; estados restantes pendientes | Autorizar solicitud de ubicación; persistir solicitud y responder REST `202` + `requestId`; publicar solicitud MQTT con correlación/deadline; persistir respuesta del nodo antes de WS. Respuesta tardía es historial, no ubicación actual. | CU-04, CU-11; RF-05, RF-06, RF-21, RF-33; IE-01/02 | Probar autorización, correlación, offline y dato antiguo/ausente. Timeout y tabla de estados pendientes. |
| BE-F-10 | Responsabilidades y orden aprobados; ciclo de trabajo pendiente | Tras persistir evento, backend intenta email; nodo intenta SMS de forma independiente a MQTT y reporta resultado cuando reconecta. La demo Wi-Fi es simulación y no prueba SMS celular/entrega. No usar `delivered` sin evidencia. | CU-07; RF-10–RF-12, RF-31; IE-03/04 | Probar destinatarios vigentes para evento tardío y estados conocidos. Outbox, reintentos/idempotencia/cancelación/PII, proveedor y evidencia exacta de entrega pendientes. ECU 911 operativo excluido. |
| BE-F-11 | Documentado | Consultar historial/detalle solo para nodos propios, incluyendo asociación histórica al vehículo e intentos de notificación conocidos. Mantener estado actual conocido y última comunicación, sin exigir historial inicial de conexiones. | CU-02, CU-08; RF-13, RF-17, RF-20, RF-22 | Verificar autorización, consulta vacía y evento tardío; reasignar nodo y comprobar que el evento conserva el vehículo asociado al ocurrir. |
| BE-F-12 | Documentado | Permitir borrar evento o solicitud de ubicación propia. Al borrar evento, borrar intentos y conservar marcador mínimo anti-reenvío mientras el ID pueda aceptarse. Eventos/solicitudes no tienen TTL automático. | CU-11; RF-21, RF-27, RF-33 | Borrar evento y reenviarlo: no recrear ni duplicar efectos; denegar operación cruzada. Criterio de retiro seguro del marcador pendiente. |
| BE-F-13 | Documentado; recuperación avanzada fuera/pendiente | Tramitar eliminación de cuenta como trabajo persistente; al confirmarse, bloquear acciones/procesamiento, intentar revocación MQTT y completar desvinculación/borrado solo tras confirmación. | CU-12; RF-30, RF-34; RNF-04/05 | Con broker inaccesible, estado permanece pendiente y no afirma revocación; luego retomar y completar al confirmarse. Respaldos/fallos permanentes quedan fuera del MVP o pendientes. |
| BE-F-14 | Propuesta operativa | Apoyar la operación de instalación propia con guía y señales mínimas de salud, sin exponer datos sensibles. | CU-09; RF-14, RO-03, RF-20; SECURITY.md | Validar guía en el entorno seleccionado. Rutas/indicadores, dependencias y exposición exacta se deciden con el despliegue. |

## 4. Requisitos no funcionales

| ID inventario | Estado | Requisito | Trazabilidad | Verificación/límite |
|---|---|---|---|---|
| BE-NF-01 Seguridad | Decisiones aprobadas; controles no implementados ni validados | Personas y nodos autenticados; ACL por nodo con mínimo privilegio; TLS y validación de certificado si broker se expone a red pública; WS WSS con Origin allowlist, sesión activa y autorización owner-side; no secretos/PII en temas, URLs o logs. | RNF-04; IE-02; SECURITY.md | Probar ACL, identidad, Origin, sesión revocada, acceso cruzado y exposición; evidencia aún no ejecutada. |
| BE-NF-02 Privacidad | Objetivo documentado | Proteger coordenadas, contactos, historial y fotos; limitar exposición en logs/errores; cumplir borrados y retención acordada. | RNF-05; RF-26–RF-28, RF-33; SECURITY.md | Probar aislamiento, acceso privado a fotos y borrado de PII en intentos. Respaldos, auditoría y plazos pendientes. |
| BE-NF-03 Confiabilidad | Documentado | Eventos pendientes permanecen hasta ACK de aplicación posterior a persistencia; reintentos idempotentes; no se promete entrega inmediata o permanente. | RNF-06; RF-18/19; RN-02–RN-06 | Probar desconexión, reinicio, ACK perdido y caída de broker/BD. Capacidad, límites y tiempos de retry pendientes. |
| BE-NF-04 Rendimiento/capacidad | Pendiente de parámetros | Medir latencia de detección/aviso y capacidad/concurrencia según el rol de cada componente. | RNF-01–RNF-03 | No hay cifras acordadas para latencia, throughput, usuarios ni nodos; no inventar umbrales. |
| BE-NF-05 Estado veraz | Documentado | Distinguir conectividad, sincronización aplicada, persistencia, respuesta de ubicación e intento de notificación. No presentar posición antigua como actual ni “entregado” sin evidencia. | RF-06, RF-12, RF-20, RF-29; RNF-06; UI UX | Probar estados tardíos, ausentes y fallidos; estados y timestamps detallados pendientes. |
| BE-NF-06 Operabilidad | Propuesta | Facilitar diagnóstico y observabilidad de una instalación propia sin revelar secretos ni PII. | CU-09; RF-14; RO-03; SECURITY.md | Métricas, logs, retención, health checks y criterios dependen del despliegue. |

## 5. Integraciones

| ID | Estado | Frontera/responsabilidad | Trazabilidad | Pendientes |
|---|---|---|---|---|
| BE-I-01 Frontend–backend | Operaciones y reglas comunes REST aprobadas; contrato completo pendiente | Exponer HTTP/REST para consultas, CRUD y comandos; emitir por WebSocket autenticado cambios asíncronos visibles al propietario. Persistir el estado antes del push y recuperar por REST el estado canónico. | IE-01; CU-01–04, CU-08, CU-10–12 | DTOs/respuestas y restricciones por operación, mapeo de estados/errores y filtros/orden específicos; schemas WS por evento, heartbeat, límites, CSRF/session revalidation. WSS, Origin allowlist, active-session/owner server-side, no token URL y same-site preference están aprobados. `/api/v1` y reglas comunes REST también.  Ver [inventario de endpoints](inventario-endpoints-backend.md). |
| BE-I-02 Backend–Mosquitto–nodo | Flujos y controles base aprobados; schemas pendientes | Backend procesa mensajes MQTT de nodos; broker transporta, no escribe directamente en DB; topic namespace por `deviceId`, credencial/ACL mínima por nodo, QoS 1 en evento/comando/ACK crítico, ACK app después de commit, re-ACK idempotente; sesiones/reconexión diferenciadas backend/nodo. | IE-02; RD-01/02; RF-18–RF-21, RF-29–RF-31 | Campos exactos por mensaje, límites/expiración/reintentos y prueba de compatibilidad MQTT. |
| BE-I-03 Backend–PostgreSQL | Artefactos del esquema inicial implementados; aplicación local registrada pero no revalidada; lógica de negocio pendiente | El backend accede a PostgreSQL mediante Prisma ORM 7 y gestionará cambios de esquema con Prisma Migrate. El baseline físico incluye usuarios/sesiones, vehículos, nodos/asignaciones, contactos, eventos, solicitudes, intentos y una tabla `notification_outbox` provisional. | RD-02; RF-01–RF-35 | Hay dos migraciones versionadas. La aplicación a la base local consta en documentación previa; no se pudo comprobar su estado actual en esta revisión. Faltan validación de negocio, privilegios de producción y procedimiento de despliegue. La inclusión/uso funcional del outbox sigue pendiente. |
| BE-I-04 Correo/objetos | Flujos base aprobados; proveedores/políticas pendientes | Intentar email solo tras persistir evento; fotos cargadas por REST mediado al bucket privado, DB conserva referencia, lectura owner-authorized con URL firmada corta; sin URL pública. | IE-03; RF-10–RF-12, RF-26, RF-31; SECURITY.md | Proveedor de email/bucket, MIME/unidad de foto, retry/PII/outbox y compensación exacta de fallos pendientes. |
| BE-I-05 SMS/ECU 911 | SMS celular: responsabilidad del nodo; simulación Wi-Fi para la demo; ECU 911 operativo excluido | El backend no ejecuta SMS celular. La capacidad de SMS celular sigue perteneciendo al nodo en el sistema más amplio y depende de módem, SIM, servicio y cobertura. La demo simula el comportamiento de SMS sobre Wi-Fi; no equivale a SMS celular ni demuestra entrega. | IE-03/04; CU-07; RF-10 | No abrir integración real con ECU 911 sin decisión de alcance, canal e infraestructura. |

## 6. Fuera de alcance y decisiones pendientes

Fuera del backend funcional del MVP: administración de usuarios ajenos, compartir nodos, lecturas continuas de sensores, detección de umbrales en servidor, ejecución de SMS celular desde el backend, integración operativa con ECU 911, escritura directa broker→DB, TTL de eventos/solicitudes y garantía de entrega de notificaciones. El intento SMS celular sigue siendo responsabilidad del nodo en el sistema más amplio; para la demo semestral se simula el comportamiento de SMS sobre Wi-Fi, sin sustituir esa capacidad ni implicar entrega celular. La arquitectura mantiene el backend monolítico NestJS, PostgreSQL/Prisma, Mosquitto, HTTP/REST más WebSocket autenticado para avisos y MQTT entre nodo, broker y backend.

Antes de congelar los contratos de Fase 1, cerrar los DTOs/mapeos REST por operación, schemas realtime por mensaje/evento, parámetros restantes de sesión WS, procedimientos de aprovisionamiento, límites/expiración/reintentos, prueba de versión MQTT, timeout/estados de ubicación, cancelación/timeout/barrera de reasignación, y detalles MIME/unidad/fallo de fotos. La decisión del proveedor de correo puede abstraerse, pero expiración, anti-enumeración, retry/idempotencia/PII/outbox y semántica de resultados deben definirse para congelar esos flujos. Las fotos privadas ya tienen política de acceso y carga decidida; permanecen MIME/unidad/compensación. Ver pendientes en el [plan de desarrollo](plan-desarrollo-backend.md#decisiones-de-entrada-que-deben-cerrarse). El outbox bloquea su propio diseño de notificaciones, no los contratos generales; los umbrales RNF bloquean criterios de aceptación cuantitativos, no el formato de los mensajes. No se promete replay durable ni recepción del push cuando el cliente esté desconectado.

## 7. Matriz de trazabilidad CU/ERS → backend → interfaz → prueba

Las combinaciones REST método/path del [inventario de endpoints](inventario-endpoints-backend.md) están aprobadas, pero no por ello implementadas; DTOs/respuestas por operación siguen candidatos. Los criterios de verificación describen lo que se debe probar; ninguno se declara ejecutado por esta Fase 0.

| CU / ERS | Requisitos backend | Interfaz candidata (propuesta) | Prueba / estado de evidencia |
|---|---|---|---|
| CU-01 Acceso; RF-01, RF-23, RF-34 | BE-F-01; BE-NF-01; BE-I-01 | REST de registro, verificación, sesión, recuperación y `/me`; WebSocket requiere sesión válida. | Probar cuenta verificada/no verificada, login, renovación, recuperación, logout y anti-enumeración. Pendiente; sin ejecución. |
| CU-02 Nodos; RF-02, RF-03, RF-16, RF-20; RN-07 | BE-F-02/03/11; BE-NF-01/05; BE-I-01/02 | REST `GET /nodes`, `GET /nodes/{nodeId}` y registro propuesto; MQTT para identidad/estado; WS `node.connectivity.changed`. | Probar aislamiento A/B, prueba de posesión y estado conocido sin inferir persistencia. Pendiente; vinculación y contrato MQTT no definidos. |
| CU-03 Contactos; RF-04, RF-28, RF-29, RF-32 | BE-F-06; BE-NF-01/02/05; BE-I-01/02 | REST CRUD y selección de contactos; MQTT sync/confirmación; WS `contacts.synchronization.changed`. | Probar propiedad, duplicados, selección vacía y nodo offline; solo “aplicado” tras confirmación. Pendiente; sin ejecución. |
| CU-04 Ubicación; RF-05, RF-06, RF-21, RF-33 | BE-F-09/12; BE-NF-05; BE-I-01/02 | REST `POST/GET /location-requests`; MQTT solicitud/respuesta; WS `location.request.updated`. | Probar solicitud autorizada, offline, timeout y respuesta tardía; no presentar ubicación antigua como actual. Pendiente; tiempos/estados por decidir. |
| CU-05/06 Eventos; RF-07–09, RF-15, RF-18/19, RF-22, RF-35; RN-02–RN-06 | BE-F-07/08; BE-NF-03/05; BE-I-02 | MQTT evento y ACK de aplicación; REST historial/detalle; WS `event.registered` tras commit. | Probar ID repetido, ACK perdido y DB caída; el ACK de aplicación solo sigue al commit. Pendiente; sin ejecución. |
| CU-07 Avisos; RF-10–12, RF-31; IE-03/04 | BE-F-10; BE-NF-02/03/05; BE-I-02/04/05 | Backend: correo. Nodo: intento SMS celular en el sistema más amplio; la demo simula comportamiento SMS sobre Wi-Fi. REST de intentos; MQTT para resultados del nodo; WS `notification.attempt.updated`. | Probar resultados conocidos, fallos y reintentos sin declarar entrega; la simulación no equivale a SMS celular. ECU 911 operativo excluido. Pendiente; sin ejecución. |
| CU-08 Historial; RF-13, RF-22 | BE-F-11; BE-NF-01/05; BE-I-01/02 | REST historial/detalle e intentos; WS `event.registered` como aviso. | Probar autorización del propietario, historial vacío y asociación histórica. Pendiente; sin ejecución. |
| CU-09 Operación; RF-14, RO-03 | BE-F-14; BE-NF-06 | `GET /api/v1/health` está implementado como health del scaffold; health/readiness adicionales y guía de instalación/operación son propuestas. | Existe prueba de health en el repositorio, no ejecutada en esta Fase 0; despliegue/readiness quedan pendientes. |
| CU-10 Vehículos y reasignación; RF-17, RF-24–26 | BE-F-03/04/05; BE-NF-01/02; BE-I-01/04 | REST de vehículos/catálogo/fotos/asignaciones; transición `202`/`transitionId` y ACK exacto por MQTT; fotos privadas en bucket. | Probar propiedad, historial, ACK/época, acceso owner, promoción y cleanup. Pendiente; timeout/cancelación/barrera exacta, proveedor/MIME/unidad/compensación y sin ejecución. |
| CU-11 Borrados; RF-21, RF-27, RF-33 | BE-F-12; BE-NF-02/03/05; BE-I-01/02 | REST para eliminar evento/solicitud; marcador y control de reenvío en persistencia/MQTT. | Probar no recreación del evento y resultado de respuesta tardía; pendiente el ámbito y la prueba de retiro del marcador. |
| CU-12 Cuenta; RF-30, RF-34 | BE-F-01/13; BE-NF-01/02; BE-I-01/02 | REST para iniciar/consultar eliminación; MQTT para revocación; WS `account.deletion.updated`. | Probar bloqueo, broker inaccesible, reintento y confirmación antes de completar; pendiente; sin ejecución. |
| RNF-01–03 Rendimiento/capacidad | BE-NF-04 (solo la parte correspondiente al backend) | Medición de latencia/capacidad por componente; la arquitectura completa incluye nodo, broker, backend y servicios externos. | Umbrales, carga y método de medición pendientes; no se declara cumplimiento. |
| RNF-04 Seguridad | BE-NF-01 | Autenticación/autorización de backend y credenciales/ACL MQTT según la frontera aplicable. | Mecanismos y pruebas concretas pendientes; no validado. |
| RNF-05 Privacidad | BE-NF-02 | Datos personales, coordenadas, fotos y registros que el backend almacena o sirve. | Acceso, retención y borrado verificables pendientes. |
| RNF-06 Confiabilidad | BE-NF-03/05 (aspectos de persistencia, duplicados y estados veraces) | MQTT ACK de aplicación, persistencia backend, reintentos y estado observado. | Criterios de fallo y pruebas de confiabilidad pendientes; no ejecutados. |
| RNF-07 Usabilidad | **Responsable principal: frontend.** El backend solo aporta estados/datos veraces vía BE-NF-05 cuando un flujo concreto los expone; RNF-07 no se asigna en bloque a BE-NF-01–06. | Accesibilidad y facilidad de uso de la interfaz pertenecen al frontend; el contrato backend solo debe evitar respuestas/estados que induzcan a error. | Perfiles y criterios observables de usabilidad/accesibilidad siguen pendientes en la ERS; no se declara resultado backend. |

**Otros vínculos transversales:** IE-01 → BE-I-01; IE-02/RD-01 → BE-I-02; IE-03 → BE-F-10 y BE-I-04/05; IE-04 es condicional y no autoriza integración operativa con ECU 911. RD-02 describe el stack del sistema y se refleja en las integraciones; RD-03 es una restricción de proyecto, no una capacidad backend. RO-01/02 son objetivos de validación y seguridad de pruebas. **CU-09/RF-14/RO-03 se mapean a BE-F-14 y BE-NF-06** (guía, instalación, operación y señales de salud). No se asigna BE-I-03 a ese flujo salvo que una operación concreta de readiness o migración forme parte de la aceptación.

## 8. Fuentes

- [Casos de uso](../../../docs/casos-de-uso.md) — CU-01–CU-12.
- [ERS](../../../docs/requisitos-ieee830.md) — IE-01–IE-04, RF-01–RF-35, RNF-01–RNF-07, RD-01–RD-03, RO-01–RO-03.
- [Decisiones de datos](../../../docs/decisiones-diseno-datos.md), [diseño lógico](../../../docs/diseno-base-datos.md), [diagrama ER](../../../docs/diagrama-entidad-relacion.md).
- [Arquitectura](../../../ARCHITECTURE.md), [seguridad](../../../SECURITY.md), [UI/UX](../../frontend/docs/ui-ux.md), [requisitos del nodo](../../node/docs/requisitos-nodo.md).

Este documento queda sujeto a revisión; no describe software implementado ni evidencia de pruebas.

