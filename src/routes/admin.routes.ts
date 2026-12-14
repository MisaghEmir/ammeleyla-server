
import { Router } from "express";

import {
  getAdminDashboard,
  getAdminOrders,
  getAdminOrderById,
  updateAdminOrderStatus,
} from "../controllers/admin.controller";

import { authMiddleware } from "../middlewares/auth.middleware";
import { adminMiddleware } from "../middlewares/admin.middleware";

const router = Router();

router.use(authMiddleware, adminMiddleware);

router.get("/dashboard", getAdminDashboard);
router.get("/orders", getAdminOrders);
router.get("/orders/:id", getAdminOrderById);
router.patch("/orders/:id/status", updateAdminOrderStatus);

export default router;
