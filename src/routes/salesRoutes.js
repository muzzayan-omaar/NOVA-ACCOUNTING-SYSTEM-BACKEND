import express from "express";
import prisma from "../lib/prisma.js";
import protect from "../middleware/protect.js";
import createAuditLog from "../services/auditService.js";

const router = express.Router();

/**
 * =========================
 * CREATE SALE (POS ENGINE)
 * =========================
 */
router.post("/", protect, async (req, res) => {
  try {
    const { items, paymentMethod, discount = 0 } = req.body;
    const io = req.app.get("io");

    // 1. VALIDATION: EMPTY CART
    if (!items || items.length === 0) {
      return res.status(400).json({ message: "Cart is empty" });
    }

    const productIds = items.map(i => i.productId);

    // 2. FETCH PRODUCTS (STORE ISOLATION)
    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        storeId: req.user.storeId,
      },
    });

    const productMap = new Map(products.map(p => [p.id, p]));

    // 3. VALIDATE PRODUCTS EXIST
    for (let item of items) {
      const product = productMap.get(item.productId);

      if (!product) {
        return res.status(404).json({
          message: "Product not found or not accessible",
        });
      }

      // STOCK CHECK (CRITICAL)
      if (product.stockQuantity < item.quantity) {
        return res.status(400).json({
          message: `Insufficient stock for ${product.name}`,
        });
      }
    }

    // 4. CALCULATE TOTAL
    let totalAmount = 0;

    for (let item of items) {
      const product = productMap.get(item.productId);
      totalAmount += product.sellingPrice * item.quantity;
    }

    totalAmount = Math.max(0, totalAmount - discount);

    // 5. TRANSACTION (ATOMIC OPERATION)
    const sale = await prisma.$transaction(async (tx) => {
      const newSale = await tx.sale.create({
        data: {
          storeId: req.user.storeId,
          userId: req.user.id,
          totalAmount,
          discount,
          paymentMethod,
        },
      });

      const saleItemsData = [];
      const movementData = [];

      for (let item of items) {
        const product = productMap.get(item.productId);

        const subtotal = product.sellingPrice * item.quantity;

        saleItemsData.push({
          saleId: newSale.id,
          productId: product.id,
          quantity: item.quantity,
          unitPrice: product.sellingPrice,
          subtotal,
        });

        movementData.push({
          productId: product.id,
          type: "SALE",
          quantity: item.quantity,
          createdById: req.user.id,
        });

        // SAFE STOCK DECREMENT
        await tx.product.update({
          where: { id: product.id },
          data: {
            stockQuantity: {
              decrement: item.quantity,
            },
          },
        });
      }

      await tx.saleItem.createMany({
        data: saleItemsData,
      });

      await tx.inventoryMovement.createMany({
        data: movementData,
      });

      return newSale;
    });

    // 6. AUDIT LOG (OUTSIDE TRANSACTION)
    await createAuditLog({
      userId: req.user.id,
      action: "SALE_CREATED",
      entityType: "sale",
      entityId: sale.id,
      metadata: sale,
    });

    // 7. REALTIME UPDATE (CLEAN PAYLOAD)
    io.emit("inventory:update", {
      storeId: req.user.storeId,
      productIds,
    });

    io.emit("dashboard:update", {
  storeId: req.user.storeId,
});

    res.json(sale);

  } catch (err) {
    console.error("SALE ERROR:", err);
    res.status(500).json({ message: "Sale failed" });
  }
});

/**
 * =========================
 * RECEIPT BUILDER
 * =========================
 */
export const buildReceipt = (sale, items) => {
  return `
-------------------------
     HARDWARE STORE
-------------------------
${items.map(i =>
  `${i.name} x${i.quantity}   ${i.subtotal}`
).join("\n")}

TOTAL: ${sale.totalAmount}
DISCOUNT: ${sale.discount}

Cashier: ${sale.userId}
Date: ${new Date().toLocaleString()}

-------------------------
     THANK YOU
-------------------------
`;
};

/**
 * =========================
 * DASHBOARD SUMMARY
 * (OPTIMIZED - NO FULL SCAN)
 * =========================
 */
router.get("/dashboard", protect, async (req, res) => {
  try {
    const result = await prisma.sale.aggregate({
      where: { storeId: req.user.storeId },
      _sum: {
        totalAmount: true,
      },
      _count: {
        id: true,
      },
    });

    res.json({
      totalSales: result._sum.totalAmount || 0,
      totalTransactions: result._count.id || 0,
    });

  } catch (err) {
    console.error("DASHBOARD ERROR:", err);
    res.status(500).json({ message: "Failed to load dashboard" });
  }
});

router.get("/", protect, async (req, res) => {
  try {
    const { from, to, cashierId } = req.query;

    const where = {
      storeId: req.user.storeId,
    };

    if (cashierId) {
      where.userId = cashierId;
    }

    if (from && to) {
      where.createdAt = {
        gte: new Date(from),
        lte: new Date(to),
      };
    }

    const sales = await prisma.sale.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        saleItems: {
          include: {
            product: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.json(sales);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch sales" });
  }
});
router.get("/receipts", protect, async (req, res) => {
  try {
    const sales = await prisma.sale.findMany({
      where: { storeId: req.user.storeId },
      include: {
        user: {
          select: { id: true, name: true },
        },
        saleItems: {
          include: {
            product: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.json(sales);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load receipts" });
  }
});



router.get("/receipts/:id", protect, async (req, res) => {
  try {
    const sale = await prisma.sale.findFirst({
      where: {
        id: req.params.id,
        storeId: req.user.storeId,
      },
      include: {
        user: true,
        saleItems: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!sale) {
      return res.status(404).json({ message: "Receipt not found" });
    }

    res.json(sale);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch receipt" });
  }
});

router.get("/:id", protect, async (req, res) => {
  try {
    const sale = await prisma.sale.findUnique({
      where: { id: req.params.id },
      include: {
        user: true,
        saleItems: {
          include: { product: true },
        },
      },
    });

    if (!sale) {
      return res.status(404).json({ message: "Sale not found" });
    }

    res.json(sale);
  } catch (err) {
    res.status(500).json({ message: "Error fetching sale" });
  }
});



export default router;