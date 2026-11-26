import { Router } from "express";
import { createOrder } from "../../controllers/order/order.controller";
import { authenticate } from "../../middleware/auth.middleware";
import { authorize } from "../../middleware/role.middleware";

const router = Router();

router.post(
  "/",
  authenticate,
  authorize("customer"),
  createOrder
);

export default router;