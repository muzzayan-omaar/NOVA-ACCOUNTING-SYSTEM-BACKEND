import express from "express";
import protect from "../middleware/protect.js";
import { requireRole } from "../middleware/requireRole.js";

import {
  createUser,
  getUsers,
  updateUser,
  deleteUser,
} from "../controllers/userController.js";

const router = express.Router();

router.post("/", protect, requireRole(["OWNER"]), createUser);
router.get("/", protect, requireRole(["OWNER"]), getUsers);
router.patch("/:id", protect, requireRole(["OWNER"]), updateUser);
router.delete("/:id", protect, requireRole(["OWNER"]), deleteUser);

export default router;