# Inventario de componentes por pantalla de RuedAlerta

Esta propuesta describe **qué componentes usa cada pantalla** y cuáles pueden reutilizarse. Conserva los IDs `S-01` a `S-12` del [inventario funcional](ui-ux.md#5-inventario-de-pantallas) y usa los criterios visuales de [design.md](../design.md). No define rutas, APIs ni un compromiso de implementar cada fila del catálogo como un archivo independiente.

**Estado actual.** La [página raíz](../src/app/page.tsx) muestra la base de marca y no es el Inicio autenticado `S-02`. El [`Toaster` global](../src/components/ui/sonner.tsx) está [montado en el layout](../src/app/layout.tsx), sin usos conectados a flujos del producto. `C-02` ya cuenta con el botón compartido [`Button`](../src/components/ui/button.tsx), `C-03` con [`TextField`](../src/components/ui/text-field.tsx) para controles `<input>`, `C-04` con [`StatusIndicator`](../src/components/ui/status-indicator.tsx), `C-05` con [`ContentState`](../src/components/ui/content-state.tsx) y `C-07` con [`InlineMessage`](../src/components/ui/inline-message.tsx); Button, StatusIndicator e InlineMessage se usan en el piloto S-04. `ContentState` todavía no se usa en pantallas y presenta el título, la descripción y, de forma opcional, un icono o una acción con un tono visual elegido por quien lo invoca; no infiere estados de dominio ni concede acceso o impone anuncios accesibles. `TextField` todavía no cubre controles `select` ni validación de negocio y no reemplaza la validación del backend. `InlineMessage` presenta contenido visible con un tono tipado sin inferir significado de dominio ni imponer anuncios accesibles; cada llamada define esa semántica. El botón cubre acciones, mientras la navegación continúa usando enlaces semánticos; el resto del catálogo corresponde a la composición funcional propuesta.

## 1. Catálogo compartido

Los nombres son identificadores de diseño, no nombres definitivos de código. Un componente de dominio puede componer estos elementos sin moverles permisos, datos sensibles ni lógica de negocio.

| ID | Nombre | Responsabilidad y variantes iniciales |
|---|---|---|
| `C-01` | **Encabezado de vista** | Título, contexto actual y región de acciones. Mantiene visible el vehículo o nodo cuando la acción lo requiere. |
| `C-02` | **Botón y enlace** | Botón para actuar, enlace para navegar. Variantes primaria, secundaria y destructiva; foco, deshabilitado y procesamiento cuando correspondan. |
| `C-03` | **Campo de formulario** | [`TextField`](../src/components/ui/text-field.tsx) proporciona etiqueta visible, control `<input>`, ayuda y estados requerido/error asociados. Los controles `select` y la validación de negocio quedan pendientes; no reemplaza la validación del backend. |
| `C-04` | **Indicador de estado** | Texto visible, señal visual complementaria y, cuando exista, referencia temporal. La vista de dominio le da significado; el indicador no lo deduce. |
| `C-05` | **Estado de contenido** | [`ContentState`](../src/components/ui/content-state.tsx) presenta título y descripción explícitos, con icono y acción opcionales, y tonos visuales (`neutral`, `info`, `warning`, `error`). El llamador define el contenido para espera inicial, vacío, error, datos parciales o falta de acceso; el componente no infiere significado de dominio ni concede permisos. Puede ofrecer un siguiente paso seguro y no impone rol ni anuncio accesible. |
| `C-06` | **Lista adaptable** | Presentación de colecciones como lista o tabla según densidad y ancho; preserva el contexto y la acción esencial de cada elemento. |
| `C-07` | **Mensaje contextual** | [`InlineMessage`](../src/components/ui/inline-message.tsx) presenta contenido visible con tono tipado (`neutral`, `info`, `warning` o `error`) junto a una sección o acción. Permanece visible mientras la información sea necesaria; la vista de dominio decide si requiere `aria-live` o un rol semántico. |
| `C-08` | **Confirmación destructiva** | Muestra acción, recurso y consecuencia antes de confirmar. Maneja foco y cancelación; no comunica éxito por el hecho de confirmar. |
| `C-09` | **Aviso temporal (`Toaster`)** | Montado globalmente y usado de forma demostrativa en el piloto S-04; el ejemplo no representa un evento ni confirma entrega. No reemplaza `C-07`, los estados persistentes ni una confirmación externa. |
| `C-10` | **Selector de contexto** | Identifica y permite elegir el recurso de trabajo autorizado —por ejemplo, nodo o vehículo— cuando no viene fijado por el flujo. |
| `C-11` | **Aviso de actualizaciones en vivo** | Informa si la interfaz no recibe cambios en vivo o está recuperándolos. No representa la conectividad de un nodo. |

## 2. Catálogo por dominio

| Área | ID | Nombre | Qué presenta o permite |
|---|---|---|---|
| Acceso | `AC-01` | **Formulario de acceso** | Registro, inicio de sesión o recuperación según el paso; validación y estado de envío. |
| Acceso | `AC-02` | **Estado de verificación** | Instrucción de correo pendiente o resultado conocido, sin revelar si existe una cuenta ajena. |
| Inicio | `IN-01` | **Resumen de inicio** | Agrupa accesos y datos autorizados de vehículos y eventos recientes. Indicadores y alcance definitivo pendientes; no presupone un endpoint agregado. |
| Vehículos y nodos | `VE-01` | **Lista de vehículos** | Alias, tipo, asociación conocida y acceso al detalle. Usa la presentación adaptable del catálogo compartido. |
| Vehículos y nodos | `VE-02` | **Ficha de vehículo** | Identifica el vehículo, muestra datos disponibles y reúne las secciones de nodo, ubicación, contactos y eventos relacionados. |
| Vehículos y nodos | `VE-03` | **Estado del nodo** | Conectividad conocida y última comunicación disponible. Distingue desconexión, estado desconocido y ausencia de un nodo vinculado. |
| Vehículos y nodos | `VE-04` | **Formulario de vehículo** | Alias, tipo y datos opcionales; selección o creación de entradas de marca/modelo cuando el flujo lo permita. |
| Vehículos y nodos | `VE-05` | **Galería privada** | Carga, orden, elección de foto principal y eliminación. Cubre fallos de carga, límites vigentes y sustitución de la principal según el requisito. |
| Vehículos y nodos | `VE-06` | **Flujo de vinculación y reasignación** | Paso contextual que muestra iniciación, bloqueo por falta de sincronización confirmada y resultado permitido. Depende del procedimiento backend. |
| Contactos | `CO-01` | **Lista de contactos** | Contactos propios, acciones y estado vacío. Permite reutilizar un contacto en varios nodos sin duplicar los datos. |
| Contactos | `CO-02` | **Formulario de contacto** | Edición con campos y validaciones documentados; presenta duplicados o errores informados sin revelar datos ajenos. |
| Contactos | `CO-03` | **Asignación de contactos por nodo** | Identifica el nodo, muestra la selección y advierte si no se asigna ningún destinatario. Puede aparecer en modo consulta dentro del detalle de vehículo. |
| Contactos | `CO-04` | **Sincronización de contactos** | Distingue cambios guardados en el sistema y lista aplicada por el nodo; comunica el efecto de conservar una lista anterior sin conexión. |
| Eventos | `EV-01` | **Historial de eventos** | Colección autorizada, acceso al detalle y acciones permitidas. Filtros y paginación no se asumen resueltos. |
| Eventos | `EV-02` | **Resumen del evento** | Tipo de evento, vehículo asociado al ocurrir, nodo y momentos conocidos. Separa ocurrencia confiable de recepción. |
| Eventos | `EV-03` | **Intentos de aviso** | Resultados conocidos por intento y canal; distingue falta de confirmación, simulación y entrega respaldada por evidencia. |
| Ubicación | `LO-01` | **Solicitud de ubicación** | Acción vinculada al nodo seleccionado y estado de la solicitud. No implica una respuesta disponible ni actual. |
| Ubicación | `LO-02` | **Resultado de ubicación** | Coordenadas autorizadas cuando existan y momento de obtención; distingue actualidad, antigüedad y ausencia. No depende de un mapa. |
| Ubicación | `LO-03` | **Historial de solicitudes de ubicación** | Solicitudes propias con sus estados y respuestas asociadas, más las acciones de consulta o eliminación autorizadas. |
| Cuenta | `CP-01` | **Formulario de perfil** | Presenta y edita los campos que permita el flujo; queda pendiente qué cambios requieren reverificación. |
| Cuenta | `CP-02` | **Acciones de cuenta** | Cierre de sesión y acceso a la solicitud de eliminación con confirmación explícita. |
| Cuenta | `CP-03` | **Estado de eliminación de cuenta** | Distingue inicio, espera y resultado confirmado que el backend permita consultar. No implica revocación inmediata del acceso ya emitido. |

## 3. Composición por pantalla

Cada fila indica **componentes compartidos**, **componentes del dominio** y **qué comprobar** al diseñar esa vista. Los nombres e IDs de pantalla se mantienen en UI/UX. Un ID puede representar una pantalla, un paso o un patrón; no implica una URL propia.

| ID y pantalla | Compartidos | De dominio | Estados y dependencias que deben verse |
|---|---|---|---|
| S-01 · Acceso | `C-01`, `C-02`, `C-03`, `C-07` | `AC-01`, `AC-02` | Registro, inicio, recuperación y verificación. Distinguir espera, errores por campo, credenciales inválidas y correo por verificar según el contrato. |
| S-02 · Inicio / resumen | `C-01`, `C-02`, `C-05`, `C-11` | `IN-01`; incorporar `VE-03` o `EV-02` solo si el resumen autorizado incluye esos datos. | Primera cuenta sin recursos, sin eventos, error de consulta y avisos en vivo no disponibles. Contenido del resumen pendiente. |
| S-03 · Vehículos y nodos (lista) | `C-01`, `C-02`, `C-04`, `C-05`, `C-06` | `VE-01`, `VE-03`; `VE-06` si se habilita la entrada desde esta lista. | Sin vehículos, vehículo sin nodo, estado del nodo desconocido y nodo desconectado. No confundir error de consulta con ausencia. |
| S-04 · Detalle de vehículo/nodo | `C-01`, `C-02`, `C-04`, `C-05`, `C-07`, `C-11` | `VE-02`, `VE-03`, `LO-01`, `LO-02`, `CO-03`, `CO-04`, `EV-01`; `VE-06` cuando se habilite. | Mostrar contexto y última comunicación conocida. Diferenciar ubicación actual, antigua y no disponible; contactos guardados y aplicados; explicar bloqueo de reasignación sin confirmación. |
| S-05 · Crear/editar vehículo | `C-01`, `C-02`, `C-03`, `C-07`, `C-08` | `VE-04`, `VE-05` | Validación por campo, resultado de guardado y de carga por separado, fallo de archivo y foto principal. Las fotos son privadas también por acceso directo. |
| S-06 · Vinculación y reasignación de nodo | `C-01`, `C-02`, `C-05`, `C-07`, `C-10` | `VE-06`, `VE-03` | Paso contextual de S-03/S-04, no sección obligatoria. Sin procedimiento no se habilita; indicar espera, rechazo o sincronización/confirmación pendiente sin simular finalización. |
| S-07 · Contactos de emergencia y asignación | `C-01`, `C-02`, `C-03`, `C-04`, `C-05`, `C-06`, `C-07`, `C-08`, `C-10` | `CO-01`, `CO-02`, `CO-03`, `CO-04` | Vacío, duplicado, guardado fallido y guardado pendiente de aplicación por nodo. Advertir si el nodo puede usar una lista anterior. |
| S-08 · Historial de eventos | `C-01`, `C-02`, `C-05`, `C-06`, `C-08`, `C-10`, `C-11` | `EV-01`, `EV-02` | Consulta, sin registros y error. Conservar el vehículo histórico y separar horas de ocurrencia y recepción. Filtros y paginación pendientes. |
| S-09 · Detalle de evento e intentos | `C-01`, `C-02`, `C-04`, `C-05`, `C-07` | `EV-02`, `EV-03`, `LO-02` | Puede ser panel o vista propia. Separar registro persistido, intento de aviso y entrega confirmada; indicar simulación y datos ausentes. |
| S-10 · Ubicación y solicitudes | `C-01`, `C-02`, `C-04`, `C-05`, `C-06`, `C-07`, `C-08`, `C-10`, `C-11` | `LO-01`, `LO-02`, `LO-03` | Solicitud pendiente y resultado, coordenadas antiguas o ausentes, error y expiración solo si se definen. No presentar datos antiguos como actuales. |
| S-11 · Cuenta y privacidad | `C-01`, `C-02`, `C-03`, `C-07`, `C-08` | `CP-01`, `CP-02`, `CP-03` | Edición de perfil, cierre y eliminación. Diferenciar eliminación solicitada, pendiente de revocación y confirmada, y no mostrar datos cuando la sesión no esté autorizada. |
| S-12 · Confirmaciones y errores contextuales | `C-02`, `C-03`, `C-05`, `C-07`, `C-08`, `C-09` | El componente de la acción activa aporta recurso, consecuencia y resultado. | Patrón transversal, no ruta. Confirmar antes de borrar; mantener errores accionables junto al contexto y usar el aviso temporal solo como apoyo. |

## 4. Reglas de composición y revisión

- **Conectividad:** `C-11` habla de la recepción de actualizaciones en la interfaz; `VE-03`, del estado conocido del nodo. Si vuelven los avisos en vivo, se recupera el estado canónico por REST. Ni el estado de red ni WebSocket demuestran que se haya entregado un aviso.
- **Ubicación y eventos:** `LO-02` solo presenta como actuales las coordenadas que cumplan la política de vigencia, aún pendiente. `EV-02` representa lo registrado; `EV-03`, el resultado conocido del aviso. En la demo semestral, el SMS se muestra únicamente como simulación por Wi-Fi, sin presentar el envío celular ni la integración con ECU 911 como operativos.
- **Acciones y privacidad:** la selección o la visibilidad de un control no concede permisos. Fotos, contactos y coordenadas se muestran solo en contextos autorizados. No incluirlos en avisos temporales, vistas previas públicas ni registros de diagnóstico.
- **Reutilización:** comenzar con componentes del dominio y promover a compartidos cuando coincidan intención, variantes y accesibilidad en más de un uso real. La duplicación visual por sí sola no justifica una abstracción; por ejemplo, sincronización de contactos y eliminación de cuenta comparten el indicador, no sus estados de negocio.
- **Accesibilidad:** usar texto además de color para estados; preservar foco y etiquetas al confirmar o corregir; comprobar teclado y anchos estrechos. Para variantes y estilos, seguir [design.md](../design.md), no repetir tokens en el inventario.

**Corte piloto propuesto: S-04.** Diseñar primero `VE-02` con `VE-03` y `LO-02`, usando el encabezado y el estado contextual compartidos. Verificar una vista con dato actual, otra con ubicación antigua y otra sin ubicación; variar el estado del nodo independientemente. Después, contrastar el resultado con S-03 y S-10 para confirmar qué se reutiliza de verdad.

## Fuentes

- [Inventario funcional de pantallas](ui-ux.md#5-inventario-de-pantallas): propósito, casos de uso y trazabilidad por ID.
- [Diseño del frontend](../design.md): criterios visuales, familias de componentes y estados de presentación.
- [Arquitectura](../../../ARCHITECTURE.md) y [seguridad](../../../SECURITY.md): límites del frontend, autorización y fuente canónica de la información.
