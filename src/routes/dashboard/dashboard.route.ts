
import { Router } from "express";
import { getDashboardStats, getRecentOrders, getProductSummary, } from "../../controllers/dashboard/dashboard.controller";
import { authenticate } from "../../middleware/auth.middleware";
import { authorize } from "../../middleware/role.middleware";

const router = Router();

router.get(
  "/",
  authenticate,
  authorize("admin", "cashier"),
  getDashboardStats
);

router.get(
  "/recent-orders",
  authenticate,
  authorize("admin", "cashier"),
  getRecentOrders
);

router.get(
  "/product-summary",
  authenticate,
  authorize("admin", "cashier"),
  getProductSummary
);
export default router;
