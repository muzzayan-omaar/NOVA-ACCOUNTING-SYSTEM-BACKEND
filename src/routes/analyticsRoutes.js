import express from "express";
import prisma from "../lib/prisma.js";
import protect from "../middleware/protect.js";

const router = express.Router();

/**
 * @route GET /api/analytics/dashboard
 */
router.get("/dashboard", protect, async (req, res) => {
  try {
    const storeId = req.user.storeId;

    const sales = await prisma.sale.findMany({
      where: { storeId },
    });

    const totalSales = sales.reduce(
      (sum, s) => sum + s.totalAmount,
      0
    );

    const totalTransactions = sales.length;

    const totalProducts = await prisma.product.count({
      where: { storeId },
    });

    const lowStock = await prisma.product.count({
      where: {
        storeId,
        stockQuantity: { lt: 5 },
      },
    });

    res.json({
      totalSales,
      totalTransactions,
      totalProducts,
      lowStock,
      activeCashiers: 1, // placeholder for now
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Analytics error" });
  }
});

export default router;