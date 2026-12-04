# RuedAlerta

RuedAlerta es un proyecto IoT sin fines de lucro para bicicletas y motocicletas. Busca detectar movimiento no autorizado, impactos y caídas, permitir solicitar la ubicación del vehículo y gestionar alertas. Se encuentra en fase de definición; existen scaffolds iniciales de frontend y backend, pero las funciones de producto aún no están implementadas ni verificadas.

## Documentación

- [Problemática y alcance](docs/problem-statement.md)
- [Casos de uso](docs/casos-de-uso.md)
- [Requisitos IEEE](docs/requisitos-ieee830.md)
- [Decisiones para el diseño de datos](docs/decisiones-diseno-datos.md)
- [Diseño propuesto de base de datos](docs/diseno-base-datos.md)
- [Diagrama entidad-relación](docs/diagrama-entidad-relacion.md)
- [Escenarios de prueba](docs/escenarios-de-prueba.md)
- [Modelo inicial de amenazas](docs/RuedAlerta-threat-model.md)
- [Arquitectura global](ARCHITECTURE.md)
- [README del backend](apps/backend/README.md)
- [Plan de desarrollo del backend](apps/backend/docs/plan-desarrollo-backend.md)
- [Inventario de requisitos del backend](apps/backend/docs/inventario-requisitos-backend.md)
- [Instrucciones globales para agentes](AGENTS.md)
- [Directorio compartido de habilidades](.agents/skills/)
- [Política de seguridad](SECURITY.md)

## Estructura inicial

`apps/` agrupa los componentes previstos: backend, frontend, broker y nodo. El frontend tiene un proyecto Next.js inicial y el backend un scaffold NestJS; la API de negocio y la configuración del broker/nodo aún no están implementadas. El método de despliegue está pendiente de elección.

El proyecto contempla instalaciones autogestionadas en infraestructura local o cloud; los servicios, el hardware y la conectividad pueden tener costos. La integración con ECU 911 es un objetivo sujeto a validación, no una funcionalidad disponible ni una garantía de respuesta de emergencia.

## Tecnologías seleccionadas

- Backend: **NestJS con TypeScript**.
- Frontend: **Next.js**.
- Base de datos: **PostgreSQL** con **Prisma ORM** y migraciones mediante **Prisma Migrate**.
- Broker MQTT: **Eclipse Mosquitto**.

Next.js está inicializado en `apps/frontend/`. `apps/backend/` contiene un scaffold NestJS cuyo único endpoint implementado es `GET /api/v1/health`, más el schema Prisma inicial y dos migraciones versionadas; no hay API de negocio, autenticación, WebSocket ni consumidor MQTT implementados. Documentación previa registra que las migraciones se aplicaron localmente, pero la aplicación actual no se pudo verificar: PostgreSQL en `127.0.0.1:5432` no respondió en la última comprobación. El broker aún no tiene configuración del proyecto y el despliegue sigue pendiente.

## Ejecutar el frontend inicial

El frontend contiene una plantilla inicial de Next.js. Para ejecutarla en desarrollo se necesitan Node.js y pnpm; se ha usado Node.js 22.23.1 y pnpm 10.32.1 en este proyecto. Desde la raíz del repositorio:

```bash
cd apps/frontend
pnpm install --frozen-lockfile
pnpm dev
```

Abre la dirección local indicada en la terminal; verás la plantilla inicial de Next.js, no la interfaz funcional de RuedAlerta. Para detener el servidor, usa `Ctrl+C`. Los comandos `pnpm lint` y `pnpm build` están disponibles en ese directorio.

## Estado

Se están refinando requisitos, casos de uso y escenarios de prueba. El despliegue, algunos proveedores externos y la licencia aún están por definir. Los escenarios de prueba son propuestas y todavía no se han ejecutado.
