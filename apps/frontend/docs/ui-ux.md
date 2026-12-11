# Especificación funcional de UI/UX del frontend de RuedAlerta

**Estado:** propuesta de experiencia para revisión; no describe una interfaz ya implementada ni reemplaza los casos de uso o requisitos del producto. El frontend actual es una plantilla inicial. La aplicación prevista usa Next.js, TypeScript y App Router. Para el MVP se decidió HTTP/REST para solicitudes y WebSocket para avisos asíncronos en vivo. Las 49 operaciones REST por método/path y sus reglas comunes están aprobadas; DTOs/respuestas y semánticas por operación siguen pendientes. El transporte base WebSocket está aprobado (WSS, cookie same-site preferida, Origin allowlist, owner filtering server-side, no token URL, REST resync); schemas por evento, límites y heartbeat siguen pendientes. MQTT es el canal nodo–Mosquitto–backend. `deviceId`, topic prefix, ACL/TLS base, UTF-8 JSON y campos comunes, QoS/ACK/retención/sesiones/reconexión están aprobados; campos por mensaje, límites y compatibilidad de versión siguen pendientes.
**Propósito:** dar a diseño y desarrollo un mapa verificable de actores, flujos, secciones y pantallas para una primera interfaz de usuario, manteniendo explícitas las decisiones abiertas.

## Cómo leer esta especificación

- **Documentado/confirmado:** aparece en los documentos vigentes del proyecto o fue confirmado expresamente en el contexto de esta solicitud.
- **Propuesta UX:** organización, estados visuales, etiquetas o comportamiento de interfaz sugeridos para hacer verificables los requisitos; requiere revisión de producto.
- **Pendiente:** no debe convertirse en una decisión implícita de diseño o implementación.
- Los estados UX (por ejemplo, `pendiente`, `sin conexión`, `sin resultados`) son presentación de información que el backend/nodo tendrá que exponer; el frontend no los determina ni los inventa.

## 1. Decisiones y límites

| Estado | Decisión |
|---|---|
| Confirmado | MVP monolítico inicial con un frontend Next.js + TypeScript + App Router, backend NestJS/TypeScript, Mosquitto y PostgreSQL; varios usuarios y varios nodos por usuario. |
| Confirmado | Bicicletas y motocicletas son tipos principales de vehículo. Los eventos considerados son movimiento no autorizado, impacto y caída. |
| Confirmado | No existe un rol funcional de administrador del producto. El operador de despliegue es un actor de infraestructura independiente, no un usuario funcional ni una sección del frontend de usuarios. |
| Documentado | El usuario administra recursos propios; el backend decide autorización. No hay nodos compartidos inicialmente. Contactos de emergencia son destinatarios, no cuentas autenticadas. |
| Documentado | Perfil y contacto requieren nombres, apellidos, correo y teléfono; cédula es opcional. La ERS distingue unicidad de campos del perfil por instalación y duplicados dentro de la lista de contactos del mismo usuario. |
| Documentado | Vehículo: alias y tipo; placa, marca y modelo opcionales. Se pueden crear marcas/modelos faltantes. Hasta 10 fotos privadas JPEG/PNG de hasta 10 MB por vehículo; si se borra la principal, la más antigua restante pasa a principal. |
| Documentado | La lista de contactos se sincroniza por nodo. Sin conexión, el nodo conserva la última lista recibida; un contacto eliminado puede recibir SMS hasta aplicar el cambio. La interfaz debe distinguir sincronización pendiente/completa. |
| Confirmado para el alcance semestral | Se simula el comportamiento de SMS mediante Wi-Fi. No hay SMS celular real, llamadas ni notificaciones reales al ECU 911. Toda simulación debe identificarse de forma visible y no afirmar entrega real. |
| Documentado | Eventos y solicitudes/respuestas de ubicación se conservan hasta eliminación por el usuario; no se introduce TTL automático. El usuario puede eliminar esos registros. |
| Pendiente | Las rutas/DTOs HTTP, los mensajes y el handshake WebSocket, el contrato de estados, la autenticación de sesión, vinculación/aprovisionamiento de nodos, plazos de espera, caducidad de solicitudes en curso, filtros, proveedor de avisos, ubicación en mapa/coordenadas y políticas de notificación no están cerrados. HTTP/REST + WebSocket es la decisión de transporte para el MVP; el frontend no se conecta directamente a MQTT. |
| Pendiente | Diseño visual, accesibilidad verificable, criterios de responsive y navegación final. No se seleccionan librerías, tokens, mapas ni estrategia de estado. |

### Regla de transporte frontend–backend

| Necesidad de interfaz | Canal previsto |
|---|---|
| Iniciar sesión, consultar/cargar datos, crear/editar/eliminar recursos, subir fotos o iniciar una acción del usuario | HTTP/REST. Incluye iniciar una solicitud de ubicación o eliminación de cuenta. |
| Recibir cambios asíncronos visibles mientras el usuario está conectado | WebSocket autenticado: evento persistido, conectividad del nodo, resultado de ubicación, estado de sincronización de contactos y resultado conocido de un intento de notificación. El progreso de eliminación de cuenta solo se envía si la sesión/canal aún está autorizado. |
| Cargar el estado inicial, abrir un detalle/historial o recuperar cambios después de una desconexión | HTTP/REST, que entrega el estado canónico persistido. WebSocket puede sustituir el polling periódico para avisos en vivo, no las operaciones REST. |
| Comunicación del nodo con el sistema | MQTT a través de Mosquitto hacia el backend. El navegador no se conecta directamente al broker. |

El backend persiste el cambio antes de publicar el aviso WebSocket. Los avisos son transitorios: no se garantiza su recepción cuando la interfaz está desconectada ni se promete replay durable. Al recuperar la conexión, la interfaz vuelve a cargar por HTTP/REST el estado e historial; los mensajes WS no se consideran fuente de verdad ni evidencia de entrega de SMS/correo.

## 2. Actores de interfaz y límites

| Actor | Participación | Límite |
|---|---|---|
| Usuario autenticado | Registra/gestiona sus vehículos, vincula y consulta nodos, configura contactos, solicita ubicación, consulta y elimina registros, gestiona la cuenta. | Solo accede a sus datos; la autorización se verifica en backend para cada operación. No puede compartir nodos en el alcance inicial. |
| Visitante/no autenticado | Registra cuenta, inicia sesión o solicita recuperación de contraseña/verificación de correo. | No ve recursos protegidos. El correo debe verificarse antes de entrar a la cuenta. |
| Contacto de emergencia | Recibe intentos de aviso por los canales configurados. | No inicia sesión ni gestiona RuedAlerta; no es un rol de aplicación. El envío/recepción real depende del canal y no se garantiza. |
| Nodo | Actor externo conectado a un vehículo; detecta eventos, guarda eventos pendientes, devuelve ubicación e informa estado/sincronización cuando el protocolo lo permita. | No es una pantalla ni se controla directamente desde el navegador. Wi-Fi/MQTT disponibles no prueban que el evento esté persistido o el aviso entregado. |
| Operador de instalación | Despliega y opera infraestructura propia. | CU-09 no implica administrador de producto ni panel administrativo. Procedimiento de despliegue pendiente y fuera del mapa de screens de usuario. |
| Backend / canales externos | Backend valida autorización, registra datos, comunica con broker y coordina correos; nodo intenta SMS según su lista local. | El frontend muestra únicamente datos/estados permitidos por contrato. ECU 911 y canales externos no se presentan como operativos en la simulación. |

## 3. Flujos principales de extremo a extremo

Los diagramas separan acciones del usuario/interfaz de las responsabilidades de backend o nodo. Los estados son propuestos salvo cuando el requisito ya exige comunicar una condición.

### 3.1 Registro, inicio de sesión y recuperación

```mermaid
sequenceDiagram
  actor U as Usuario
  participant F as Frontend
  participant B as Backend/correo
  U->>F: Completa registro (datos requeridos y contraseña)
  F->>B: HTTP/REST: solicita crear cuenta
  B-->>U: Envía verificación por correo
  U->>B: Abre enlace de verificación
  U->>F: Inicia sesión con correo y contraseña
  F->>B: HTTP/REST: solicita autenticación
  B-->>F: Autoriza sesión o deniega acceso
  F-->>U: Muestra inicio autenticado o error recuperable
  opt Contraseña olvidada
    U->>F: Solicita recuperación
    F->>B: HTTP/REST: solicita enlace de recuperación
    B-->>U: Envía correo
  end
```

**Límite:** formulario y feedback son propuesta UX; envío de correo/proveedor, plazos y detalles de sesión siguen pendientes.

### 3.2 Crear vehículo y vincular/consultar un nodo

```mermaid
flowchart LR
  U[Usuario autenticado] --> V[HTTP/REST: crear vehículo con alias, tipo y datos opcionales]
  V --> P[HTTP/REST: agregar hasta 10 fotos privadas, si desea]
  P --> N[HTTP/REST: iniciar vinculación de nodo]
  N --> B[Backend comprueba identidad, propiedad y vinculación]
  B -->|aceptada| D[Detalle del vehículo/nodo y estado conocido]
  B -->|rechazada| E[Mostrar error sin crear vínculo]
```

**Documentado:** varios nodos por usuario, nodo identificable, no compartir inicialmente; aprovisionamiento/procedimiento de vinculación pendiente. Por tanto, el control de vinculación solo se presenta cuando exista un mecanismo backend acordado.

### 3.3 Configurar contactos y sincronizar

```mermaid
sequenceDiagram
  actor U as Usuario
  participant F as Frontend
  participant B as Backend
  participant M as Mosquitto
  participant N as Nodo
  U->>F: Crea/edita contacto y lo asigna a nodo(s)
  F->>B: HTTP/REST: guarda cambios validados
  B->>B: Persiste la selección de contactos
  B-->>F: HTTP/REST: cambio guardado; sincronización pendiente
  B->>M: MQTT: solicita aplicar lista actualizada
  M->>N: MQTT: entrega la actualización
  alt Nodo conectado y confirma aplicación
    N-->>M: MQTT: confirma lista aplicada
    M-->>B: MQTT: entrega confirmación
    B-->>F: WebSocket contacts.synchronization.changed
  else Nodo desconectado o sin confirmación posterior
    Note over N: Sigue usando última lista recibida
  end
  F-->>U: Muestra estado y advertencia acorde
```

Al eliminar contacto, la advertencia debe indicar que el nodo desconectado puede seguir usando la lista anterior y que el contacto podría recibir un SMS simulado/real conforme al entorno hasta sincronizarse. En el alcance semestral rotular el canal como **simulación**.

### 3.4 Recibir y revisar un evento

```mermaid
sequenceDiagram
  participant N as Nodo
  participant M as Mosquitto
  participant B as Backend
  participant F as Frontend
  actor U as Usuario
  N->>N: Detecta evento y lo conserva localmente
  N->>M: MQTT: publica evento cuando hay conectividad
  M->>B: MQTT: entrega evento
  B->>B: Autoriza origen, registra idempotentemente y conserva datos disponibles
  B->>M: MQTT: confirma persistencia tras guardar
  M-->>N: MQTT: entrega confirmación
  B-->>F: WebSocket event.registered / notification.attempt.updated (si está conectada)
  F->>B: HTTP/REST: consulta historial o detalle canónico
  F-->>U: Actualiza historial/indicador del evento
  U->>F: Abre detalle
  F-->>U: Muestra tipo, nodo/vehículo, tiempos y ubicación conocidos
```

La UI no presenta hora/ubicación desconocida como dato confirmado, ni afirma entrega de aviso sin evidencia. Si el canal es demo, su estado se etiqueta como simulado.
Los avisos WebSocket son transitorios: si el frontend no está conectado, no se asume su recepción ni se promete replay. Al conectarse o reconectarse, la interfaz carga por HTTP/REST el estado e historial canónicos antes de mostrar los datos como actuales.

### 3.5 Solicitar ubicación

```mermaid
sequenceDiagram
  actor U as Usuario
  participant F as Frontend
  participant B as Backend
  participant M as Mosquitto
  participant N as Nodo
  U->>F: Solicita ubicación del nodo propio
  F->>B: HTTP/REST: inicia solicitud
  B->>B: Autoriza y registra solicitud independiente
  B-->>F: HTTP/REST: confirma recepción y estado inicial
  B->>M: MQTT: remite solicitud cuando el protocolo lo permita
  M->>N: MQTT: entrega solicitud
  alt Nodo responde con ubicación
    N-->>M: MQTT: coordenadas y momento de obtención disponibles
    M-->>B: MQTT: entrega respuesta
    B->>B: Persiste respuesta
    B-->>F: WebSocket location.request.updated (si está conectada)
    F->>B: HTTP/REST: consulta respuesta persistida
    F-->>U: Muestra coordenadas y hora de obtención
  else Sin respuesta actual / nodo offline / ubicación indisponible
    B->>B: Persiste estado de indisponibilidad conocido
    B-->>F: WebSocket location.request.updated (si está conectada)
    F->>B: HTTP/REST: consulta estado actual
    F-->>U: Indica que no hay ubicación actual; no muestra una antigua como actual
  end
```

Mapa, tiempo de espera y uso/visualización de última ubicación están pendientes; no se supone proveedor cartográfico.

### 3.6 Desconexión y reconexión

```mermaid
sequenceDiagram
  participant N as Nodo
  participant M as Mosquitto
  participant B as Backend
  participant F as Frontend
  actor U as Usuario
  N--xB: Se pierde comunicación
  Note over N: Conserva eventos y última lista local de contactos
  F-->>U: Indica estado conocido desconectado y última comunicación, si se conoce
  N->>M: MQTT: al reconectar, reintenta eventos con ID estable
  M->>B: MQTT: entrega/reintenta el evento
  B->>B: Evita duplicados y confirma eventos ya persistidos
  B->>M: MQTT: confirmación de aplicación
  M-->>N: MQTT: entrega confirmación
  N->>M: MQTT: sincroniza resultados/actualización de contactos según contrato
  M->>B: MQTT: entrega estado de sincronización
  B-->>F: WebSocket node.connectivity.changed / contacts.synchronization.changed (si está conectada)
  F-->>U: Diferencia conectado de persistencia y de entrega de aviso
  opt El frontend también se reconecta o reanuda la sesión
    F->>B: Reabre canal WebSocket autenticado
    F->>B: HTTP/REST: resincroniza estado e historial canónicos
  end
```

`Conectado` es estado de conectividad observado, no prueba de persistencia de eventos ni de entrega SMS/correo. Tiempos y granularidad de health check están pendientes.

### 3.7 Eliminar cuenta

```mermaid
sequenceDiagram
  actor U as Usuario
  participant F as Frontend
  participant B as Backend
  participant M as Broker
  U->>F: Solicita eliminación y confirma explícitamente
  F->>B: HTTP/REST: inicia proceso autorizado
  B->>B: Marca pendiente y bloquea acciones/procesamiento asociados
  B->>M: Solicita revocación de nodos
  alt Revocación confirmada
    M-->>B: Confirmación
    B->>B: Completa eliminación y desvincula nodos
    B-->>F: WebSocket account.deletion.updated si la conexión sigue autorizada
  else Broker no confirma
    B-->>F: WebSocket account.deletion.updated si la conexión sigue autorizada
  end
  F-->>U: Muestra estado sin afirmar revocación no confirmada
```

No se propone ruta de recuperación de fallos permanentes hasta definición del producto; el frontend no debe afirmar finalización mientras la revocación no esté confirmada. Como el proceso puede revocar la sesión y cerrar el canal, el estado también debe poder consultarse por una operación HTTP/REST segura cuando el producto lo permita.

## 4. Mapa de navegación propuesto

```text
Área pública
└── Acceso
    ├── Iniciar sesión
    ├── Crear cuenta
    └── Recuperar contraseña / verificar correo

Área autenticada
├── Inicio (resumen y alertas de estado)
├── Vehículos y nodos
│   ├── Lista
│   ├── Detalle (estado, ubicación/solicitudes, contactos asignados, eventos del recurso)
│   ├── Crear/editar vehículo y fotos
│   └── Vincular nodo / reasignar (solo al existir flujo de backend aprobado)
├── Contactos de emergencia
│   ├── Lista y formulario crear/editar
│   └── Asignación por nodo (panel dentro de detalle/configuración)
├── Historial de eventos
│   └── Detalle de evento (panel/drawer o página, decisión visual pendiente)
└── Cuenta y privacidad
    ├── Datos de perfil
    ├── Sesión / cierre de sesión
    └── Eliminación de cuenta

Fuera de la UI funcional de usuario: operador de instalación, broker, API/MQTT, panel de administración.
```

Las rutas URL de interfaz y ubicación exacta de menús son **propuestas**, no decisiones. Los method/path REST están aprobados; los mensajes/realtime mantienen schemas candidatos. No se requiere duplicar una pantalla para un modal, panel o confirmación.

## 5. Inventario de pantallas

En esta tabla, las validaciones de seguridad deben ocurrir en backend aunque la interfaz las anticipe. `No implementado` es el estado actual del producto, no un estado que se deba mostrar al usuario final.

| ID propuesta | Screen y propósito | Actor; información y acciones | Estados UX, validación y feedback propuestos | Seguridad y trazabilidad |
|---|---|---|---|---|
| S-01 | **Acceso** (registro, inicio de sesión, recuperación y verificación) | Visitante; registro con nombres, apellidos, correo, teléfono, cédula opcional y contraseña; login; solicitar recuperación; instrucciones/resultado de verificación. | Cargando, validación de campos, credenciales incorrectas, cuenta sin verificar, solicitud aceptada/error de correo. Errores no deben revelar si una cuenta ajena existe salvo decisión de seguridad aprobada. | Solo acciones públicas previstas; no mostrar datos protegidos hasta autenticación. CU-01; RF-01, RF-23, RF-34; IE-01; RNF-04. |
| S-02 | **Inicio / resumen** | Usuario autenticado; resumen de vehículos/nodos, eventos recientes y estados conocidos; accesos a ubicación, historial y configuración de contactos. | Loading, primera cuenta sin recursos, sin eventos, consulta fallida, estado de nodo sin dato. Distinguir desconexión de error de API. No inventar contadores ni resumen de entrega. | Datos limitados al propietario; cifras derivadas de datos autorizados. Propuesta sin screen/función dedicada en CU; IE-01, RF-02, RF-13, RF-20. Brecha: alcance del resumen por confirmar. |
| S-03 | **Vehículos y nodos (lista)** | Usuario; lista propia con tipo/alias, nodo asociado y estado conocido; crear vehículo; iniciar vinculación cuando esté disponible; abrir detalle. | Empty con siguiente acción; loading/error; desconectado/no disponible/estado desconocido claramente diferenciados. | El backend comprueba propiedad y asociación; no inferir que ausencia en pantalla equivale a nodo no registrado. CU-02, CU-10; RF-02, RF-03, RF-16, RF-20, RF-24; IE-01. |
| S-04 | **Detalle de vehículo/nodo** | Usuario; datos del vehículo, nodo vinculado, última comunicación disponible, ubicación actual disponible o estado de indisponibilidad, contactos asignados y registros relacionados; acciones de editar, solicitar ubicación, ver historial, retirar o reasignar cuando permitido. | Offline/stale/pending/loading/error; ante ubicación no actual no reutilizar un punto antiguo como actual. Reasignación bloqueada mientras haya eventos pendientes sin sincronizar y confirmar. | Revalidación backend por acción; no exponer identidad/credenciales del nodo. Historial conserva asociación del vehículo al evento. CU-02, CU-04, CU-08, CU-10; RF-03, RF-05, RF-06, RF-17, RF-20, RF-22; RNF-05/06. |
| S-05 | **Crear/editar vehículo** (incluye galería de fotos) | Usuario; alias, tipo bicicleta/motocicleta, placa opcional, marca/modelo opcionales; crear marca/modelo faltantes; cargar, ordenar, elegir foto principal y eliminar fotos. | Validación por campos; límite de 10 fotos, JPEG/PNG, máx. 10 MB cada una; carga fallida; principal visible; al eliminar principal promover la foto restante más antigua. Errores de duplicado de placa/catálogo accionables. | Fotos privadas; evitar URL pública o acceso cruzado. No guardar en cliente datos de otro propietario. CU-10; RF-24, RF-25, RF-26; RNF-05; SECURITY.md (imágenes privadas). |
| S-06 | **Vinculación y reasignación de nodo** (paso/modal de S-03/S-04, no sección independiente obligatoria) | Usuario; iniciar asociación mediante flujo aún pendiente y ver resultado; reasignar nodo a vehículo elegible solo tras barrera de sincronización. | No disponible mientras no exista procedimiento; loading, asociación aceptada/rechazada; bloqueo explicable por cola offline/no confirmada; mostrar resultado sin dar por completado un estado parcial. | Backend impone identidad, propiedad única, y asociación vehículo/nodo; UI no autoriza por ocultar controles. CU-02, CU-10; RF-02, RF-03, RF-16, RF-17; RN-02–RN-06. Brecha: protocolo de vinculación y transición. |
| S-07 | **Contactos de emergencia y asignación** | Usuario; lista propia; alta/edición/eliminación (nombres, apellidos, email, teléfono requeridos, cédula opcional); elegir contactos por nodo, reutilizar contacto en varios nodos, permitir lista vacía. | Validación y duplicados; lista vacía advierte que no habrá avisos; guardado fallido no confirma cambio; sincronización pendiente/completa por nodo. Al quitar contacto, explicar que lista offline puede seguir activa y que podría recibir SMS hasta sincronizar. | No presentar contactos como cuentas ni admitir datos ajenos; autorización por propietario; no incluir PII en URLs/logs. CU-03; RF-04, RF-28, RF-29, RF-32; RNF-05; RNF-04. |
| S-08 | **Historial de eventos** | Usuario; seleccionar nodo/recurso y consultar eventos propios; filtros solo cuando se definan; abrir detalle o eliminar registro. | Loading, vacío, error; diferenciar tipo de evento; mostrar hora de ocurrencia solo si confiable y hora de recepción como distinta; ubicación ausente explícita; paginación común aprobada (cursor opaco, límite por defecto 20 y máximo 100, orden estable); filtros y orden específicos pendientes. | Control backend por propietario, sin acceso cruzado; sin TTL automático; no inferir entrega de alerta a partir de evento guardado. CU-05, CU-06, CU-08; RF-07–RF-13, RF-15, RF-18–RF-20, RF-22, RF-27, RF-35; RNF-05/06. |
| S-09 | **Detalle de evento e intentos** (panel o screen dentro del historial) | Usuario; tipo (movimiento no autorizado, impacto, caída), vehículo/nodo, ID no sensible si se necesita soporte, tiempos conocidos, ubicación y momento de obtención si existen, resultado conocido por intento/canal. | Etiquetas propuestas: `Registrado`, `Intento iniciado`, `Resultado conocido`, `Sin confirmación disponible`, `Simulación`; no usar `Entregado` sin evidencia. Carga parcial indica qué dato falta. | No exponer datos de contacto borrados, coordenadas en previews públicos o logs. No afirmar SMS/correo real en demo. CU-07, CU-08; RF-10–RF-13, RF-22, RF-27, RF-28, RF-31; IE-03/04 (esta última solo condicional). |
| S-10 | **Ubicación y solicitudes** (solicitud nueva + historial de solicitudes/respuestas) | Usuario; pedir coordenadas del nodo propio; consultar estado/resultados y momento de obtención; eliminar solicitudes/respuestas propias. | Solicitud pendiente, respuesta disponible, nodo offline, sin ubicación actual, error/timeout cuando se defina. Nunca presentar posición antigua como actual; sin mapa por ahora, coordenadas y estado bastan como propuesta. Sin TTL automático; timeout y stale policy pendientes. | Backend verifica propiedad para consultar/solicitar/borrar; proteger coordenadas por su sensibilidad. CU-04, CU-11; RF-03, RF-05, RF-06, RF-21, RF-33; RNF-05. |
| S-11 | **Cuenta y privacidad** | Usuario autenticado; consultar/editar datos de perfil; cerrar sesión; pedir eliminación de cuenta y confirmar explícitamente. | Estados de cuenta activa, eliminación pendiente de revocación, eliminación completada o error recuperable si backend lo expone. Advertencia clara del efecto irreversible antes de confirmar. | Solo cuenta propia; no afirmar eliminación o revocación hasta confirmación backend/broker. La revocación del token de acceso vigente tiene mecanismo pendiente. CU-01, CU-12; RF-23, RF-30, RF-34; RNF-04/05. |
| S-12 | **Confirmaciones y errores contextuales** (modal/toast inline, no screen independiente) | Usuario; confirmar operaciones destructivas (borrar registro/contacto/cuenta), mostrar resultado de guardado, sincronización y errores accionables. | Confirmación previa a borrado; no perder cambios no guardados; retry solo cuando operación y su idempotencia lo permitan; error conservador si estado remoto es incierto. | No incluir PII/secretos en mensajes; no presentar éxito si backend no lo confirmó. CU-03, CU-10–CU-12; RF-12, RF-27–RF-30, RF-33. |

### Transporte previsto por pantalla

Las solicitudes y consultas de negocio se realizan con HTTP/REST. WebSocket usa WSS exclusivamente para avisos server→client después de persistir; sesión activa y permisos se derivan del servidor, validando Origin con allowlist y sin tokens en URL. La interfaz resincroniza por REST después de conexión/reconexión; no depende de replay durable. El envelope común previsto incluye `messageId`, `type`, `schemaVersion`, `occurredAt`, `resourceId` y `data`; eventos exactos, heartbeat y límites están pendientes. Un ticket de un solo uso solo se considerará si same-site cookie no es viable y se aprueba una operación REST.

| Pantallas/flujo | HTTP/REST | Avisos WebSocket complementarios |
|---|---|---|
| S-01 Acceso; perfil; S-05 vehículo/fotos; S-06 vinculación/reasignación | Autenticación, carga y cambios iniciados por el usuario. | Ninguno definido para estas operaciones; no reemplazar REST por WS. |
| S-02 Inicio; S-03 lista; S-04 detalle | Cargar resumen/lista/estado actual y detalles. El endpoint REST agregado del resumen de Inicio aún no está definido en el inventario backend. | `event.registered`, `node.connectivity.changed` y `notification.attempt.updated` para refrescar indicadores mientras la UI está conectada. |
| S-07 Contactos | CRUD, asignación por nodo y consulta del estado actual de sincronización. | `contacts.synchronization.changed` informa el resultado o estado pendiente de aplicación por el nodo. |
| S-08 Historial; S-09 detalle de evento | Consultar, abrir, refrescar o eliminar historial/detalles. | `event.registered` y `notification.attempt.updated`; la UI puede volver a consultar por REST para los datos canónicos. |
| S-10 Ubicación/solicitudes | Iniciar solicitud, consultar lista/detalle y eliminar registros. | `location.request.updated` comunica respuesta/indisponibilidad conocida. |
| S-11 Cuenta; S-12 confirmaciones | Consultar/editar perfil, iniciar acciones y obtener confirmaciones síncronas. | `account.deletion.updated` solo mientras la conexión permanezca autenticada y autorizada; recuperar estado por REST después de desconexión si el flujo seguro lo permite. |

La tabla describe el transporte previsto, no endpoints o mensajes implementados. Los nombres de eventos son propuestos; la UI no debe depender de campos o payloads aún no acordados.

## 6. Reglas transversales de experiencia

### Privacidad y autorización

- El backend valida autorización para cada recurso y acción. Ocultar o desactivar controles es ayuda UX, no control de seguridad.
- Mostrar ubicación/contactos solo en contextos privados autenticados y autorizados; evitar datos personales en URLs, telemetría, errores o previews.
- Fotos de vehículos son privadas; proteger también acceso directo a la URL según proveedor que se elija.
- Eliminar un registro no implica retirar mensajes ya enviados. Contactos eliminados deben desaparecer de los intentos históricos conservados conforme al requisito documentado.

### Lenguaje de estados

| Condición conocida | Presentación UX propuesta | No afirmar |
|---|---|---|
| Nodo desconectado / última comunicación | `Sin conexión` y `Última comunicación: …` si timestamp existe. | Que los eventos pendientes ya estén guardados en servidor o se hayan perdido. |
| Evento guardado por backend | `Evento registrado` (solo con confirmación de persistencia). | Que SMS o correo fueron entregados. |
| Ubicación no disponible | `No hay una ubicación actual disponible`. | Coordenadas antiguas como actuales. |
| Contactos por sincronizar | `Cambios guardados; sincronización pendiente`. Señalar que el nodo puede usar la lista anterior. | Que el cambio ya llegó al nodo. |
| Intento de notificación sin confirmación de entrega | `Intento registrado` o resultado exacto conocido. | `Entregado` o `Recibido` sin evidencia. |
| Flujo del semestre | Etiqueta persistente `Simulación` / `Canal simulado (Wi‑Fi)`. | SMS celular real, llamada o notificación real a ECU 911. |

### Accesibilidad y responsive (propuesta, pendiente de criterio verificable)

- Diseñar estados y acciones sin depender únicamente del color; usar texto e icono/semántica accesible.
- Formularios con etiquetas visibles, ayuda asociada, errores específicos y foco desplazado al error/resumen apropiado.
- Mantener orden de lectura y operación por teclado; dialogs deben conservar/restaurar foco y permitir salida segura, salvo confirmación destructiva ya iniciada.
- Tablas/listas de eventos, coordenadas y estados deben seguir siendo comprensibles en pantallas estrechas; controles esenciales no deben depender de hover.
- Definir criterios WCAG, tamaños, breakpoints, idioma de fechas/zonas horarias y soporte de lectores de pantalla antes de considerar la UX aprobada (RNF-07 no los define aún).

## 7. Matriz de trazabilidad propuesta

IDs verificados en `docs/casos-de-uso.md` y `docs/requisitos-ieee830.md`; `IE-*` son interfaces externas, no IDs de pantalla. Las referencias indican cobertura UX propuesta, no que el requisito o flujo ya esté implementado o probado.

| Pantalla | Casos de uso | Requisitos principales | Brecha que queda visible |
|---|---|---|---|
| S-01 Acceso | CU-01 | IE-01, RF-01, RF-23, RF-34, RNF-04 | Escenarios de prueba de autenticación, seguridad de sesión y verificación pendientes. |
| S-02 Inicio | CU-02, CU-08 | IE-01, RF-02, RF-13, RF-20 | Resumen/indicadores no especificados; screen propuesto. |
| S-03 Vehículos/nodos (lista) | CU-02, CU-10 | RF-02, RF-03, RF-16, RF-20, RF-24 | Vinculación y estados detallados pendientes. |
| S-04 Detalle | CU-02, CU-04, CU-08, CU-10 | RF-03, RF-05, RF-06, RF-17, RF-20, RF-22 | Estados/API y acción de reasignación incompletos. |
| S-05 Vehículo/fotos | CU-10 | RF-24, RF-25, RF-26, RNF-05 | Reglas de catálogo, almacenamiento, validación y desempate parcial pendientes. |
| S-06 Vincular/reasignar | CU-02, CU-10 | RF-02, RF-03, RF-16, RF-17; RN-02–RN-06 | Flujo de aprovisionamiento y barrera de transición pendientes; control deshabilitado hasta decisión. |
| S-07 Contactos | CU-03 | RF-04, RF-28, RF-29, RF-32, RNF-05 | Consentimiento, contrato de sincronización y estados reales pendientes. |
| S-08 Historial | CU-05, CU-06, CU-08 | RF-07–RF-13, RF-15, RF-18–RF-20, RF-22, RF-27, RF-35 | Filtros y criterios de detección/notificación pendientes. |
| S-09 Detalle de evento | CU-07, CU-08 | RF-10–RF-13, RF-22, RF-27, RF-28, RF-31, IE-03, IE-04 | Proveedores, estados, prueba de entrega e integración ECU 911 pendientes/condicionales. |
| S-10 Ubicación/solicitudes | CU-04, CU-11 | RF-03, RF-05, RF-06, RF-21, RF-33, RNF-05 | Timeout, caducidad de solicitud en curso, última posición y mapa pendientes. |
| S-11 Cuenta | CU-01, CU-12 | RF-23, RF-30, RF-34, RNF-04, RNF-05 | Token ya emitido, respaldos y fallos permanentes de revocación pendientes/fuera de alcance. |
| S-12 Confirmación/error | CU-03, CU-10–CU-12 | RF-12, RF-27–RF-30, RF-33 | Catálogo de errores y contrato de idempotencia pendientes. |

**Cobertura global:** CU-01 a CU-08 y CU-10 a CU-12 tienen correspondencia en screens de usuario. CU-09 (operación/despliegue) queda intencionalmente fuera de la UI funcional; su actor es operador de instalación. RNF-07 y la accesibilidad se señalan como brecha, no como requisito ya cerrado. RF-14/CU-09 no justifican inventar un panel administrativo.

## 8. Fuera de alcance y preguntas pendientes

### Fuera de alcance del frontend de usuario

- Panel de administración de producto, gestión de usuarios ajenos, rol administrador o compartir nodos.
- Consola MQTT, configuración de broker/backend/infraestructura y operaciones del CU-09.
- Control directo del nodo desde navegador o integración frontend-MQTT.
- SMS celular real, llamadas, notificaciones externas reales o integración operativa ECU 911 para el alcance semestral.
- Mapa o proveedor de mapas seleccionado.
- Lecturas crudas continuas de sensores, analítica o garantías de detección/entrega.

### Decisiones que requieren cierre antes de especificar detalle visual o implementar

1. ¿Cuál será el procedimiento seguro para aprovisionar, identificar, vincular y transferir nodo? ¿Qué datos y estados puede exponer backend?
2. ¿Qué estados de conectividad/sincronización y qué cambios visibles se publicarán por WebSocket? ¿Se comunicará estado por nodo, contacto y versión aplicada, y qué lectura REST permite recuperar el estado canónico?
3. ¿Qué campos, permisos, formato, expiración y protección tendrá sesión/token? ¿Cómo se revela correo no verificado y se evita enumeración de cuentas?
4. ¿Qué estado exacto representa cada intento de email/SMS simulado, quién lo origina y qué evidencia permite comunicarlo?
5. ¿Cuál es la espera de ubicación, qué hacer con respuesta tardía, y se ofrecerá únicamente coordenada o luego mapa? ¿Cómo señalar momento/antigüedad?
6. La paginación común está definida (cursor opaco, default 20, máximo 100 y orden estable). ¿Qué filtros/búsqueda, orden específicos y exportación del historial se habilitan?
7. ¿Cómo se reportan errores de sincronización/contactos eliminados y casos de eliminación de cuenta que no logran revocar credenciales?
8. ¿Cuáles son los requisitos comprobables de accesibilidad, dispositivos, breakpoints, idioma y formato horario?
9. ¿Qué datos debe incluir perfil editable frente a los datos mínimos de registro? ¿Se permite editar correo/teléfono y cómo se vuelve a verificar?
10. ¿Qué copia mínima queda cuando se borra cuenta/datos, de acuerdo con privacidad, respaldos y marcas anti-reenvío?

## 9. Fuentes verificadas

- `docs/casos-de-uso.md`: actores e IDs CU-01–CU-12; especialmente CU-01–04, CU-07–08 y CU-10–12.
- `docs/requisitos-ieee830.md`: IE-01–IE-04; RF-01–RF-35; RNF-01–RNF-07; matriz de trazabilidad y criterios propuestos.
- `ARCHITECTURE.md`: separación frontend/backend/broker/nodo, límites de permisos, integración y decisiones pendientes.
- `SECURITY.md`: principios de autorización, datos personales, imágenes privadas y estados aún no validados.
- `docs/RuedAlerta-threat-model.md`: frontend/API/MQTT como superficies previstas y backend como autoridad de permisos; no es auditoría ni prueba de controles existentes.
- `docs/diseno-base-datos.md`: propuesta (no esquema implementado) de relaciones, privacidad, ubicación, eventos, contactos y operaciones de borrado.
- `apps/frontend/AGENTS.md` y `apps/frontend/docs/skills/README.md`: frontend inicial, lógica/autorización del lado backend, no asumir API/MQTT o skills de interfaz.
- `apps/node/docs/requisitos-nodo.md`: requisitos borrador sobre cola offline, confirmaciones, contactos locales, estados de conectividad y ubicación.

## Revisión de consistencia del borrador

- [x] Se comprobó que la rama fuente es `develop`; las referencias CU/RF/RNF/IE citadas existen en los documentos consultados.
- [x] No se inventó rol administrador; CU-09 se asigna al operador y queda fuera del producto de usuario.
- [x] Se distinguen documento de requisitos/propuesta de UX de implementación funcional: el frontend es starter; la decisión HTTP/REST + WebSocket está definida, pero sus contratos aún no están cerrados.
- [x] Se conserva propiedad por usuario y autoridad backend; no se supone conexión MQTT desde frontend.
- [x] Se diferencia HTTP/REST para operaciones/carga/resincronización de WebSocket para avisos asíncronos; no se representa WS como reemplazo de REST.
- [x] Contactos offline, ubicación no actual, eventos pendientes/reintentos e intentos sin confirmación se presentan sin sobreafirmar sincronización/persistencia/entrega.
- [x] Eventos y solicitudes no reciben TTL inventado; se refleja eliminación iniciada por usuario.
- [x] La simulación semestral queda rotulada y separada de SMS celular/ECU 911 reales.
- [x] Las rutas y estados visuales son propuestas; las preguntas abiertas se mantienen explícitas.
- [ ] Revisión de producto y validación de alcance por el usuario antes de adoptar este borrador como baseline.
