-- Connexion Google : un compte peut exister sans mot de passe, et être
-- lié à un identifiant Google. Aucun doublon : googleId est unique, et
-- l'email reste unique (la connexion Google lie le compte existant).
-- Appliquer avec : npx prisma migrate dev --name google_auth
-- (ou npx prisma migrate deploy en production).
ALTER TABLE "users" ALTER COLUMN "passwordHash" DROP NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "googleId" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "name" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "users_googleId_key" ON "users"("googleId");
