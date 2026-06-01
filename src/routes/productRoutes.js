import express from "express";
import prisma from "../lib/prisma.js";
import protect from "../middleware/protect.js";
import authorize from "../middleware/authorize.js";
import createAuditLog from "../services/auditService.js";

const router = express.Router();

router.post("/", protect, authorize("OWNER", "MANAGER"), async (req, res) => {
  try {
    const {
      name,
      barcode,
      sku,
      buyingPrice,
      sellingPrice,
      stockQuantity,
      unitType,
    } = req.body;

    const product = await prisma.product.create({
      data: {
        name,
        barcode,
        sku,
        buyingPrice,
        sellingPrice,
        stockQuantity,
        unitType,
        storeId: req.user.storeId,
      },
    });

    await createAuditLog({
      userId: req.user.id,
      action: "PRODUCT_CREATED",
      entityType: "product",
      entityId: product.id,
      metadata: product,
    });

    res.json(product);
  } catch (err) {
    res.status(500).json({ message: "Error creating product" });
  }
});

router.get("/", protect, async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      where: { storeId: req.user.storeId },
      orderBy: { createdAt: "desc" },
    });

    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch products" });
  }
});

router.put("/:id", protect, authorize("OWNER", "MANAGER"), async (req, res) => {
  const product = await prisma.product.update({
    where: { id: req.params.id },
    data: req.body,
  });

  await createAuditLog({
    userId: req.user.id,
    action: "PRODUCT_UPDATED",
    entityType: "product",
    entityId: product.id,
    metadata: req.body,
  });

  res.json(product);
});

router.delete("/:id", protect, authorize("OWNER"), async (req, res) => {
  await prisma.product.delete({
    where: { id: req.params.id },
  });

  res.json({ message: "Product deleted" });
});

router.get("/low-stock", protect, async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      where: {
        storeId: req.user.storeId,
        stockQuantity: { lte: 5 },
      },
    });

    res.json(products);
  } catch (err) {
    res.status(500).json({ message: "Low stock error" });
  }
});

export default router;