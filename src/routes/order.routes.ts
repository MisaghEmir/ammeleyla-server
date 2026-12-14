
import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware";
import {
  createOrderController,
  getMyOrdersController,
  getMyOrderByIdController,
  cancelMyOrderController,
} from "../controllers/order.controller";

const router = Router();

router.use(authMiddleware);

router.post("/", createOrderController);
router.get("/my", getMyOrdersController);
router.get("/:id", getMyOrderByIdController);
router.patch("/:id/cancel", cancelMyOrderController);

export default router;
