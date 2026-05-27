import express from "express";
import prisma from "../lib/prisma.js";
import protect from "../middleware/protect.js";
import authorize from "../middleware/authorize.js";
import createAuditLog from "../services/auditService.js";

const router = express.Router();

router.post("/adjust", protect, authorize("OWNER"), async (req, res) => {
  const { productId, quantity, type, reason } = req.body;

  const movement = await prisma.inventoryMovement.create({
    data: {
      productId,
      quantity,
      type,
      reason,
      createdById: req.user.id,
    },
  });

  await createAuditLog({
    userId: req.user.id,
    action: "INVENTORY_ADJUSTMENT",
    entityType: "inventory",
    entityId: movement.id,
    metadata: movement,
  });

  res.json(movement);
});

router.get("/stock/:productId", protect, async (req, res) => {
  const movements = await prisma.inventoryMovement.findMany({
    where: { productId: req.params.productId },
  });

  const stock = movements.reduce((acc, m) => {
    if (m.type === "IN" || m.type === "SALE") {
      return acc + m.quantity;
    }
    return acc - m.quantity;
  }, 0);

  res.json({ stock });
});

export default router;