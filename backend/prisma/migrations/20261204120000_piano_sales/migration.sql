-- CreateEnum
CREATE TYPE "PianoKind" AS ENUM ('UPRIGHT', 'GRAND', 'DIGITAL');

-- CreateTable
CREATE TABLE "PianoSale" (
    "id" UUID NOT NULL,
    "firstName" VARCHAR(40) NOT NULL,
    "lastName" VARCHAR(40) NOT NULL,
    "phone" VARCHAR(32) NOT NULL,
    "address" VARCHAR(500) NOT NULL,
    "soldAt" DATE NOT NULL,
    "price" BIGINT NOT NULL,
    "kind" "PianoKind" NOT NULL,
    "brand" VARCHAR(80) NOT NULL,
    "model" VARCHAR(80) NOT NULL,
    "color" VARCHAR(40) NOT NULL DEFAULT '',
    "serial" VARCHAR(64) NOT NULL DEFAULT '',
    "notes" VARCHAR(1000) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PianoSale_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PianoSale_soldAt_idx" ON "PianoSale"("soldAt");

-- CreateIndex
CREATE INDEX "PianoSale_kind_idx" ON "PianoSale"("kind");
