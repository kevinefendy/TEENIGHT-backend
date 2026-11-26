
import { Router } from "express";
import {
  createOrder,
  getAllOrders,
  getOrderDetail,
} from "../../controllers/order/order.controller";
import { updateOrderStatus, getMyOrders } from "../../controllers/order/order-management.controller";
import { authenticate } from "../../middleware/auth.middleware";
import { authorize } from "../../middleware/role.middleware";

const router = Router();

router.post("/", authenticate, authorize("customer"), createOrder);

router.get("/", authenticate, authorize("admin", "cashier"), getAllOrders);

router.get(
  "/my-orders",
  authenticate,
  authorize("customer"),
  getMyOrders
);

router.get("/:id", authenticate, authorize("admin", "cashier"), getOrderDetail);

router.patch(
  "/:id/status",
  authenticate,
  authorize("admin", "cashier"),
  updateOrderStatus
);
export default router;
