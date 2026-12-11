# Plan de implementación del frontend de RuedAlerta

**Estado:** plan propuesto; no afirma que las pantallas o las integraciones estén implementadas. Ordena el trabajo desde el scaffold actual hasta un frontend del MVP que consuma contratos backend aprobados y pueda verificarse en una instalación de prueba. No fija fechas, estimaciones, responsables ni tecnologías de prueba aún no seleccionadas.

**Seguimiento:** Fase 0 — baseline y límites documentados; Fase 1 — piloto visual S-04 en progreso. El tema centraliza paleta, logotipo, tipografía, radio base/variantes, superposición modal y movimiento del spinner; se incorporó una base provisional de reflujo móvil, ajuste de texto, foco de teclado visible y controles de selección de 44 px. La revisión manual inicial del piloto en navegador ya se realizó; siguen pendientes la revisión de producto, criterios de aceptación responsive/accesibles y validación específica con lector de pantalla. Como cimientos contract-independent, AC-01 (`AccessScreen`, `AccessForm`), VE-01 (`VehicleCollection`), C-10 (`ContextSelector`), VE-03 (`NodeStatus`), VE-04 (`VehicleForm`), VE-05 (`VehiclePhotoPicker`), CO-01 (`ContactCollection`), CO-02 (`ContactForm`), CO-03 (`ContactAssignment`), CO-04 (`ContactSynchronization`), EV-01 (`EventHistoryCollection`), EV-02 (`EventSummary`), EV-03 (`NotificationAttemptCollection`), LO-01 (`LocationRequestAction`), LO-02 (`LocationResult`) y LO-03 (`LocationRequestHistory`) tienen presentadores, pero no rutas ni integración de negocio: autenticación/sesión, autorización, envío/guardado, sincronización efectiva, catálogos, almacenamiento privado de fotos, política de vigencia de ubicación, verificación de eventos y validaciones específicas por operación permanecen pendientes; las reglas comunes de validación REST están aprobadas. Las operaciones y reglas comunes REST están aprobadas, pero esta aprobación no fija DTOs/respuestas por operación, autenticación restante ni convierte las operaciones no implementadas en interfaces listas para consumir.

## 1. Alcance y estado inicial

El frontend debe permitir a cada usuario gestionar recursos propios, consultar eventos y solicitudes de ubicación y ver los estados confirmados por el backend y los nodos. Este plan complementa el [diseño visual](../design.md), la [especificación funcional UI/UX](ui-ux.md) y el [inventario por pantalla](inventario-componentes-pantallas.md). No los convierte en contratos ni reemplaza los requisitos del producto.

| Estado | Baseline comprobado/documentado |
|---|---|
| Implementado en el scaffold | Next.js, TypeScript y App Router; página raíz de marca provisional; tokens CSS centrales, fuente Nunito, transición de entrada, adaptador global Sonner con iconos Lucide. La transición respeta movimiento reducido. También existe el piloto visual público S-04 y primitivas compartidas; siguen siendo una muestra local, no pantallas conectadas al producto. |
| Preparado como estructura | Los grupos `app/(app)` y las áreas de funcionalidades aún no implementadas se conservan con `.gitkeep`; no representan rutas, módulos ni autorización operativa. `app/(public)/demo/vehicles/pilot` sí contiene la única ruta demostrativa. `lib/api/` contiene únicamente una base genérica HTTP/JSON, sin endpoints ni integración de producto; `lib/realtime/` sigue reservada. |
| No implementado | Pantallas funcionales, registro e inicio de sesión, sesión, integración de datos con la API, autorización del usuario, WebSocket y flujos de negocio. El Toaster está montado pero no conectado a eventos del producto. |
| Verificación disponible | `pnpm lint` y `pnpm build`. La opción seleccionada para pruebas de interacción del piloto S-04 es Vitest + React Testing Library + jsdom, pero todavía no está configurada: no hay script, configuración ni suite vigentes y no se declararon dependencias de prueba. El intento de instalación offline se detuvo con `EPERM` al registrar el workspace mediante un enlace simbólico en el store de pnpm; un intento previo falló por DNS. No se añadieron entradas de dependencias al lockfile. La herramienta E2E sigue pendiente de selección. |

La raíz actual (`/`) es una superficie de marca, **no** el Inicio autenticado S-02. Los IDs S-01–S-12 describen pantallas, pasos o patrones de UX; no se traducen automáticamente a una ruta cada uno. Las operaciones REST por método/path y reglas comunes están aprobadas. WSS, cookie same-site preferida, allowlist Origin, sesión/identidad y autorización owner-side están aprobadas; envelope común también. DTOs/respuestas HTTP, schemas exactos por evento y detalles restantes de handshake siguen pendientes de contrato.

## 2. Límites de arquitectura

```text
Usuario
  ↕
Next.js / App Router — páginas y componentes de interfaz
  ├── HTTP/REST → NestJS: acciones, consultas y estado canónico
  └── WebSocket autenticado ← NestJS: avisos asíncronos transitorios
                                 ↕ MQTT (solo backend/nodo)
                         Mosquitto ↔ nodos
```

- HTTP/REST inicia acciones, carga datos y recupera el estado persistido. WebSocket WSS notifica solo server→client después de persistir; en despliegue same-site usa cookie de sesión preferida y allowlist explícita de Origin; autoriza según sesión activa e identidad/propietario derivados por servidor, nunca por IDs del cliente. Sin tokens en URL. No reemplaza REST ni promete replay; REST resincroniza.
- MQTT se reserva para nodo–broker–backend. No crear un cliente MQTT en el navegador.
- El backend conserva la autoridad de negocio, identidad y permisos. Ocultar un botón, proteger una ruta o comprobar un ID en el cliente no autoriza una operación.
- No agregar rutas API de Next.js, Server Actions como BFF ni una capa proxy propia por defecto. Evaluar un BFF únicamente tras una decisión de arquitectura y seguridad que resuelva su necesidad y su límite de confianza.
- Mantener los límites de Server/Client Components intencionales: renderizar en servidor cuando no requiera interacción del navegador; marcar como cliente solo la menor superficie que necesite estado, eventos o APIs del navegador. Ningún componente obtiene autoridad por ejecutarse en servidor de Next.js.
- `app/error.tsx` es una frontera cliente para errores de renderizado no capturados en el subárbol de rutas bajo el layout raíz. `app/global-error.tsx` cubre fallos del layout o template raíz y lo reemplaza, por lo que declara su propio `<html lang="es">`, `<body>` e importa `globals.css`. Ambas vistas usan un mensaje genérico y `retry` como intento, no garantía, de recuperación; no exponen ni registran `error.message`, `digest`, PII o diagnósticos internos, no añaden telemetría ni APIs/BFF y no sustituyen estados de dominio, autorización o validación backend.
- `app/not-found.tsx` presenta la vista 404 genérica del App Router para URLs sin ruta y llamadas explícitas a `notFound()`, con navegación de regreso a `/`. Describe una página no encontrada; no determina existencia, propiedad ni autorización de recursos de negocio. Los estados 403/404 de recursos y su autorización dependen de los contratos y decisiones del backend, no de esta vista.
- La política base de access JWT Bearer/refresh cookie ya está aprobada; atributos adicionales y CSRF siguen pendientes. Para WebSocket no usar tokens en URL. Ticket temporal de un solo uso solo si same-site cookie no es viable y se agrega/aprueba una operación REST.

## 3. Estructura del frontend

Esta es la estructura física preparada. Los archivos `.gitkeep` solo conservan los directorios vacíos. Se incorporarán `page.tsx`, layouts y módulos funcionales junto a sus fases y contratos; **no** crear un route handler o una pantalla vacía para simular capacidad.

```text
apps/frontend/
├── public/
│   └── brand/                         # Recurso de marca reemplazable
└── src/
    ├── app/
    │   ├── (public)/
    │   │   └── demo/vehicles/pilot/   # Única ruta demo, sin datos reales ni API
    │   └── (app)/                     # Grupo organizativo; no es control de acceso
    │       ├── vehicles/              # Reservado; sin page.tsx
    │       ├── contacts/              # Reservado; sin page.tsx
    │       ├── events/                # Reservado; sin page.tsx
    │       ├── location/              # Reservado; sin page.tsx
    │       └── account/               # Reservado; sin page.tsx
    ├── components/
    │   ├── ui/                        # Primitivas compartidas y adaptador Sonner
    │   └── layout/                    # PageHeader compartido
    ├── features/
    │   ├── auth/
    │   ├── vehicles/
    │   │   └── components/            # Composición demo S-04; no dominio conectado
    │   ├── contacts/
    │   ├── events/
    │   ├── location/
    │   └── account/
    └── lib/
        ├── api/                       # Transporte HTTP común y manejo de errores
        └── realtime/                  # Transporte WebSocket, tras congelar contrato
```

### Reglas para mantenerla pequeña y navegable

- `app/` declara el URL y compone la vista desde las funcionalidades. Los route groups `(public)` y `(app)` ordenan archivos, pero no agregan segmentos a la URL por sí mismos ni imponen autorización.
- `components/ui/` contiene primitivas visuales genéricas. `components/layout/` contiene estructura transversal aprobada. Una pieza propia de ubicación, vehículo o evento empieza dentro de su feature; se comparte solo tras probar que tiene semántica, estados y accesibilidad comunes.
- `features/<nombre>/` concentra el comportamiento de presentación y casos de uso propios de esa capacidad. Mantener tipos/estado/API de una función cerca de su feature. Extraer a `lib/` únicamente infraestructura verdaderamente transversal.
- `lib/api/` podrá centralizar configuración, transporte HTTP y semántica común de errores; los adaptadores por operación pertenecen a su feature cuando el contrato exista. `lib/realtime/` podrá mantener conexión y suscripción WebSocket autorizadas, sin convertir sus mensajes en fuente canónica.
- No crear ahora carpetas vacías para stores, hooks, schemas, services o DTOs genéricos por anticipado. Añadir solo cuando aparezca más de un uso o un contrato concreto que los necesite.
- No duplicar tipos de API inventados ni importar modelos internos de Prisma/Nest como contrato del navegador. Cuando REST se apruebe, mantener las formas del cliente en un contrato publicado/generado o adaptador explícito; validar en el límite la respuesta externa antes de usarla.

## 4. Dependencias que condicionan la implementación

Las 49 combinaciones REST del [inventario backend](../../backend/docs/inventario-endpoints-backend.md) están aprobadas por método/path, pero no implementadas ni congeladas como schemas completos. Las reglas comunes REST también están aprobadas; detalles por operación y contratos realtime siguen pendientes.

| Detalle de contrato pendiente | Trabajo frontend bloqueado o condicionado |
|---|---|
| DTOs/respuestas y restricciones por operación, mapeo de estado/error, filtros/orden específicos y límites de dominio | Adaptadores definitivos y pantallas que prometan resultados concretos; method/path y reglas comunes REST están aprobados. |
| TTL/claims/firma, efecto de logout, atributos adicionales de cookie/CSRF y schemas/heartbeat/límites WS | Flujos reales de sesión y canal en vivo. Política base JWT/refresh está aprobada; WS usa WSS, cookie same-site preferida y Origin allowlist con owner filtering server-side. |
| Autorización y comportamiento de caché del frontend | Evitar exponer o reutilizar datos privados entre cuentas, sesiones, rutas y renders. Definir `cache`/revalidación según contrato antes de cachear recursos propios. |
| Registro, prueba de posesión, identidad y ACL del nodo | Habilitar el paso de vinculación. La visibilidad del control no sustituye la prueba de posesión ni la autorización backend. |
| Barrera de reasignación y transición concurrente | Permitir finalizar S-06 solo con sincronización de eventos y confirmación de aplicación conforme a la decisión de producto/backend. |
| Carga de fotos, almacenamiento, lectura autorizada y borrado | Elegir si el flujo usa backend o referencias temporales; no mostrar una URL abierta ni tratar imagen privada como pública. |
| Estados de contactos deseados/aplicados y avisos de sync | Comunicar “guardado” separado de “aplicado”; mientras el nodo está desconectado puede seguir usando la lista anterior. |
| Vigencia de ubicación, tiempo de espera, respuesta tardía, indisponibilidad, borrado y precisión | Etiquetar cada coordenada con su instante; no presentarla como actual sin cumplir la política acordada. No seleccionar mapa/proveedor antes de decidirlo. |
| Estado observado por intento/canal, privacidad de destinatarios y política de reintento | Mostrar intento, fallo o incertidumbre sin afirmar recepción/entrega que no esté demostrada. SMS celular corresponde al nodo; la demo semestral simula SMS por Wi-Fi, no lo hace real. ECU 911 operativo no está incluido. |
| Estado consultable durante eliminación de cuenta y efecto de revocar credenciales | Mostrar estados pendientes/confirmados sin declarar terminada una operación asíncrona antes de la confirmación. |
| Criterios concretos de accesibilidad, responsive, idiomas y formatos horarios | Fijar los tamaños objetivo, validación, convenciones de fechas y aceptación WCAG. Mantener medidas propuestas como tales hasta aprobarlas. |

La existencia de tablas/modelos Prisma no establece por sí sola campos y operaciones REST. Las pantallas siguen al contrato aprobado, no a la estructura física de almacenamiento.

## 5. Fases de implementación

Las fases se ordenan por dependencias, no por estimación. En cada gate se actualizan los documentos fuente, se enlazan requisitos a evidencia y se detiene el trabajo de una superficie cuyo contrato de seguridad/estado aún no esté cerrado.

### Fase 0 — Baseline, límites y decisiones de entrada

**Objetivo:** acordar qué hace el MVP frontend y no convertir borradores en garantías.

**Incluye:** conservar separados `design.md`, `ui-ux.md`, el inventario de componentes y los contratos backend; confirmar la estructura propuesta; listar sesión, rutas, estados, reglas de ubicación, fotos, accesibilidad y eliminación pendientes; mantener fuera el panel administrativo, MQTT del navegador, SMS celular desde el frontend y ECU 911 operativo.

**Depende de:** ninguna. La base documental existe; la implementación de negocio no.

**Salida:** alcance revisado con decisiones aprobadas vs. propuestas; matriz requisito–pantalla–componente–fase–prueba; cada bloqueo indica qué fase no puede habilitarse. No iniciar endpoint o pantalla de negocio en este gate.

### Fase 1 — Shell visual y piloto de S-04

**Objetivo:** comprobar navegación/jerarquía de una vista antes de generalizar el sistema visual.

**Incluye:** conservar tokens CSS, fuente local, marca provisional, accesibilidad de foco, `Toaster` global y transición con `prefers-reduced-motion`; decidir y documentar navegación y breakpoints; validar una composición piloto de detalle de vehículo con datos claramente de prototipo, sin representar disponibilidad o acciones reales. Comparar ubicación actual, antigua y ausente, cambiando el estado del nodo independientemente.

**Estado:** los tokens, marca provisional, Toaster y animación base existen; también existe una ruta pública de muestra S-04, sin datos ni integración. El layout de producto y las pantallas funcionales aún no están.

**Salida:** piloto revisado, componentes reutilizables contrastados con el inventario y criterios responsive/accesibles acordados. No añadir librerías de estado, mapa o animación sin necesidad comprobada.

**Avance técnico del piloto:** la ruta pública `/demo/vehicles/pilot` muestra estados locales independientes de ubicación, nodo y sincronización; no realiza solicitudes ni usa datos personales o geográficos. El encabezado y la identidad ficticia del vehículo se componen con [`PageHeader`](../src/components/layout/page-header.tsx) (`C-01`), conservando el aviso de demostración antes de la identidad. Sus controles reutilizan `Button` (`C-02`), sus etiquetas reutilizan `StatusIndicator` (`C-04`) y los tres mensajes persistentes reutilizan [`InlineMessage`](../src/components/ui/inline-message.tsx) (`C-07`). Cada bloque conserva `aria-live="polite"` configurado por la vista. El Toaster global (`C-09`) se ejercita con un aviso ficticio que solo demuestra el estilo visual; no representa un evento ni confirma entrega. El acceso desde `/` y la navegación de regreso conservan la raíz de marca. Sus dos puntos de cambio de ancho (`52rem` y `34rem`) son pruebas locales de composición, no breakpoints globales aprobados.

**Validación manual inicial (2026-12-09):** en Brave se inspeccionaron el árbol de accesibilidad y la composición a `390×844` y `768×1024`; el contenido refluye en una columna en ambos anchos, sin overflow horizontal. Los nueve botones visibles midieron al menos `44px` de alto en el ancho móvil. Un control de ubicación se activó con `Space`, expuso `aria-pressed` y un foco de teclado visible de `3px`; cambiar el nodo conservó la selección de ubicación, confirmando la independencia de esos estados de muestra. El árbol mostró navegación, encabezado principal, regiones y nombres de botones; el aviso temporal se mostró con icono, título y texto rectangular. Se verificó que la animación de entrada, transiciones y spinner se limitan a `prefers-reduced-motion: no-preference`, y que Sonner desactiva animaciones/transiciones bajo movimiento reducido. La consola del navegador no reportó errores ni advertencias. Esta comprobación inicial no equivale a prueba automatizada ni a validación con lector de pantalla.

No hay cobertura automatizada de UI; Vitest sigue seleccionada pero sin configurar. La revisión de producto, los criterios de accesibilidad y responsive, la validación con lector de pantalla y el cierre de la Fase 1 siguen pendientes.

### Fase 2 — Contratos e infraestructura frontend–backend

**Objetivo:** derivar interfaces cliente de contratos aprobados.

**Incluye:** aplicar reglas comunes REST y política base WS ya aprobadas; completar DTOs/mapeo por endpoint y schemas exactos por evento, heartbeat/límites, sesión/CSRF restante, pruebas de reconexión y fixtures compartidos. No construir el ticket WS sin aprobación de nueva operación REST.

**Depende de:** Fase 1 y Fase 1 de contratos backend para cada capacidad que se vaya a conectar. Se pueden preparar ejemplos/propuestas, no fijar DTOs por inferencia.

**Avance acotado:** el factory perezoso `getApiClient()` en `src/lib/api/api-client.ts` crea y cachea una sola instancia sin estado de `HttpJsonClient` al primer uso, leyendo la URL pública de `NEXT_PUBLIC_API_BASE_URL`; si falta, falla solo al invocarlo. Next.js inserta esta variable en tiempo de build, por lo que cada despliegue debe definirla antes de `next build`; `apps/frontend/.env.example` muestra el origen local candidato (`http://127.0.0.1:3001/`) y aclara que es una URL pública, no un secreto. La variable configura solo el origen del backend; cada llamada de operación debe conservar el path completo aprobado por OpenAPI, incluido `/api/v1/...`, sin incluir ese prefijo en la variable. La base HTTP/JSON rechaza resoluciones a otro origen, usa `cache: 'no-store'` por defecto y exige decodificadores runtime. `requestData` valida y extrae el envelope común aprobado `data`; `requestNoContent` acepta respuestas `204`; `requestRawJson` identifica explícitamente el uso excepcional de respuestas sin envelope. `createCursorPaginationParams` aplica el `limit` predeterminado de 20 y el máximo de 100, preserva el cursor opaco y no infiere filtros/orden por operación. Los errores HTTP conservan únicamente un envelope validado `error.code/message/requestId` y `details` si es objeto o `null`, sin reemplazar el mensaje genérico del transporte. Las cancelaciones durante la lectura del envelope se clasifican como abortadas. Los DTOs por operación y la autenticación/sesión siguen pendientes; no se modifica CORS, que también permanece pendiente. La Fase 2 continúa abierta.

**Salida:** cliente coincide con contrato revisado, respuestas se validan en el límite, errores no filtran detalles internos, caché no mezcla recursos entre propietarios. La seguridad base WebSocket está aprobada; quedan pendientes schemas por evento, heartbeat y límites.

### Fase 3 — Acceso y ciclo de sesión (S-01)

**Objetivo:** completar acceso a la cuenta dentro del flujo de sesión aprobado.

**Incluye:** registro, verificación de correo, login, logout, renovación, recuperación y feedback de formularios; incluir estados de envío, error y correo por verificar; mensajes genéricos para no revelar si una cuenta existe. Integrar S-01 con endpoints reales solo después de contrato.

**Depende de:** fases 2 y backend fases 2–3; cierre de expiración, cookie/transporte, renovación, revocación, CSRF y estado de sesión.

**Salida:** pruebas de autorización UI y contrato cubren flujos normales/erróneos y cuentas no verificadas; ningún secreto/token se registra ni se añade a una URL. UI no se considera barrera única de ruta protegida.

### Fase 4 — Perfil, vehículos, galería y vista base de vehículo (S-03, S-04, S-05, parte de S-11)

**Objetivo:** permitir al propietario administrar sus vehículos y revisar el contexto asociado sin adelantar el aprovisionamiento del nodo.

**Incluye:** perfil con campos editables confirmados; lista y detalle de vehículos; formulario de alias/tipo y campos opcionales; catálogo de marca/modelo; galería privada hasta 10 JPEG/PNG de hasta 10 MB con foto principal conforme al requisito. Implementar la primera parte real de S-04 solo al disponer de nodos/contrato; no representar nodo ausente como desconectado.

**Depende de:** autenticación aprobada; contratos de perfil, vehículo, catálogo y foto; política de lectura/carga privada. La estrategia de almacenamiento y entrega de la foto sigue por decidir.

**Salida:** validación visible coincide con contrato sin duplicar autoridad backend; límite de archivo y cargas parciales tratados; acceso directo a una referencia fotográfica sigue autorizado; propietario A no accede a vehículo/foto de B.

### Fase 5 — Nodos, contactos y reasignación (S-03, S-04, S-06, S-07)

**Objetivo:** exponer el estado conocido del nodo y la configuración de contactos sin confundir guardar con aplicar.

**Incluye:** lista/estado de nodo, última comunicación si disponible, CRUD de contactos y selección por nodo, aviso de lista vacía y estados deseado/aplicado; pasos contextuales de vinculación/reasignación únicamente cuando aprovisionamiento, identidad/prueba de posesión y barrera de sincronización estén acordados. Conservar la asociación histórica del vehículo a cada evento.

**Depende de:** contratos y decisiones del nodo/broker; backend fase 5 y barrera coordinada para reasignar. MQTT continúa interno, no en `features/` de navegador.

**Salida:** revisar aislamiento por propietario en el backend, distinguir estado del navegador del estado del nodo, y “guardado” de “lista aplicada”. Reasignación bloqueada hasta tener confirmación que la política exige; un estado en línea no la sustituye.

### Fase 6 — Eventos, historial y detalle (S-08, parte de S-09)

**Objetivo:** consultar eventos que el backend haya persistido y preservar el contexto correcto.

**Incluye:** selector de nodo, historial vacío/cargado/error, consulta de detalle, borrado autorizado si el contrato está listo; filtros/paginación solo según diseño aprobado. Presentar tiempo de recepción y ocurrencia confiable por separado; vehículo asociado al momento del evento; indicar ubicación ausente.

**Depende de:** backend fase 6, REST de historial/detalle y autorización por propietario. Los intentos de aviso se completan en fase 8.

**Salida:** no duplicar eventos en UI a causa de avisos; diferenciar evento persistido de alerta; al borrar, no insinuar revocación de avisos ya enviados ni recrear registros a partir de caché.

### Fase 7 — Solicitudes y resultados de ubicación (S-04, S-09 y S-10)

**Objetivo:** solicitar y consultar coordenadas con temporalidad explícita.

**Incluye:** acción sobre nodo propio, historial de solicitudes/respuestas y estados pendientes, offline, sin dato, timeout o tardío cuando el contrato los defina; mostrar momento de obtención y política de vigencia. Coordenadas como texto bastan para el MVP documentado; un mapa es una decisión aparte.

**Depende de:** contrato de coordenadas y estados, reglas de expiración/retención/respuesta tardía y backend fase 7; fuente de ubicación del nodo.

**Salida:** coordenada antigua no se presenta como actual; se prueban indisponibilidad, solicitud pendiente y respuesta tardía según contrato; autorización se aplica en cada lectura, acción y borrado.

### Fase 8 — Intentos y resultados conocidos de notificación (S-09, S-02/S-03 como resúmenes si se aprueban)

**Objetivo:** comunicar evidencia por canal sin afirmar entrega no demostrada.

**Incluye:** historial por evento/destinatario con protección de PII, resultados conocidos, fallo o resultado incierto; diferenciar intento de recepción; rotular el SMS simulado por Wi-Fi solo en la demo semestral. El frontend no ejecuta SMS celular, llamadas ni integración operativa ECU 911.

**Depende de:** contrato de estados por canal, fuente de intentos (backend/nodo), política de reintentos e idempotencia, y backend fase 8. Si un indicador aparece en Inicio/lista, su alcance debe derivar de datos autorizados y de una decisión de producto, no de un contador inventado.

**Salida:** mensajes/toasts son auxiliares; estados persistentes son recuperables; ninguna UI afirma “entregado/recibido” sin evidencia del contrato.

### Fase 9 — Eliminación de recursos y cuenta (S-05, S-08, S-10, S-11, S-12)

**Objetivo:** comunicar acciones destructivas y procesos pendientes con precisión.

**Incluye:** confirmaciones explícitas; borrar fotos, contactos, eventos y solicitudes según permisos; eliminación de cuenta como operación persistente; manejar revocación MQTT, bloqueo, retry y confirmación solo con los estados que informe backend. Controles y UI no reconstruyen registros eliminados desde una caché obsoleta.

**Depende de:** reglas de borrado/retención y backend fase 9; mecanismo seguro para consultar el estado tras bloquear cuenta. No introduce TTL automático a eventos o solicitudes.

**Salida:** alcance y efecto están claros antes de confirmar; pendientes, error y resultado final se distinguen; contactos eliminados no exponen su PII en intentos previos; no afirmar borrado/revocación antes de la confirmación correspondiente.

### Fase 10 — Avisos en vivo y resincronización (transversal; S-02–S-11)

**Objetivo:** añadir actualizaciones push sin degradar REST como fuente de verdad.

**Incluye:** canal autenticado, permisos del lado servidor, suscripción derivada de identidad, reconexión, señal de conexión UI y refetch REST al recuperar sesión/canal. Aplicar mensajes versionados solo a capacidades con contratos listos: evento persistido, conectividad conocida, sincronización, ubicación, intentos y eliminación.

**Depende de:** contratos WebSocket, seguridad del handshake/revalidación y backend fase 10. El usuario puede perder avisos mientras está desconectado; no hay replay durable asumido.

**Salida:** probar handshake no autorizado, aislamiento entre dos usuarios, aviso solo posterior a persistencia y resincronización canónica por REST. Una conexión WebSocket no autoriza un recurso ni demuestra entrega de correo/SMS.

### Fase 11 — Aceptación, instalación y publicación

**Objetivo:** verificar el frontend integrado en el entorno propio previsto y entregar documentación honesta.

**Incluye:** configuración por entorno sin secretos versionados, manejo de URL pública/CORS/CSP/TLS según despliegue aprobado, estados de carga/empty/error/unknown, teclado, foco, responsive y privacidad; actualización de README, design.md, UI/UX e inventarios; evidencia de pruebas y exclusiones.

**Depende de:** backend/API, broker y entorno de aceptación disponibles, contratos acordados y requisitos cuantitativos/criterios de accesibilidad confirmados. El mecanismo de despliegue propio aún es decisión pendiente.

**Salida:** persona distinta del autor puede levantarlo con instrucciones; `lint`/`build` y pruebas acordadas pasan; flujos representativos tienen evidencia reproducible; no se presentan el prototipo como servicio de emergencia, alta disponibilidad o entrega garantizada.

## 6. Mapa de pantallas a fases

La columna resume cuándo se construye la pantalla; fases sucesivas pueden enriquecerla. Los IDs son los de UI/UX, no rutas decididas.

| Screen | Fases principales | Nota de dependencia |
|---|---|---|
| S-01 Acceso | 3 | Sesión y contrato de auth aprobados. |
| S-02 Inicio / resumen | 4 y 10 | Contenido y fuente de resumen pendientes; actualización live es complementaria a REST. |
| S-03 Vehículos/nodos | 4–5, 10 | Lista de vehículos primero; estado de nodo cuando exista el contrato. |
| S-04 Detalle vehículo/nodo | Piloto 1; integrado 4–8 y 10 | Base para composición; sumar bloques solo con estados disponibles y autorizados. |
| S-05 Crear/editar vehículo y fotos | 4 y 9 | Carga y lectura privadas; controles de borrado según contrato. |
| S-06 Vincular/reasignar nodo | 5 | Paso contextual; no habilitar sin aprovisionamiento y barrera acordados. |
| S-07 Contactos y asignación | 5, 10 | Separar selección guardada de aplicación confirmada por nodo. |
| S-08 Historial de eventos | 6 y 10 | Consulta REST canónica; aviso live solo indica que conviene refrescar. |
| S-09 Detalle de evento/intentos | 6–8, 10 | Intentos después de su contrato; puede ser panel, no implica ruta propia. |
| S-10 Ubicación/solicitudes | 7 y 10 | Vigencia, timeout y respuesta tardía necesitan contrato. |
| S-11 Cuenta/privacidad | 3, 4 y 9–10 | Perfil dentro del contrato; estado de eliminación depende de mecanismo seguro. |
| S-12 Confirmación/error | Todas, especialmente 3–10 | Patrón transversal; el toast no reemplaza el feedback persistente. |

## 7. Puertas transversales de calidad

1. **Contrato primero:** no codificar paths, DTOs, estados o eventos WebSocket a partir de tablas expresamente marcadas como sugerencias.
2. **Aislamiento por usuario:** el backend autoriza cada recurso/operación; evitar mezclar cachés y respuestas entre sesiones. Pruebas UI no sustituyen pruebas de autorización backend.
3. **Estados veraces:** distinguir aceptado, persistido, aplicado por el nodo, resultado conocido y entregado; representar falta de evidencia como desconocido, no como éxito.
4. **Seguridad de contenido:** no exponer coordenadas/contactos/fotos en URL pública, toast, consola, logs, capturas con datos reales o estado global innecesario. Usar datos ficticios en prototipos.
5. **Accesibilidad y movimiento:** texto/icono además de color; labels y errores asociados; foco visible y conservado; teclado; reflow estrecho; respetar movimiento reducido. Nivel y herramientas quedan por acordar.
6. **Pruebas proporcionadas:** La opción seleccionada para interacción del piloto es Vitest en jsdom con React Testing Library; aún no está configurada ni hay una suite ejecutable. El alcance previsto es comprobar que la vigencia de ubicación, la conectividad del nodo y la aplicación de contactos cambian de forma independiente, usando roles accesibles y `aria-pressed`. La limitación de instalación se registra en el baseline. Vitest no cubre los Server Components asíncronos de Next.js; esos flujos y la integración completa requieren pruebas E2E, cuya herramienta sigue pendiente de selección. No basta el build para declarar funcionalidad.
7. **Trazabilidad:** cada fase enlaza requisito RF/RNF/CU, pantalla, componente del inventario y evidencia concreta. Documentar pruebas no ejecutadas y escenarios no cubiertos.
8. **Telemetría prudente:** registrar errores/correlaciones que ayuden a diagnosticar sin tokens, teléfonos, coordenadas, contenido de correo o carga privada. La política y herramienta de analítica aún no se han decidido; no instalar una por defecto.

## 8. Criterios de cierre del MVP frontend

- [ ] Pantallas dentro del alcance aprobadas y cubiertas por los S IDs correspondientes; CU-09 continúa fuera de la UI funcional de usuario.
- [ ] Todo acceso a datos propios depende de sesión/autorización del backend; no hay controles que presenten su visibilidad como seguridad.
- [ ] REST carga estado canónico y reanuda tras desconexión; WS está autenticado, no es durable y no sustituye consultas.
- [ ] Ubicación, asociación histórica, estado de contactos, intentos de aviso y eliminaciones presentan exactamente lo que el contrato permite verificar.
- [ ] Fotos, contactos y coordenadas están protegidos también al pedir acceso directo; PII y secretos no aparecen en logs/URLs/materiales.
- [ ] Accesibilidad, responsive, dispositivos e idioma pasan criterios previamente aprobados, no criterios inventados en este plan.
- [ ] Lint/build y pruebas de integración/usuario que se acuerden tienen resultados reproducibles; exclusiones y limitaciones quedan explícitas.
- [ ] Instalación, variables de entorno, despliegue elegido, seguridad y soporte reflejan el modo real de operar; no se afirma notificación infalible, SMS celular desde navegador ni integración ECU 911 real.

## Fuentes del repositorio

- [Arquitectura global](../../../ARCHITECTURE.md): separación Next.js, NestJS, PostgreSQL, Mosquitto y nodos; HTTP/REST + WebSocket frontend y MQTT interno.
- [Instrucciones frontend](../AGENTS.md) y [seguridad](../../../SECURITY.md): backend como autoridad, protección de recursos e información sensible.
- [Requisitos del producto](../../../docs/requisitos-ieee830.md): RF/RNF y límites semestrales.
- [Diseño visual](../design.md), [UI/UX](ui-ux.md) e [inventario de componentes](inventario-componentes-pantallas.md): decisiones visuales, IDs, estados y composición propuesta.
- [Plan backend](../../backend/docs/plan-desarrollo-backend.md) e [inventario de endpoints](../../backend/docs/inventario-endpoints-backend.md): método/path y reglas REST comunes aprobados; DTOs/semánticas por operación y contratos WS aún propuestos.
