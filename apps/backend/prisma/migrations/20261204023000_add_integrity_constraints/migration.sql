-- Rules expressed as PostgreSQL partial/expression indexes or CHECK constraints.
-- Keep status/type columns as TEXT; no database enums are introduced.

CREATE UNIQUE INDEX "users_email_normalized_key"
ON "users" (lower(btrim("email")));

CREATE UNIQUE INDEX "vehicles_active_normalized_plate_key"
ON "vehicles" ("plate_normalized")
WHERE "retired_at" IS NULL AND "plate_normalized" IS NOT NULL;

CREATE UNIQUE INDEX "device_registrations_one_active_per_device_key"
ON "device_registrations" ("device_id")
WHERE "ended_at" IS NULL;

CREATE UNIQUE INDEX "vehicle_assignments_one_active_per_registration_key"
ON "vehicle_assignments" ("registration_id")
WHERE "ended_at" IS NULL;

CREATE UNIQUE INDEX "vehicle_assignments_one_active_per_vehicle_key"
ON "vehicle_assignments" ("vehicle_id")
WHERE "ended_at" IS NULL;

CREATE UNIQUE INDEX "vehicle_photos_one_primary_per_vehicle_key"
ON "vehicle_photos" ("vehicle_id")
WHERE "is_primary" = TRUE;

ALTER TABLE "users"
ADD CONSTRAINT "users_phone_format_check"
CHECK ("phone" ~ '^\+[0-9]+$');

ALTER TABLE "users"
ADD CONSTRAINT "users_national_id_format_check"
CHECK ("national_id" IS NULL OR "national_id" ~ '^[0-9]{10}$');

ALTER TABLE "emergency_contacts"
ADD CONSTRAINT "emergency_contacts_phone_format_check"
CHECK ("phone" ~ '^\+[0-9]+$');

ALTER TABLE "emergency_contacts"
ADD CONSTRAINT "emergency_contacts_national_id_format_check"
CHECK ("national_id" IS NULL OR "national_id" ~ '^[0-9]{10}$');

ALTER TABLE "vehicles"
ADD CONSTRAINT "vehicles_type_check"
CHECK ("vehicle_type" IN ('bicycle', 'motorcycle'));
