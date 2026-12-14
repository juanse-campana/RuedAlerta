# Diseño y políticas del tablero Kanban — RuedAlerta

## 1. Encabezado institucional y estado de auditoría

**Universidad:** Universidad Internacional del Ecuador (UIDE)  
**Escuela:** Ciencias de la Computación  
**Asignatura:** Gestión de Proyectos de TI  
**Docente:** Mgtr. Daniel Patiño  
**Actividad:** TA-2.2.2 — Diseño de tablero Kanban para proyecto de desarrollo  
**Proyecto integrador:** RuedAlerta  
**Fecha de elaboración:** 13 de diciembre de 2026  
**Integrantes reportados por el grupo:** Iván; coordinador/a e integrante (nombre académico por completar); Juan; Ismael. Apellidos y usuarios de cada integrante: pendientes de confirmar.  
**Repositorio:** [github.com/juanse-campana/RuedAlerta](https://github.com/juanse-campana/RuedAlerta)  
**Herramienta utilizada:** Linear. La consigna original solicita GitHub Projects o Taiga; elegir Linear es una desviación que el equipo acepta y que podría no cumplir el criterio del docente.  
**Proyecto Linear:** [Ruedalerta, equipo Focus Dev WS](https://linear.app/juansedev-haus/project/ruedalerta-441aeb109015).  
**URL pública del tablero:** pendiente de verificación; el acceso y la visibilidad pública no se han comprobado.  
**Captura legible del tablero:** incorporada al documento Word de entrega; no demuestra que el tablero sea de acceso público.  
**Captura del commit de GitHub:** pendiente de insertar después de publicar el commit de este archivo.

> **Estado verificado en Linear:** el proyecto contiene 13 issues, RA-01 a RA-13: **8 Backlog** (RA-06 a RA-13), **2 In Progress** (RA-04 y RA-05), **2 In Review** (RA-02 y RA-03) y **1 Done** (RA-01). Todas tienen estimación y etiqueta de módulo y están asignadas a la cuenta autenticada. RA-07 permanece en Backlog, con las etiquetas `blocked` y `events`, debido a los umbrales de detección pendientes. El flujo disponible en Linear es Backlog, Todo, In Progress, In Review, Done, Canceled y Duplicate. Las seis columnas y límites WIP de este documento son políticas de grupo; no están configurados como flujo personalizado ni como límites automáticos de Linear. No se modificaron las políticas WIP.

### Diferencia pendiente sobre el tamaño del grupo

La consigna de la actividad describe modalidades de grupos de 3 y 2 integrantes; el grupo reporta cuatro: Iván, el/la coordinador/a (nombre académico pendiente), Juan e Ismael. Confirmar esta diferencia con el docente antes de cerrar la entrega. La planificación usa el tamaño reportado de cuatro como supuesto, no como validación de la modalidad académica.

## 2. Propósito, alcance y base de las historias

El tablero organizará el trabajo pendiente del proyecto integrador RuedAlerta y hará visibles el flujo, las esperas, los bloqueos y los criterios de aceptación antes de la Inspección de Fase II. El backlog inicial contiene 13 historias trazables a módulos, casos de uso (CU) y requisitos funcionales (RF) del proyecto. Las estimaciones son puntos Fibonacci iniciales para discusión; no son compromisos ni resultados históricos.

Las historias describen trabajo por realizar, no funciones operativas. Según [`ARCHITECTURE.md`](../ARCHITECTURE.md), están inicializados el frontend Next.js, el esqueleto backend NestJS y un esquema Prisma inicial con migraciones. La API de negocio y el broker Mosquitto aún no están implementados. Por ello, ninguna tarjeta presupone que la autenticación de negocio, MQTT, la entrega de avisos o una integración externa ya funcionen. El módem/hardware celular y el proveedor de correo no están seleccionados; tampoco se afirma entrega garantizada de SMS, correo, ubicación o conexión con ECU 911.

### Criterio INVEST aplicado

Las historias se redactan desde el valor para una persona usuaria, con resultados comprobables y estimaciones pequeñas (2–5 puntos). Antes de mover una tarjeta a **Ready**, el grupo validará que sea: **I**ndependiente en lo posible; **N**egociable en la solución; **V**aliosa para el usuario; **E**stimable con la información disponible; **S**mall, acotada a un incremento; y **T**estable mediante criterios observables. Las dependencias inevitables entre nodo, API y frontend deben enlazarse en la tarjeta en vez de ocultarse. Un cambio de alcance o criterio de detección se negocia antes de iniciar; no se presume una decisión técnica aún pendiente.

## 3. Equipo y propuesta de responsabilidades

La documentación del proyecto define responsabilidades por componente, no competencias ni cargos individuales. Semana 6 aborda comunicación y matrices de responsabilidad; por eso, la siguiente distribución es una **propuesta inicial para validación del grupo**, no una asignación confirmada (Patiño, s. f.-a). No se han confirmado habilidades, disponibilidad ni cargos individuales; los liderazgos propuestos no son asignaciones personales verificadas. Los roles funcionales no sustituyen la responsabilidad colectiva de revisar, probar y aceptar el incremento.

| Integrante | Rol funcional propuesto para validar | Límite y colaboración |
|---|---|---|
| **Integrante coordinador (nombre académico por completar)** | Facilitación del flujo Kanban, integración entre módulos, actualización de políticas/documentación y seguimiento de bloqueos. Apoya historias con dependencias entre componentes. | Rol de coordinación propuesto, no una asignación académica confirmada. La decisión técnica y el DoD siguen siendo responsabilidad del grupo. |
| **Iván** | Nodo/firmware y frontera de comunicación nodo↔MQTT, una vez que se definan interfaces y hardware. | El hardware celular no está seleccionado y el broker del proyecto no está operativo; no afirmar SMS ni MQTT en producción. |
| **Juan** | Backend, API y datos, alineado con NestJS, PostgreSQL y Prisma. | El scaffold y esquema inicial existen, pero la API de negocio sigue pendiente de implementación. |
| **Ismael** | Interfaz frontend y apoyo a integración de criterios de aceptación y QA, alineado con el scaffold Next.js. | No se infiere experiencia individual ni se afirma que las pantallas funcionales ya estén implementadas. |

### Propietario funcional propuesto por historia

Esta tabla sirve para discutir cobertura y dependencias. **No equivale a las asignaciones reales de Linear.** En la lectura de vuelta, las 13 issues aparecieron asignadas a la cuenta autenticada. Validar estas propuestas de liderazgo con el grupo antes de redistribuir trabajo.

| Integrante/rol propuesto | Historias con posible liderazgo funcional | Motivo de la propuesta |
|---|---|---|
| Coordinador (nombre pendiente) | RA-11, RA-12 | Historias transversales entre registro de resultados, configuración, nodos y consistencia de datos; requieren coordinación e integración. |
| Iván — nodo/firmware | RA-07, RA-08, RA-09 | Eventos que se originan o clasifican en el nodo; dependen de criterios de detección que todavía deben definirse. |
| Juan — backend/API/datos | RA-01, RA-05, RA-10, RA-13 | Acceso, solicitudes, persistencia/historial y ciclo de vida de datos dentro del límite backend y base de datos. |
| Ismael — frontend/aceptación | RA-02, RA-03, RA-04, RA-06 | Consultas y administración visibles al usuario, y representación comprensible de ubicación ausente o antigua. |

## 4. Arquitectura del flujo, columnas y WIP

El tablero aplica un flujo **pull**: una persona toma una historia de Ready cuando hay capacidad y termina o desbloquea trabajo existente antes de abrir más. Las columnas activas tienen límites explícitos; no se supera un WIP por conveniencia sin registrar una excepción, su motivo y la acción para volver al límite. Ready representa espera de trabajo seleccionable y se incluye en el WIP del flujo completo de Ready a Done, aunque no en el total de trabajo activo.

| Columna | WIP máximo | Justificación | Criterios de entrada | Criterios de salida |
|---|---:|---|---|---|
| **Backlog** | Ilimitado | Reserva priorizada; no es compromiso inmediato ni trabajo iniciado. | Historia trazable a módulo/CU/RF, con objetivo de usuario identificable. | Cumple DoR, dependencias conocidas y prioridad revisada; se mueve a Ready si hay espacio. |
| **Ready** | **2** | Buffer pequeño para proteger el flujo y hacer visible la cola de entrada. | DoR completa, estimación Fibonacci, criterios verificables, propuesta de responsable y dependencias resueltas o explicitadas. | Una persona la toma solo si In Progress tiene cupo; pasa a In Progress. |
| **In Progress** | **2** | Permite hasta dos historias en implementación para el grupo reportado de cuatro, reduciendo multitarea. | Responsable funcional validado por el grupo, alcance entendido, criterios de aceptación disponibles y WIP libre. | Implementación terminada, evidencia de pruebas pertinente y cambio listo para revisión; pasa a Code Review. |
| **Code Review** | **1** | Una revisión en curso facilita atender comentarios antes de acumular cambios por revisar. | Cambio/PR enlazado, descripción de alcance y pruebas, autor distinto del revisor cuando sea posible. | Revisión aprobada y observaciones resueltas; pasa a Testing QA. Si requiere cambios, vuelve a In Progress y se libera el cupo de revisión. |
| **Testing QA** | **1** | Un elemento de QA en curso mantiene explícito el paso de aceptación y evita una cola oculta de verificación. | Code Review aprobada; criterios y pasos de prueba disponibles; ambiente/datos de prueba identificados cuando apliquen. | Criterios verificados con evidencia y DoD satisfecha; pasa a Done. Si falla, vuelve a In Progress con defecto y resultado reproducible. |
| **Done** | Ilimitado | Archivo de trabajo aceptado; no representa capacidad en proceso. | Cumple DoD y los criterios de aceptación; evidencia enlazada a tarjeta o PR. | No se reabre silenciosamente: nuevo alcance o defecto genera trabajo trazable en Backlog. |

**Límites resultantes:** WIP activo máximo = In Progress 2 + Code Review 1 + Testing QA 1 = **4**. WIP máximo en el recorrido completo Ready→Done, antes de la columna Done = Ready 2 + WIP activo 4 = **6**. Backlog y Done no cuentan. Son topes de diseño propuestos, no valores configurados ni promedios medidos. La adecuación se revisará con el equipo y con datos reales luego de poblar el tablero.

### Definition of Ready (DoR)

Una tarjeta puede entrar en Ready únicamente si:

1. Expresa actor, necesidad y valor de usuario; tiene ID único (RA-01 a RA-13) y etiqueta de módulo.
2. Enlaza la trazabilidad disponible (CU/RF) y contiene criterios de aceptación observables, sin criterios de detección aún no acordados presentados como decisiones cerradas.
3. Tiene estimación discutida (máximo sugerido 5 puntos) y tamaño que permite terminarla en un incremento razonable.
4. Identifica dependencias, riesgos, datos/permisos afectados y una persona responsable propuesta para validar con el grupo.
5. No tiene una decisión bloqueante para iniciar. Si hay una, queda en Backlog con etiqueta **blocked**, razón, persona que puede resolverla y siguiente acción.

### Definition of Done (DoD)

Una tarjeta solo llega a Done cuando todos sus criterios de aceptación se verifican y se adjunta evidencia; la revisión de código está aprobada cuando hay código; se ejecutan las pruebas pertinentes y se registra cualquier prueba no ejecutada; se preservan autorización, privacidad y seguridad de datos; y se actualiza la documentación afectada. La DoD significa que el incremento cumple el alcance acordado, no que un canal externo entregó un aviso, que una ubicación siempre esté disponible ni que exista integración operativa con ECU 911.

### Política de bloqueo y colaboración

Al bloquear una tarjeta, añadir etiqueta visible **blocked** y un comentario con (a) impedimento concreto, (b) decisión/ayuda necesaria, (c) siguiente paso, (d) quién facilita su resolución y (e) fecha de revisión. El color por sí solo no basta. Una tarjeta bloqueada en una columna activa continúa contando contra el WIP; no se mueve a Done ni se oculta para eludir el límite. Revisar bloqueos en la sincronización del grupo y acordar escalamiento si persisten. En Linear, **RA-07** está realmente en Backlog y tiene las etiquetas `blocked` y `events`; el bloqueo registrado corresponde a umbrales de detección pendientes. Esta evidencia no significa que el flujo personalizado o los límites WIP estén configurados.

## 5. Backlog inicial: historias de usuario

Los 13 IDs corresponden a issues verificadas en el proyecto Linear. La lectura de vuelta confirmó las estimaciones, etiquetas de módulo y asignación a la cuenta autenticada. Sus estados vigentes se muestran en la última columna; RA-07 permanece bloqueada en Backlog por umbrales de detección pendientes y tiene las etiquetas `blocked` y `events`.

| ID e historia | Módulo · trazabilidad | Est. | Criterios de aceptación verificables | Liderazgo funcional propuesto | Estado verificado en Linear |
|---|---|---:|---|---|
| **RA-01 — Acceso a cuenta verificada.** Como persona usuaria, quiero crear mi cuenta, iniciar sesión y recuperar el acceso para utilizar los recursos autorizados. | `auth` · CU-01, RF-01 | 5 | El correo se verifica antes de habilitar el acceso; credenciales inválidas se rechazan; la respuesta de recuperación no revela si la cuenta existe. Proveedor y mecanismo concreto quedan sujetos al diseño. | Juan — backend/API/datos | **Done** |
| **RA-02 — Consultar mis nodos.** Como persona usuaria, quiero ver mis nodos y el último estado conocido para saber qué recursos puedo administrar. | `nodes` · CU-02, RF-02, RF-03, RF-16, RF-20 | 3 | Solo aparecen nodos autorizados; una consulta cruzada se rechaza; falta de señal o estado desconocido no se muestra como conectado. | Ismael — frontend/aceptación | **In Review** |
| **RA-03 — Administrar mis vehículos.** Como persona usuaria, quiero registrar y actualizar vehículos para organizar los nodos asociados. | `vehicles` · CU-10, RF-24, RF-25 | 3 | Alias y tipo cumplen las reglas acordadas; placa, marca y modelo se validan según decisiones aprobadas; una placa activa duplicada se rechaza cuando aplique la regla acordada. | Ismael — frontend/aceptación | **In Review** |
| **RA-04 — Configurar contactos por nodo.** Como persona usuaria, quiero asociar mis contactos a un nodo para definir a quién se intentaría avisar. | `contacts` · CU-03, RF-04, RF-29, RF-32 | 5 | Solo se asignan contactos del propietario autorizado; una lista vacía se indica claramente; se distingue configuración guardada de configuración confirmada como aplicada al nodo. No implica entrega de mensajes. | Ismael — frontend/aceptación | **In Progress** |
| **RA-05 — Solicitar ubicación.** Como persona usuaria autorizada, quiero pedir la ubicación de un nodo para consultar la respuesta disponible. | `location` · CU-04, RF-05, RF-21 | 3 | La solicitud se registra con `requestId`; respuesta y solicitud se correlacionan; se deniega el acceso a un nodo ajeno; timeout/estados exactos deben quedar definidos antes de implementar el contrato. | Juan — backend/API/datos | **In Progress** |
| **RA-06 — Distinguir ubicación ausente o antigua.** Como persona usuaria, quiero reconocer una ubicación no disponible o antigua para no confundirla con la actual. | `location` · CU-04, CU-07, RF-06, RF-11 | 2 | La ausencia se comunica explícitamente; una coordenada antigua incluye su instante conocido y no se etiqueta como actual; no se inventan coordenadas ni tiempos. | Ismael — frontend/aceptación | **Backlog** |
| **RA-07 — Revisar movimiento no autorizado.** Como persona usuaria, quiero revisar el evento de movimiento detectado por mi nodo. | `events` · CU-05, RF-07, RF-15, RF-18, RF-19 | 5 | Tras acordar el criterio de detección, cada evento conserva un ID estable; un reenvío no duplica el registro; vibración definida como no incidente no genera alerta. El bloqueo registrado corresponde a umbrales RF-07/RF-15 pendientes de decisión antes de Ready; etiquetas reales `blocked` y `events`. | Iván — nodo/firmware | **Backlog** (bloqueada) |
| **RA-08 — Revisar un impacto.** Como persona usuaria, quiero consultar los impactos clasificados por el nodo. | `events` · CU-06, RF-08, RF-18, RF-19 | 3 | Con el criterio de detección acordado, se registra el tipo impacto con ID estable; un reenvío no duplica el evento; no se inventan hora ni ubicación ausentes. | Iván — nodo/firmware | **Backlog** |
| **RA-09 — Revisar una caída.** Como persona usuaria, quiero consultar las caídas clasificadas por el nodo. | `events` · CU-06, RF-09, RF-18, RF-19 | 3 | Con el criterio de detección acordado, se registra el tipo caída con ID estable; un reenvío no duplica el evento; no se inventan hora ni ubicación ausentes. | Iván — nodo/firmware | **Backlog** |
| **RA-10 — Consultar historial de eventos.** Como persona usuaria, quiero revisar los eventos de mis nodos junto con el contexto conocido. | `events` · CU-08, RF-13, RF-22 | 3 | Solo aparecen eventos autorizados; hora de ocurrencia y recepción se distinguen; se conserva el vehículo asociado cuando ocurrió el evento, si ese dato existe. | Juan — backend/API/datos | **Backlog** |
| **RA-11 — Consultar resultados conocidos de avisos.** Como persona usuaria, quiero ver qué intentos de aviso constan para entender el resultado conocido. | `notifications` · CU-07, RF-10, RF-12 | 3 | Se muestra canal y resultado conocido; “intentado” no equivale a “entregado”; el SMS simulado por Wi-Fi, si se usa como prueba, se identifica como simulación. No afirma operación del proveedor ni entrega. | Coordinador — integración/documentación | **Backlog** |
| **RA-12 — Reasignar un nodo con confirmación.** Como persona usuaria, quiero cambiar el vehículo asociado a un nodo sin alterar su historial. | `nodes` · CU-10, RF-17 | 5 | La asignación anterior sigue vigente hasta el ACK de la revisión exacta; sin ACK no se confirma el cambio; un evento tardío conserva su atribución histórica. Requiere integración entre backend y nodo. | Coordinador — integración; colaboración backend/nodo | **Backlog** |
| **RA-13 — Eliminar mis registros.** Como persona usuaria, quiero eliminar mis eventos o solicitudes para controlar mi historial. | `lifecycle` · CU-11, RF-27, RF-33 | 3 | Se verifica propiedad; al borrar un evento se borran sus intentos relacionados y se conserva la marca mínima anti-reenvío requerida; las solicitudes se conservan hasta que el usuario las elimine. | Juan — backend/API/datos | **Backlog** |

**Estimación:** puntos Fibonacci iniciales (2, 3, 5), revisables por el grupo. **Etiqueta sugerida:** valor de la celda `Módulo` (por ejemplo, `auth`, `nodes`, `events`); además utilizar etiquetas `blocked` y `needs-review` cuando corresponda. **Liderazgo:** la columna expresa una propuesta funcional; validar nombre académico, disponibilidad y responsabilidades con el grupo. La asignación real inicial de las 13 issues en Linear es a la cuenta autenticada.

## 6. Cálculo proyectado con la Ley de Little

La Ley de Little relaciona el WIP promedio, el throughput y el tiempo de ciclo: **Lead Time = WIP / Throughput**. Para esta proyección, el recorrido se mide desde que una historia entra en **Ready** hasta que llega a **Done**. Se usa el mismo límite de WIP del recorrido para el escenario y throughput expresado en tarjetas terminadas por semana.

- **WIP del escenario:** 6 historias (Ready 2 + In Progress 2 + Code Review 1 + Testing QA 1). Es el máximo de diseño del recorrido, usado aquí como WIP del escenario; **no** es un promedio medido.
- **Throughput supuesto:** 4 historias terminadas por semana, valor nominal utilizado por el simulador de Semana 7 para la proyección del grupo reportado de cuatro. No es throughput observado del equipo, ni promesa de entrega, ni dato histórico.
- **Cálculo:** `Lead Time = 6 historias / (4 historias por semana) = 1,5 semanas`.
- **Conversión:** `1,5 × 7 = 10,5 días calendario`.

**Resultado:** en este escenario de planificación a WIP máximo, una historia tardaría **1,5 semanas (10,5 días calendario)** de Ready a Done. La interpretación se limita a la simulación; no se usa como compromiso. Cuando haya un periodo de operación suficiente, se reemplazará WIP por el promedio observado y throughput por las historias realmente terminadas en ese mismo periodo, conservando unidades comparables.

## 7. Dictamen de cierre

Oza et al. (2013) reportan un estudio de un equipo de pagos móviles observado durante seis iteraciones en siete semanas. En ese contexto, Kanban ayudó a la coordinación inicial y a visibilizar tareas faltantes; el efecto no se mantuvo de la misma manera después de que el equipo estableció una buena relación de trabajo. Para RuedAlerta, el beneficio esperado rumbo a la Inspección de Fase II no es “trabajar más rápido” por usar columnas: es que las seis etapas hagan visible si una historia está lista, en implementación, esperando revisión, en QA o bloqueada. El límite de 1 tarjeta en revisión y 1 en QA ayuda a que el equipo atienda esas esperas en vez de iniciar indefinidamente nuevas tareas; la etiqueta y razón de RA-07 vuelven una decisión pendiente discutible y verificable. Esta propuesta mejora la conversación y la inspección del flujo, pero el efecto debe comprobarse con el tablero en vivo y métricas reales, no inferirse de una captura o de cifras simuladas.

## 8. Evidencias pendientes para completar la entrega

- [ ] Confirmar con el docente la discrepancia entre la modalidad indicada en la consigna (grupos de 3 y 2) y el equipo reportado de cuatro.
- [ ] Completar el nombre académico del/de la coordinador/a, apellidos y usuarios de los integrantes, solo después de validarlos.
- [ ] Validar con el grupo la propuesta de roles, criterios de detección de RA-07, responsables y estimaciones.
- [ ] Verificar si el proyecto Linear abre para la persona evaluadora y confirmar su visibilidad pública. Añadir la URL pública real solo después de comprobarla; no se debe confundir con el enlace al proyecto de trabajo. La captura del tablero ya está incorporada al documento Word, pero no confirma acceso público.
- [x] Incorporar al documento Word una captura legible del tablero con los estados actuales.
- [ ] Publicar el commit de este documento en GitHub e insertar después una captura verificable de ese commit; la captura sigue pendiente.
- [ ] Considerar con el docente que Linear se aparta de las opciones mencionadas originalmente en la consigna (GitHub Projects o Taiga).
- [ ] Recalcular Little cuando haya capacidad y throughput observados; conservar la proyección actual claramente identificada como simulación.

## Referencias (APA 7.ª edición)

Little, J. D. C. (1961). A proof for the queuing formula: L = λW. *Operations Research, 9*(3), 383–387. https://doi.org/10.1287/opre.9.3.383

Oza, N., Fagerholm, F., & Münch, J. (2013). How does Kanban impact communication and collaboration in software engineering teams? En *2013 6th International Workshop on Cooperative and Human Aspects of Software Engineering (CHASE)* (pp. 125–128). IEEE. https://doi.org/10.1109/CHASE.2013.6614747

Patiño, D. (s. f.-a). *Semana 6: Gestión de recursos y comunicaciones* [Material de clase]. Universidad Internacional del Ecuador.

Patiño, D. (s. f.-b). *Semana 7: Estrategias de desarrollo, Scrum y Kanban* [Material de clase]. Universidad Internacional del Ecuador.
