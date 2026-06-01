import express from "express";
import prisma from "../lib/prisma.js";
import protect from "../middleware/protect.js";

const router = express.Router();

/**
 * @route GET /api/analytics/dashboard
 */
router.get("/", protect, async (req, res) => {
  try {
    const storeId = req.user.storeId;

    const sales = await prisma.sale.findMany({
      where: { storeId },
      include: {
        saleItems: {
          include: { product: true },
        },
      },
    });

    // TOTAL REVENUE
    const totalRevenue = sales.reduce(
      (sum, s) => sum + s.totalAmount,
      0
    );

    // TOTAL TRANSACTIONS
    const totalTransactions = sales.length;

    // TODAY FILTER
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todaySales = sales.filter(
      (s) => new Date(s.createdAt) >= today
    );

    const todayRevenue = todaySales.reduce(
      (sum, s) => sum + s.totalAmount,
      0
    );

    // TOP PRODUCTS
    const productMap = {};

    for (const sale of sales) {
      for (const item of sale.saleItems) {
        if (!productMap[item.productId]) {
          productMap[item.productId] = {
            name: item.product.name,
            qty: 0,
          };
        }

        productMap[item.productId].qty += item.quantity;
      }
    }

    const topProducts = Object.values(productMap)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    // LOW STOCK ALERTS
    const lowStock = await prisma.product.findMany({
      where: {
        storeId,
        stockQuantity: { lt: 5 },
      },
      select: {
        id: true,
        name: true,
        stockQuantity: true,
      },
    });

    // CASHIERS SUMMARY
    const cashierMap = {};

    for (const sale of sales) {
      if (!cashierMap[sale.userId]) {
        cashierMap[sale.userId] = {
          total: 0,
          count: 0,
        };
      }

      cashierMap[sale.userId].total += sale.totalAmount;
      cashierMap[sale.userId].count += 1;
    }

    const cashierSummary = Object.entries(cashierMap).map(
      ([userId, data]) => ({
        userId,
        ...data,
      })
    );

    res.json({
      totalRevenue,
      totalTransactions,
      todayRevenue,
      todayTransactions: todaySales.length,
      topProducts,
      lowStock,
      cashierSummary,
    });
  } catch (err) {
    console.error("DASHBOARD ERROR:", err);
    res.status(500).json({ message: "Dashboard failed" });
  }
});

export default router;