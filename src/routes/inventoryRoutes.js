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
  try {
    const movements = await prisma.inventoryMovement.findMany({
      where: {
        productId: req.params.productId,
      },
    });

    let stock = 0;

    for (const m of movements) {
      if (m.type === "IN") stock += m.quantity;
      if (m.type === "SALE") stock -= m.quantity;
      if (m.type === "ADJUSTMENT") stock += m.quantity;
    }

    res.json({ stock });
  } catch (err) {
    res.status(500).json({ message: "Stock calculation failed" });
  }
});

router.get("/movements", protect, async (req, res) => {
  try {
    const movements = await prisma.inventoryMovement.findMany({
      where: {
        product: {
          storeId: req.user.storeId,
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        product: true,
      },
    });

    res.json(movements);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch movements" });
  }
});

export default router;