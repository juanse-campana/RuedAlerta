# RuedAlerta backend

NestJS + TypeScript backend. The initial scaffold exposes `GET /api/v1/health`; product endpoints remain pending. PostgreSQL access is configured through the Prisma 7 PostgreSQL driver adapter.

## Local setup

Requirements: Node.js 22, pnpm 10, and PostgreSQL 17 listening on `127.0.0.1:5432`.

```sh
pnpm install
cp .env.example .env
# Set DATABASE_URL in .env to the local database credentials.
pnpm prisma:generate
pnpm prisma:migrate:dev --name init
pnpm start:dev
```

The API listens on `http://localhost:3001/api/v1`; health check: `GET /api/v1/health`.

Use `pnpm prisma:migrate:deploy` to apply committed migrations in a non-development deployment. Do not use `prisma db push` or `prisma migrate reset` for this project.

## Database model

`prisma/schema.prisma` contains the models included in the initial physical baseline; their presence does not close every open design decision. `NotificationOutbox` and its table are present in the schema and initial migration as provisional artifacts, but their functional adoption and policies remain pending. There is no outbox worker. Other undecided physical constraints remain pending as described in [`docs/diseno-base-datos.md`](../../docs/diseno-base-datos.md). Migration SQL adds PostgreSQL partial/expression indexes and checks that Prisma Schema Language cannot express. No business API, authentication flow, MQTT consumer, or email sender is implemented by this scaffold.

The data design still has open decisions. The schema keeps state fields as `TEXT`, adds no event/location TTL, and does not settle the refresh-token storage/rotation contract, device re-provisioning ID scope, deletion-marker retirement proof, reassignment barrier, image storage, or delivery retry policies. Coordinate precision remains pending; the current Prisma 7 schema maps its bare `Decimal` fields to `DECIMAL(65,30)` as a provisional physical type. Revisit it with the agreed coordinate-precision decision before relying on it as a final contract.
