-- La columna estaba en schema.prisma pero ninguna migración la creaba.
ALTER TABLE "User" ADD COLUMN "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false;
-- Quienes ya tenían cuenta no deben volver a pasar por el asistente.
UPDATE "User" SET "onboardingCompleted" = true;
