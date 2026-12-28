-- CreateTable
CREATE TABLE "OrderAssignment" (
    "orderId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "patternId" TEXT,
    "assignedToId" TEXT,

    CONSTRAINT "OrderAssignment_pkey" PRIMARY KEY ("orderId","position")
);

-- CreateIndex
CREATE INDEX "OrderAssignment_assignedToId_idx" ON "OrderAssignment"("assignedToId");

-- CreateIndex
CREATE INDEX "OrderAssignment_patternId_idx" ON "OrderAssignment"("patternId");

-- AddForeignKey
ALTER TABLE "OrderAssignment" ADD CONSTRAINT "OrderAssignment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderAssignment" ADD CONSTRAINT "OrderAssignment_patternId_fkey" FOREIGN KEY ("patternId") REFERENCES "Pattern"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderAssignment" ADD CONSTRAINT "OrderAssignment_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
