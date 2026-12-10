import express from "express";
import rateLimit from "express-rate-limit";
const router = express.Router();
import {getAllAnnouncements, getSingleAnnouncement, createAnnouncement, updateAnnouncement, deleteAnnouncement} from "../controllers/announcementController.js";
import {
  getWallet,
  getWalletTransactions,
  initiateWalletFunding,
  verifyWalletFunding,
  paystackWalletWebhook
} from "../controllers/announcementWalletController.js";
import {
  createMessage,
  estimateMessageCost,
  getMessages,
  getMessageDeliveryReport,
  updateScheduledMessage,
  deleteScheduledMessage,
  cancelScheduledMessage,
  resendFailedDelivery,
  africasTalkingDeliveryReport
} from "../controllers/announcementMessagingController.js";
import {
  getTemplates,
  createTemplate,
  updateTemplate,
  deleteTemplate
} from "../controllers/announcementTemplateController.js";
import {
  getAutomations,
  createAutomation,
  updateAutomation,
  deleteAutomation
} from "../controllers/announcementAutomationController.js";
import { protect } from "../middleware/authMiddleware.js";
import { setActiveChurch } from "../middleware/activeChurchMiddleware.js";
import { readOnlyBranchGuard } from "../middleware/readOnlyBranchesMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
import { attachPermissions } from "../middleware/attachPermissionsMiddleware.js";
import { requirePermission } from "../middleware/permissionMiddleware.js";
import { deletionGuard } from "../services/recordDependencyService.js";

router.post(
  "/wallet/webhooks/paystack",
  express.raw({
    type: "application/json",
    verify: (req, res, buf) => {
      req.rawBody = buf;
    }
  }),
  paystackWalletWebhook
);

// Africa's Talking delivery report callback — public, no auth
// AT may send form-urlencoded data, so parse it here
// Rate limited to prevent abuse while allowing legitimate bulk callbacks
const deliveryReportLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many delivery report callbacks. Please try again later." }
});

router.post(
  "/sms/delivery-report",
  deliveryReportLimiter,
  express.urlencoded({ extended: true, limit: "50kb" }),
  africasTalkingDeliveryReport
);

router.get(
  "/announcements",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "read"),
  getAllAnnouncements
);
router.get(
  "/announcements/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "read"),
  getSingleAnnouncement
);
router.post(
  "/announcements",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "create"),
  createAnnouncement
);
router.put(
  "/announcements/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "update"),
  updateAnnouncement
);
router.delete(
  "/announcements/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "delete"),
  deleteAnnouncement
);

router.get(
  "/wallet",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "read"),
  getWallet
);

router.get(
  "/wallet/transactions",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "read"),
  getWalletTransactions
);

router.post(
  "/wallet/fund/initiate",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "create"),
  initiateWalletFunding
);

router.post(
  "/wallet/fund/verify",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "create"),
  verifyWalletFunding
);

router.post(
  "/messages",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "create"),
  createMessage
);

router.post(
  "/messages/estimate",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "read"),
  estimateMessageCost
);

router.get(
  "/messages",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "read"),
  getMessages
);

router.get(
  "/messages/:id/report",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "read"),
  getMessageDeliveryReport
);

router.put(
  "/messages/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "update"),
  updateScheduledMessage
);

router.delete(
  "/messages/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "delete"),
  deletionGuard("announcementMessage"),
  deleteScheduledMessage
);

router.post(
  "/messages/:id/cancel",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "update"),
  cancelScheduledMessage
);

router.post(
  "/deliveries/:id/resend",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "update"),
  resendFailedDelivery
);

router.get(
  "/automations",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "read"),
  getAutomations
);

router.post(
  "/automations",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "create"),
  createAutomation
);

router.put(
  "/automations/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "update"),
  updateAutomation
);

router.delete(
  "/automations/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "delete"),
  deleteAutomation
);

router.get(
  "/templates",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "read"),
  getTemplates
);

router.post(
  "/templates",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "create"),
  createTemplate
);

router.put(
  "/templates/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "update"),
  updateTemplate
);

router.delete(
  "/templates/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("announcements", "delete"),
  deleteTemplate
);

export default router