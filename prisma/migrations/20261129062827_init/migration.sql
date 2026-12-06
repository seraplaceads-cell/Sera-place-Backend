/*
  Warnings:

  - A unique constraint covering the columns `[consignmentId]` on the table `Order` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[trackingCode]` on the table `Order` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "consignmentId" TEXT,
ADD COLUMN     "courierBookingState" TEXT NOT NULL DEFAULT 'NOT_BOOKED',
ADD COLUMN     "courierCreatedAt" TIMESTAMP(3),
ADD COLUMN     "courierLastSyncedAt" TIMESTAMP(3),
ADD COLUMN     "courierName" TEXT,
ADD COLUMN     "courierStatus" TEXT,
ADD COLUMN     "stockRestoredAt" TIMESTAMP(3),
ADD COLUMN     "trackingCode" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Order_consignmentId_key" ON "Order"("consignmentId");

-- CreateIndex
CREATE UNIQUE INDEX "Order_trackingCode_key" ON "Order"("trackingCode");
