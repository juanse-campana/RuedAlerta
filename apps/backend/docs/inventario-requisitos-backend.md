# Inventario de requisitos del backend de RuedAlerta

**Estado:** inventario derivado de la documentación del proyecto. Distingue requisitos documentados de propuestas de diseño; no acredita que el backend esté implementado o validado. Los identificadores `BE-F`, `BE-NF` y `BE-I` organizan este inventario y **no sustituyen** los IDs de la ERS.

## 1. Propósito y límites

Este inventario define responsabilidades del backend NestJS/TypeScript en la arquitectura inicial: aplicación monolítica, un broker Mosquitto, PostgreSQL y un frontend Next.js. El frontend consume una API cuyo protocolo/contrato sigue pendiente. El nodo se comunica con el backend a través de MQTT y Mosquitto. El backend valida autorización y persiste datos de aplicación; no se plantea una conexión directa broker–PostgreSQL.

```mermaid
flowchart LR
  U[Usuario] -->|HTTP API; WebSocket propuesto para avisos| F[Frontend]
  F --> B[Backend NestJS]
  N[Nodo ESP32] <-->|MQTT| M[Mosquitto]
  M <-->|MQTT| B
  B -->|transacción| DB[(PostgreSQL)]
  B --> E[Correo externo]
  B --> S[Almacenamiento privado de fotos]
```

**Límites:** detección física de eventos e intento SMS corresponden al nodo; MQTT transporta mensajes, pero no prueba que PostgreSQL haya guardado un evento. Para la demo semestral, SMS se simula sobre Wi-Fi: no presentarlo como SMS celular real ni integración operativa con ECU 911. No se contempla un rol de administrador de producto ni un panel administrativo.

### Convención de estado

- **Documentado/confirmado:** requisito o límite presente en documentación vigente; no significa implementado.
- **Propuesta técnica:** descomposición o verificación sugerida; requiere aceptación antes de convertirse en contrato.
- **Pendiente:** decisión o parámetro aún no cerrado.

## 2. Actores y autorización

| Actor | Interacción | Regla |
|---|---|---|
| Usuario autenticado | Gestiona sus vehículos, nodos, contactos y registros; solicita ubicación y eliminación. | El backend verifica propiedad y autorización para cada recurso/operación. No se comparten nodos inicialmente. |
| Usuario no autenticado | Registro, verificación, inicio de sesión y recuperación. | No obtiene acceso protegido hasta cumplir las condiciones de cuenta. |
| Nodo | Publica eventos/resultados y recibe solicitudes, confirmaciones y configuración mediante MQTT. | Identidad y credenciales propias revocables, permisos mínimos por tema; detalles pendientes. |
| Operador de instalación | Despliega y opera la instalación. | Actor operativo, no administrador funcional. CU-09 no justifica API para administrar usuarios. |
| Contacto / ECU 911 | Destinatarios de intentos de aviso. | No son usuarios de la aplicación; ECU 911 es condicional y no se asume integración real. |

El modelo lógico se detalla en [diseño PostgreSQL](../../../docs/diseno-base-datos.md) y [diagrama ER](../../../docs/diagrama-entidad-relacion.md); no son migraciones ni esquema implementado.

## 3. Requisitos funcionales

| ID inventario | Estado | Requisito/responsabilidad del backend | Trazabilidad | Comprobación propuesta |
|---|---|---|---|---|
| BE-F-01 | Documentado; detalles pendientes | Gestionar registro, verificación por correo, inicio de sesión y recuperación; usar JWT de acceso, token de renovación y registro persistente por sesión. No guardar contraseñas en texto plano. | CU-01, CU-12; RF-01, RF-23, RF-34; RNF-04 | Probar registro, cuenta no verificada, verificación, login, renovación, recuperación y revocación de sesión. Proveedor, expiración, protección/rotación del refresh y revocación de JWT emitidos están pendientes. |
| BE-F-02 | Documentado/confirmado | Aislar datos por propietario: un usuario puede tener varios nodos, no compartirlos en el MVP y no hay rol admin funcional. | CU-02–CU-04, CU-08, CU-10–CU-12; RF-03, RF-16; RNF-04/05 | Con usuarios A/B, intentar leer, modificar, descargar foto, pedir ubicación y borrar recursos de B desde A; denegar sin filtrar datos. Revalidar en cada operación. |
| BE-F-03 | Función documentada; procedimiento pendiente | Gestionar identidades de nodos y periodos de asociación con usuario; impedir dos propietarios simultáneos. Distinguir nodo, credenciales y vehículo. | CU-02, CU-10, CU-12; RF-02, RF-16, RF-17 | Vincular dos nodos a un usuario; impedir doble propietario activo. Aprovisionamiento, prueba de posesión y transferencia están pendientes. |
| BE-F-04 | Documentado | Gestionar vehículos, placas opcionales, catálogo compartido de marcas/modelos y asociaciones; preservar el contexto histórico al retirar o reasignar. | CU-10; RF-17, RF-24, RF-25 | Probar unicidad de placa entre activos, reutilización tras retiro, modelo–marca y restricciones de entradas usadas por terceros. Barrera de reasignación segura pendiente. |
| BE-F-05 | Documentado; mecanismo externo pendiente | Gestionar hasta diez fotos privadas JPEG/PNG por vehículo, máximo 10 MB cada una, principal y promoción de la más antigua restante al borrar la principal. Guardar referencia/metadatos, no bytes de imagen en PostgreSQL. | CU-10; RF-26; RNF-05 | Probar límites, formato, elección/promoción y acceso no autorizado. Proveedor, unidad exacta de MB, mecanismo de carga/acceso y compensación ante fallos están pendientes. |
| BE-F-06 | Documentado; protocolo pendiente | Gestionar contactos propios y selección por nodo. Un contacto puede asignarse a varios nodos; un nodo puede quedar sin contactos. Informar sincronización pendiente/aplicada; un nodo offline conserva su última lista. | CU-03; RF-04, RF-28, RF-29, RF-32; IE-02 | Probar propiedad, obligatorios, duplicados por usuario, lista vacía y asignación reutilizada. Desconectar nodo y comprobar que el estado solo cambia a aplicado tras confirmación. |
| BE-F-07 | Documentado | Recibir/registrar los tres tipos de evento (movimiento no autorizado, impacto, caída), sin ejecutar detección de sensores en el servidor. Registrar ID estable, tipo, nodo, hora de recepción y hora/ubicación de ocurrencia solo si se conocen con fiabilidad. | CU-05–CU-06; RF-07–RF-09, RF-15, RF-22, RF-35; IE-02 | Probar eventos con y sin hora/ubicación; no inventar valores. Con señales inocuas definidas no debe generarse alerta; la clasificación/umbral corresponde al nodo y sigue pendiente. |
| BE-F-08 | Documentado | Procesar eventos idempotentemente por identidad de registro/nodo + UUID estable. Publicar ACK de aplicación solo después del commit PostgreSQL; repetir ACK si se reenvía un evento ya persistido, sin duplicar registro ni efectos. | CU-05–CU-06; RF-18, RF-19, RF-35; RN-02–RN-06; RNF-06 | Perder ACK y reenviar el mismo ID: un evento lógico y ACK repetible. Con broker accesible y BD no disponible, no confirmar persistencia. PUBACK no equivale a commit. |
| BE-F-09 | Documentado; estados pendientes | Autorizar solicitudes de ubicación de nodos propios; registrar solicitud independiente con ID/estado, enviarla al nodo por MQTT y correlacionar respuesta. No mostrar posición antigua como actual. | CU-04, CU-11; RF-05, RF-06, RF-21, RF-33; IE-01/02 | Probar autorizado/no autorizado, respuesta correlacionada, nodo offline y ubicación ausente/antigua. Tiempo máximo, vigencia y respuesta tardía están pendientes. |
| BE-F-10 | Documentado; canal/proveedor pendientes | Al procesar evento, intentar correo a contactos vigentes y registrar resultado conocido por evento, canal y destinatario. No afirmar entrega sin evidencia. El SMS local/offline corresponde al nodo, no al backend. | CU-07; RF-10–RF-12, RF-31; IE-03/04 | Forzar fallo y verificar resultado conocido sin falso “entregado”; procesar evento tardío y comprobar destinatarios vigentes. Proveedor, reintentos, cancelación e idempotencia pendientes. La demo simula SMS por Wi-Fi; ECU 911 real no está incluido. |
| BE-F-11 | Documentado | Consultar historial/detalle solo para nodos propios, incluyendo asociación histórica al vehículo e intentos de notificación conocidos. Mantener estado actual conocido y última comunicación, sin exigir historial inicial de conexiones. | CU-02, CU-08; RF-13, RF-17, RF-20, RF-22 | Verificar autorización, consulta vacía y evento tardío; reasignar nodo y comprobar que el evento conserva el vehículo asociado al ocurrir. |
| BE-F-12 | Documentado | Permitir borrar evento o solicitud de ubicación propia. Al borrar evento, borrar intentos y conservar marcador mínimo anti-reenvío mientras el ID pueda aceptarse. Eventos/solicitudes no tienen TTL automático. | CU-11; RF-21, RF-27, RF-33 | Borrar evento y reenviarlo: no recrear ni duplicar efectos; denegar operación cruzada. Criterio de retiro seguro del marcador pendiente. |
| BE-F-13 | Documentado; recuperación avanzada fuera/pendiente | Tramitar eliminación de cuenta como trabajo persistente; al confirmarse, bloquear acciones/procesamiento, intentar revocación MQTT y completar desvinculación/borrado solo tras confirmación. | CU-12; RF-30, RF-34; RNF-04/05 | Con broker inaccesible, estado permanece pendiente y no afirma revocación; luego retomar y completar al confirmarse. Respaldos/fallos permanentes quedan fuera del MVP o pendientes. |
| BE-F-14 | Propuesta operativa | Apoyar la operación de instalación propia con guía y señales mínimas de salud, sin exponer datos sensibles. | CU-09; RF-14, RO-03, RF-20; SECURITY.md | Validar guía en el entorno seleccionado. Rutas/indicadores, dependencias y exposición exacta se deciden con el despliegue. |

## 4. Requisitos no funcionales

| ID inventario | Estado | Requisito | Trazabilidad | Verificación/límite |
|---|---|---|---|---|
| BE-NF-01 Seguridad | Objetivo documentado, no validado | Autenticar personas/nodos; autorización por recurso; credenciales MQTT únicas/revocables y permisos mínimos por tema; TLS con certificado validado si el broker es público; secretos fuera del código/logs y contraseña con hash. | RNF-04; IE-02; SECURITY.md | Pruebas de autorización, revocación, ACL/TLS y escaneo de secretos; mecanismos concretos pendientes. |
| BE-NF-02 Privacidad | Objetivo documentado | Proteger coordenadas, contactos, historial y fotos; limitar exposición en logs/errores; cumplir borrados y retención acordada. | RNF-05; RF-26–RF-28, RF-33; SECURITY.md | Probar aislamiento, acceso privado a fotos y borrado de PII en intentos. Respaldos, auditoría y plazos pendientes. |
| BE-NF-03 Confiabilidad | Documentado | Eventos pendientes permanecen hasta ACK de aplicación posterior a persistencia; reintentos idempotentes; no se promete entrega inmediata o permanente. | RNF-06; RF-18/19; RN-02–RN-06 | Probar desconexión, reinicio, ACK perdido y caída de broker/BD. Capacidad, límites y tiempos de retry pendientes. |
| BE-NF-04 Rendimiento/capacidad | Pendiente de parámetros | Medir latencia de detección/aviso y capacidad/concurrencia según el rol de cada componente. | RNF-01–RNF-03 | No hay cifras acordadas para latencia, throughput, usuarios ni nodos; no inventar umbrales. |
| BE-NF-05 Estado veraz | Documentado | Distinguir conectividad, sincronización aplicada, persistencia, respuesta de ubicación e intento de notificación. No presentar posición antigua como actual ni “entregado” sin evidencia. | RF-06, RF-12, RF-20, RF-29; RNF-06; UI UX | Probar estados tardíos, ausentes y fallidos; estados y timestamps detallados pendientes. |
| BE-NF-06 Operabilidad | Propuesta | Facilitar diagnóstico y observabilidad de una instalación propia sin revelar secretos ni PII. | CU-09; RF-14; RO-03; SECURITY.md | Métricas, logs, retención, health checks y criterios dependen del despliegue. |

## 5. Integraciones

| ID | Estado | Frontera/responsabilidad | Trazabilidad | Pendientes |
|---|---|---|---|---|
| BE-I-01 Frontend–backend | Documentado, contrato pendiente | Exponer API de funciones de usuario; validar identidad/propiedad en cada solicitud. | IE-01; CU-01–04, CU-08, CU-10–12 | REST/versionado, DTOs, errores, paginación y posible WebSocket push. Ver [inventario de endpoints](inventario-endpoints-backend.md). |
| BE-I-02 Backend–Mosquitto–nodo | Documentado | Backend procesa mensajes MQTT de nodos; broker transporta, no escribe directamente en DB. | IE-02; RD-01/02; RF-18–RF-21, RF-29–RF-31 | Temas, payloads, versión, QoS, sesión, ACL y ACK de aplicación. |
| BE-I-03 Backend–PostgreSQL | Documentado, esquema físico pendiente | Backend persiste usuarios/sesiones, vehículos, nodos/asignaciones, contactos, eventos, solicitudes y resultados de intentos. | RD-02; RF-01–RF-35 | Migraciones, ORM/SQL, índices y transacciones concretas. |
| BE-I-04 Correo/objetos | Documentado, proveedores pendientes | Intentar email; mantener fotos fuera de PostgreSQL y bajo acceso privado. | IE-03; RF-10–RF-12, RF-26, RF-31; SECURITY.md | Proveedor, resultado, acceso privado y compensación de fallos. |
| BE-I-05 SMS/ECU 911 | Límite confirmado | SMS real se prevé en nodo celular fuera de la demo; simulación semestral por Wi-Fi. ECU 911 condicional/no operativo en demo. | IE-03/04; CU-07; RF-10 | No abrir integración real sin decisión de alcance, canal e infraestructura. |

## 6. Fuera de alcance y decisiones pendientes

Fuera del backend funcional del MVP: administración de usuarios ajenos, compartir nodos, lecturas continuas de sensores, detección de umbrales en servidor, integración SMS celular/ECU 911 real en la demo, escritura directa broker→DB, TTL de eventos/solicitudes y garantía de entrega de notificaciones.

Antes de implementar, cerrar: (1) contrato HTTP/WS, errores, paginación, límites e idempotencia; (2) protección/rotación/revocación de tokens; (3) aprovisionamiento y transferencia de nodos; (4) MQTT topics, QoS, sesión, payload y ACK; (5) estados de conectividad, sincronización y ubicación tardía; (6) email, reintentos y fotos privadas; (7) criterios cuantitativos RNF-01–03, observabilidad y operación; (8) necesidad de WebSocket frente a polling.

## 7. Fuentes

- [Casos de uso](../../../docs/casos-de-uso.md) — CU-01–CU-12.
- [ERS](../../../docs/requisitos-ieee830.md) — IE-01–IE-04, RF-01–RF-35, RNF-01–RNF-07, RD-01–RD-03, RO-01–RO-03.
- [Decisiones de datos](../../../docs/decisiones-diseno-datos.md), [diseño lógico](../../../docs/diseno-base-datos.md), [diagrama ER](../../../docs/diagrama-entidad-relacion.md).
- [Arquitectura](../../../ARCHITECTURE.md), [seguridad](../../../SECURITY.md), [UI/UX](../../frontend/docs/ui-ux.md), [requisitos del nodo](../../node/docs/requisitos-nodo.md).

Este documento queda sujeto a revisión; no describe software implementado ni evidencia de pruebas.

