import express from "express";

import protect from "../middleware/protect.js";
import authorize from "../middleware/authorize.js";

const router = express.Router();

router.get(
  "/owner-only",
  protect,
  authorize("OWNER"),
  (req, res) => {
    res.json({
      message: "Welcome Owner",
      user: req.user,
    });
  }
);

export default router;