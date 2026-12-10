import express from "express";

import { protect } from "../../middleware/authMiddleware.js";
import { setActiveChurch } from "../../middleware/activeChurchMiddleware.js";
import authorizeRoles from "../../middleware/roleMiddleware.js"; 
import { attachPermissions } from "../../middleware/attachPermissionsMiddleware.js";
import { requirePermission } from "../../middleware/permissionMiddleware.js";
import { chargePaystackMobileMoney, initializePaystackPayment, verifyPaystackPayment, cancelPaystackPayment, getPaystackBanks } from "../../controllers/billingController/paystackController.js";
import { paystackWebhook } from "../../controllers/billingController/webhookController.js";
import { cancelSubscription, changePlan, undoCancellation } from "../../controllers/billingController/cancelPauseResumeSubscriptionController.js";
import { calculateUpgradeProration } from "../../controllers/billingController/prorationController.js";

import { getPublicExchangeRate } from "../../controllers/systemSettingsController.js";
import {
  chooseSubscription,
  upgradeTrialToPlan,
  getMySubscription,
  getAvailablePlans,
  getPublicPlans,
  downloadBillingInvoice,
  getMyBillingHistory,
  addMobileMoneyPaymentMethod,
  addCardPaymentMethod,
  addBankPaymentMethod,
  updatePaymentMethod,
  removePaymentMethod
} from "../../controllers/billingController/subscriptionController.js";

const router = express.Router();

const churchDashboardRoles = [
  "churchclerkadmin",
  
  
  "superadmin",
  "supportadmin"
];

router.get("/public/plans", getPublicPlans);
router.get("/public/exchange-rate", getPublicExchangeRate);


// -----------------------------
// 1. Choose subscription (trial or plan) AFTER church registration
// -----------------------------
router.post(
  "/subscriptions",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles("churchclerkadmin"),
  requirePermission("billing", "create"),
  chooseSubscription
);

// -----------------------------
// 2. Upgrade trial to plan immediately
// -----------------------------
router.post(
  "/subscriptions/upgrade",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles("churchclerkadmin"),
  requirePermission("billing", "create"),
  upgradeTrialToPlan
);

// -----------------------------
// 3. View subscription (for frontend banner etc)
// -----------------------------
router.get(
  "/subscriptions/me",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "read"),
  getMySubscription
);

router.get(
  "/plans",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "read"),
  getAvailablePlans
);

router.post(
  "/payments/paystack/initialize",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "create"),
  initializePaystackPayment
);

router.post(
  "/payments/paystack/mobile-money",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "create"),
  chargePaystackMobileMoney
);

router.post(
  "/payments/paystack/verify",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "create"),
  verifyPaystackPayment
);

router.post(
  "/payments/paystack/cancel",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "create"),
  cancelPaystackPayment
);

router.get(
  "/payments/paystack/banks",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "read"),
  getPaystackBanks
);

router.get(
  "/billing-history",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "read"),
  getMyBillingHistory
);

router.get(
  "/billing-history/:id/invoice",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "read"),
  downloadBillingInvoice
);

router.post(
  "/payment-methods/mobile-money",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "create"),
  addMobileMoneyPaymentMethod
);

router.post(
  "/payment-methods/card",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "create"),
  addCardPaymentMethod
);

router.post(
  "/payment-methods/bank",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "create"),
  addBankPaymentMethod
);

router.delete(
  "/payment-methods/:methodId",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "delete"),
  removePaymentMethod
);

router.put(
  "/payment-methods/:methodId",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "update"),
  updatePaymentMethod
);

router.post(
  "/subscriptions/change-plan",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "update"),
  changePlan
);

router.post(
  "/subscriptions/cancel",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "delete"),
  cancelSubscription
);

router.post(
  "/subscriptions/undo-cancel",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "update"),
  undoCancellation
);

router.get(
  "/subscriptions/upgrade/prorate",
  protect,
  setActiveChurch,
  attachPermissions,
  authorizeRoles(...churchDashboardRoles),
  requirePermission("billing", "read"),
  calculateUpgradeProration
);

router.post(
  "/webhooks/paystack",
  express.raw({
    type: "application/json",
    verify: (req, res, buf) => {
      req.rawBody = buf;
    }
  }),
  paystackWebhook
);

export default router;
