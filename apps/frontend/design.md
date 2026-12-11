# Diseño del frontend de RuedAlerta

**Estado: base visual inicial.** La dirección visual y los estilos globales ya están definidos para la primera iteración. La [especificación funcional de UI/UX](docs/ui-ux.md) conserva los flujos, el inventario de pantallas y su trazabilidad. La pantalla inicial muestra la marca provisional; las pantallas funcionales aún no están implementadas.

- **Documentado:** requisito o decisión existente, no necesariamente implementada.
- **Propuesta:** criterio o patrón para explorar, sin compromiso visual ni técnico.
- **Pendiente:** decisión aún abierta; los espacios de este documento no son valores predeterminados.

## 1. Producto y principios de diseño

**Documentado.** RuedAlerta está concebido para que ciclistas y motociclistas gestionen sus vehículos, nodos y contactos de emergencia, soliciten ubicación y revisen registros de movimiento no autorizado, impacto y caída. El diseño admite varios nodos propios por cuenta. Los contactos son destinatarios, no usuarios de la aplicación. El MVP no contempla nodos compartidos ni un panel de administración.

**Propuesta para la interfaz:**

- **Identificar el contexto antes de actuar.** Hacer visible qué vehículo o nodo está seleccionado, en especial al solicitar ubicación, reasignar o eliminar un registro.
- **Mostrar qué se sabe y cuándo.** Diferenciar «pendiente», «sin conexión», «sin datos» y «no disponible». Un instante de recepción, de ocurrencia y de obtención de coordenadas no significan lo mismo.
- **Dar el peso correcto a cada mensaje.** Separar incidentes, avisos operativos y confirmaciones rutinarias. Un problema de conectividad no equivale a un incidente ni a la pérdida de un evento.
- **Acompañar las acciones con una consecuencia clara.** En especial, qué recurso se modifica, qué puede tardar y qué debe confirmar el sistema antes de mostrar éxito.

### Límites que el diseño debe respetar

- El backend es la autoridad de permisos y del estado persistido. HTTP/REST se prevé para consultas y acciones; WebSocket autenticado para avisos transitorios. Tras una reconexión, la interfaz recupera el estado por REST. El navegador no se conecta al broker MQTT.
- Proteger coordenadas, contactos, fotos y credenciales. No incluir datos sensibles en URL, vistas previas, telemetría ni material de diseño. El acceso directo a fotos también requiere autorización en el backend.
- La demo semestral debe identificar el SMS como **simulación por Wi-Fi**. No presentar SMS celular, llamadas ni integración con ECU 911 como operativos en la demo. El producto no sustituye a los servicios de emergencia ni garantiza entrega de alertas.
- Un evento registrado no implica un aviso entregado. Una ubicación antigua no es actual. El guardado de contactos no implica que el nodo haya aplicado la lista. Eventos y solicitudes de ubicación se conservan hasta su eliminación por el usuario; eso no define cuánto espera una solicitud en curso.

## 2. Superficies y patrones propuestos

Los IDs remiten al [inventario funcional](docs/ui-ux.md#5-inventario-de-pantallas). Esta agrupación no fija rutas, menús ni prioridad de implementación.

| Superficie | Qué debe aparecer primero en el diseño | Patrones para explorar |
|---|---|---|
| Acceso · S-01 | Acción disponible y siguiente paso de la cuenta. | Formularios de inicio de sesión, registro y recuperación; indicación de correo por verificar sin exponer cuentas ajenas. |
| Inicio · S-02 | Contexto y accesos a tareas frecuentes; el alcance del resumen aún no está cerrado. | Bloques de resumen; estado inicial sin vehículos y vista sin eventos. |
| Vehículos y nodos · S-03–S-06 | Vehículo, nodo vinculado y última comunicación conocida; en la reasignación, motivo si el cambio todavía no puede completarse. | Lista y detalle, formulario, galería privada, indicador de conectividad y confirmación contextual. |
| Contactos · S-07 | Diferencia entre guardar la selección y aplicarla en un nodo; advertir si no se asigna ningún contacto. | Lista reutilizable, selector por nodo e indicador de sincronización. |
| Eventos · S-08–S-09 | Tipo, vehículo asociado cuando ocurrió y tiempos conocidos. Mantener aparte cada intento de aviso y su resultado conocido. | Lista o tabla adaptable, detalle, bloque por canal y ubicación solo si está disponible y autorizada. |
| Ubicación · S-10 | Estado de la solicitud y momento de obtención de las coordenadas, si existen. La experiencia no debe depender de haber elegido un mapa. | Acción de solicitar, resumen textual, registro de solicitudes y bloque de indisponibilidad. |
| Cuenta y acciones sensibles · S-11–S-12 | Alcance y consecuencia de la acción; distinguir inicio, espera y resultado confirmado. | Formulario de perfil, confirmación destructiva y mensajes contextuales persistentes cuando sea necesario. |

### Estados y respuesta de la interfaz

Los estados siguientes son de **presentación**. No representan códigos ni campos acordados del backend.

| Situación | Respuesta propuesta |
|---|---|
| Carga inicial, refresco o envío | Distinguir espera inicial de actualización y de guardado. No confundir carga con lista vacía ni confirmar una escritura antes de la respuesta. |
| Sin registros o sin coincidencias | Explicar qué falta o qué excluye los resultados. Ofrecer siguiente paso si existe; distinguir primera visita de ausencia de resultados filtrados. |
| Error, acceso no disponible o sesión expirada | Explicar lo ocurrido sin revelar recursos ajenos. Ofrecer una recuperación segura y reintentar cambios solo si el contrato lo permite. |
| Interfaz sin avisos en vivo o reconectando | Indicar que las actualizaciones pueden no llegar y reconciliar por REST. No atribuir la desconexión del navegador al nodo. |
| Nodo desconectado o sin estado conocido | Diferenciar ambos casos. Mostrar la última comunicación si existe, sin inferir pérdida de eventos ni posibilidad de reasignar. |
| Ubicación pendiente, antigua o no disponible | Mantener los casos separados. Si se muestra una ubicación anterior, identificar su antigüedad y no usarla como punto actual. |
| Contactos guardados, aún no sincronizados | Explicar que el nodo puede seguir usando su lista anterior hasta confirmar la aplicación. |
| Evento registrado y estado de aviso parcial o desconocido | Mostrar el registro por separado. Comunicar solo el resultado conocido por canal y no inferir entrega por tener un intento registrado. |
| Eliminación de cuenta en curso | No afirmar que terminó ni que se revocaron credenciales hasta que se confirme. Explicar antes de confirmar qué acción se inicia. |

### Componentes que conviene especificar

| Familia candidata | Variantes y casos que debe cubrir la ficha |
|---|---|
| Navegación y encabezados | Ubicación actual, contexto del vehículo, jerarquía de título/acciones y transición entre pantallas estrechas y amplias. |
| Botones, enlaces y formularios | Acción primaria, secundaria y destructiva; foco, deshabilitado, procesamiento, errores por campo y recuperación. |
| Tarjetas, listas y tablas | Orden de información, selección, datos parciales, carga, ausencia de resultados y errores. |
| Indicadores de estado y mensajes | Texto visible, apoyo no dependiente del color, diferencia entre aviso informativo y estado que requiere una acción. |
| Diálogos y confirmaciones | Acción explícita, salida segura, foco al abrir/cerrar y resultado diferenciado de la confirmación inicial. |
| Galería, detalle de evento y ubicación | Fotos privadas y carga fallida; horas diferenciadas; datos ausentes, antiguos o sin confirmación. |

**Ficha para completar por componente:** nombre y propósito; pantallas que lo usan; anatomía y campo de datos visible; variantes y estados; reglas de uso y contenido; comportamiento en distintos anchos y por teclado; referencia y criterio de aceptación.

## 3. Fundamentos visuales

**Dirección acordada:** transmitir seguridad. El celeste identifica las acciones normales y los estados informativos; el rojo se reserva para errores, alertas y acciones destructivas. El texto será negro sobre blanco o celeste y blanco sobre rojo oscuro. Los estados también se distinguen por su texto e icono, no solo por el color.

La fuente de verdad de los valores es el bloque `:root` de [`globals.css`](src/app/globals.css), cargado en el layout raíz. Los componentes deben consumir variables semánticas (como `--primary` y `--primary-foreground`) en lugar de repetir colores por pantalla. La tabla registra el punto de partida; los valores exactos se pueden ajustar en ese archivo.

| Decisión | Base inicial | Qué queda por definir |
|---|---|---|
| Identidad | Se usa un [SVG provisional](public/brand/logo-placeholder.svg). Cambia `--brand-logo` para apuntar al archivo definitivo o reemplaza el SVG en la misma ruta. | Logotipo final, variantes, favicon y reglas de uso. |
| Color semántico | Celeste `#63C5F2`, rojo `#B91C1C`, blanco `#FFFFFF` y negro `#000000`. Azul oscuro `#075985` como apoyo para foco y bordes. | Validar las combinaciones al aplicar los estados a pantallas reales. |
| Tipografía | Nunito Variable, redondeada y alojada con la aplicación. La importación y `--font-sans` se declaran en `globals.css`. | Escala, pesos e interlineado de títulos, texto, controles y datos. |
| Forma y capas | `--radius` parte de `0.75rem`; `--radius-xs`, `--radius-sm`, `--radius-md` y `--radius-lg` derivan del radio base con restas de `0.5rem`, `0.35rem`, `0.25rem` y `0.15rem` (valores iniciales `0.25rem`, `0.4rem`, `0.5rem` y `0.6rem`). `--radius-pill` usa `999px` para cápsulas. `--modal-shadow-color` mezcla `28%` de `--black` y `--modal-backdrop-color` mezcla `56%` de `--black` con transparente. | Ajustar los radios compartidos desde `--radius`; mantener locales la geometría de sombras, los tamaños, el espaciado y las formas específicas de cada componente. |
| Iconos y componentes | Componentes según el patrón de [shadcn/ui](https://ui.shadcn.com/docs/components/radix/sonner), iconos de [Lucide React](https://lucide.dev/guide/react). La base incluye el adaptador de avisos, sin instalar toda la colección ni migrar la app a Tailwind. | Tamaños, jerarquía, reglas de uso y catálogo de componentes. |
| Movimiento | Entrada de `180ms` con fundido y desplazamiento de `0.25rem`; el spinner usa `--motion-spinner-duration: 900ms` y `--motion-spinner-easing: linear`. La entrada se desactiva si la persona prefiere movimiento reducido. | Aplicar `.view-enter` a secciones que se monten y validar transiciones con el mapa definitivo de rutas; conservar las definiciones `@keyframes` junto a cada componente. |
| Espaciado y composición | Sin escala o puntos de cambio definitivos. | Espacios, tamaños de control, densidad, columnas y prioridades en pantallas estrechas. |
| Temas | La base usa el modo claro. | Decidir si existirá un modo oscuro y cómo se elegirá. |

La transición de rutas se aplica desde [`template.tsx`](src/app/template.tsx) cuando el segmento correspondiente se vuelve a montar. No se repite solo por cambiar los parámetros de búsqueda ni anima automáticamente las secciones que permanecen montadas.

Los tokens compartidos centralizan variantes semánticas, no la geometría completa de cada componente: dimensiones, espaciado, offsets y desenfoque de sombras, radios circulares `50%` y definiciones de `@keyframes` permanecen locales. Los tokens modales centralizan solo el color; el diálogo conserva su propia elevación y desenfoque.

### Avisos temporales de la interfaz

- El [componente global de avisos](src/components/ui/sonner.tsx) usa Sonner, según el patrón de shadcn/ui, y está montado en el layout raíz. Los avisos son rectangulares, con radio moderado, texto e icono Lucide: confirmación, información, advertencia o error. El color apoya la lectura del estado; no la sustituye.
- Las pantallas podrán llamar `toast.success`, `toast.info`, `toast.warning` o `toast.error` desde sus componentes de cliente. Un aviso temporal no sustituye un estado persistente ni confirma que se envió o entregó una alerta externa. Aún no se conecta a eventos del producto.

**Registro para cada decisión:** propuesta · motivo · referencia o evidencia · criterio de validación · estado.

## 4. Accesibilidad y contenido

Estos criterios son **propuestas de revisión**, no una declaración de conformidad ni un diseño aprobado.

- Usar etiquetas visibles y asociadas a controles; explicar errores junto a su causa. Mantener una secuencia de teclado y un foco perceptible y predecible.
- Acompañar color e iconos con texto o una señal equivalente. Cuando un estado cambie de forma asíncrona, anunciar lo relevante sin interrumpir innecesariamente.
- En pantallas estrechas, con ampliación o con textos largos, conservar la acción y el estado esenciales, el orden de lectura y el acceso sin depender de pasar el cursor.
- Redactar mensajes con tres datos cuando apliquen: qué ocurrió, qué se sabe y qué puede hacer la persona. Elegir verbos explícitos para acciones sensibles. Usar datos ficticios en ejemplos, prototipos y capturas.
- **Pendiente:** estándar y nivel de accesibilidad objetivo, criterio de contraste y tamaño de objetivos táctiles, navegadores/dispositivos a validar, idioma o idiomas, formatos de fecha/hora y tratamiento de zona horaria. El texto final de interfaz también queda abierto.

## 5. Qué cerrar antes del diseño final

| Decisión abierta | Qué condiciona |
|---|---|
| Navegación, contenido de Inicio y filtros del historial. | Jerarquía de acceso, densidad informativa y estados sin resultados. |
| Vigencia de ubicación, tiempo de espera, respuestas tardías y conveniencia de un mapa. | Texto, momento de obtención y diseño de estados pendientes o no actuales. |
| Contratos de API, sesión y avisos en vivo, incluido el estado real de la sincronización. | Cuándo una acción está habilitada y qué se puede mostrar como guardado, sincronizado o listo. |
| Vinculación, barrera de reasignación, eliminación de cuenta y evidencia por canal de aviso. | Confirmaciones, restricciones, mensajes irreversibles y alcance de las acciones de recuperación. |
| Referencias visuales, criterio de accesibilidad y pantallas piloto. | Qué explorar primero y cómo decidir si una propuesta funciona antes de extenderla. |

### Revisión y entrega propuestas

- [ ] Vincular a cada pantalla piloto el ID funcional, su referencia visual y los componentes reutilizados.
- [ ] Cubrir carga, vacío, error y los estados críticos que apliquen; verificar especialmente desconexión, ubicación no actual, sincronización pendiente y simulación.
- [ ] Revisar pantallas estrechas y amplias, teclado, foco, contraste y lectura de estados sin color.
- [ ] Adjuntar variantes, textos, notas de comportamiento y recursos con origen/licencia; usar datos de prueba.
- [ ] Separar en la entrega lo aprobado de lo provisional y registrar lo que sigue dependiendo del backend o de producto.

**Primer paso propuesto:** reunir referencias visuales comentadas y probar la dirección elegida con un detalle de vehículo que muestre también una ubicación no disponible. Esa pantalla permite validar jerarquía y claridad de estados antes de extender una estética a todo el producto.

## Fuentes del repositorio

- [Especificación funcional UI/UX](docs/ui-ux.md): flujos, pantallas, transporte previsto y decisiones de producto abiertas.
- [Arquitectura](../../ARCHITECTURE.md), [seguridad](../../SECURITY.md) y [requisitos](../../docs/requisitos-ieee830.md): alcance, autoridad de los datos y restricciones.
- [Casos de uso](../../docs/casos-de-uso.md) y [decisiones de datos](../../docs/decisiones-diseno-datos.md): comportamiento y consecuencias de las acciones sobre recursos.
