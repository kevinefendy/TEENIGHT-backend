import { Router } from "express";
import {
  createOrderPayment,
  checkPaymentStatus,
} from "../../controllers/payment/payment.controller";

import { authenticate } from "../../middleware/auth.middleware";
import { authorize } from "../../middleware/role.middleware";

const router = Router();

router.post(
  "/:orderId",
  authenticate,
  authorize("customer"),
  createOrderPayment
);

router.get(
  "/:orderId/status",
  authenticate,
  authorize("customer"),
  checkPaymentStatus
);

export default router;