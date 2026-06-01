import express from "express";
import prisma from "../lib/prisma.js";
import protect from "../middleware/protect.js";

const router = express.Router();

/**
 * PAYMENT BREAKDOWN SUMMARY
 */
router.get("/summary", protect, async (req, res) => {
  try {
    const storeId = req.user.storeId;

    const sales = await prisma.sale.findMany({
      where: { storeId },
      select: {
        totalAmount: true,
        paymentMethod: true,
        createdAt: true,
      },
    });

    let cash = 0;
    let mobile = 0;
    let credit = 0;

    for (const s of sales) {
      if (s.paymentMethod === "CASH") cash += s.totalAmount;
      if (s.paymentMethod === "MOBILE_MONEY") mobile += s.totalAmount;
      if (s.paymentMethod === "CREDIT") credit += s.totalAmount;
    }

    const total = cash + mobile + credit;

    res.json({
      cash,
      mobile,
      credit,
      total,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Payments summary failed" });
  }
});

export default router;