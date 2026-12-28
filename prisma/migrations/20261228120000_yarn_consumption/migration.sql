-- Los pedidos previos ya podían incluir cantidades para la calculadora.
-- No descontarlas retroactivamente del inventario.
ALTER TABLE "Order" ADD COLUMN "stockApplied" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Material" ADD COLUMN "skeinGrams" INTEGER;
