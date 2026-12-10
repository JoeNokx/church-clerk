import express from "express";
const router = express.Router();
import { createMyChurch, searchHeadquartersChurches, searchBranchChurches, getMyChurchProfile, updateMyChurchProfile, getMyBranches, getMyBranchesConsolidated, getMyBranchMembers, getMyBranchAttendance, getMyBranchFinances, getMyBranchPerformance, getActiveChurchContext, requestMyChurchSenderId, generateRegistrationToken, revokeRegistrationToken, getMyRegistrationToken, generateQrRegistrationToken, revokeQrRegistrationToken, getMyQrRegistrationToken } from "../controllers/churchController.js"
import { protect } from "../middleware/authMiddleware.js";
import { setActiveChurch } from "../middleware/activeChurchMiddleware.js";
import { readOnlyBranchGuard } from "../middleware/readOnlyBranchesMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";   
import { attachPermissions } from "../middleware/attachPermissionsMiddleware.js";
import { requirePermission } from "../middleware/permissionMiddleware.js";
import { uploadMemoryFile } from "../middleware/uploadMemoryFile.js";

router.get(
  "/churches/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("settingsChurchProfile", "read"),
  getMyChurchProfile
); 
router.post("/churches", protect, createMyChurch);
router.put(
  "/churches/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("settingsChurchProfile", "update"),
  uploadMemoryFile.single("logo"),
  updateMyChurchProfile
);
router.get(
  "/branches",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("branches", "read"),
  getMyBranches
);
router.get(
  "/branches/consolidated",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("branches", "read"),
  getMyBranchesConsolidated
);
router.get(
  "/branches/members",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("branches", "read"),
  getMyBranchMembers
);
router.get(
  "/branches/attendance",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("branches", "read"),
  getMyBranchAttendance
);
router.get(
  "/branches/finances",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("branches", "read"),
  getMyBranchFinances
);
router.get(
  "/branches/performance",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("branches", "read"),
  getMyBranchPerformance
);
router.get(
  "/active-context",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("settingsChurchProfile", "read"),
  getActiveChurchContext
);

router.post(
  "/sender-id/request",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("settingsChurchProfile", "update"),
  requestMyChurchSenderId
);

router.get("/churches", searchHeadquartersChurches);
router.get("/branch-churches", searchBranchChurches);

router.get(
  "/registration-link",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("settingsChurchProfile", "read"),
  getMyRegistrationToken
);

router.post(
  "/registration-link/generate",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("settingsChurchProfile", "update"),
  generateRegistrationToken
);

router.delete(
  "/registration-link/revoke",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("settingsChurchProfile", "update"),
  revokeRegistrationToken
);

router.get(
  "/registration-qr",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("settingsChurchProfile", "read"),
  getMyQrRegistrationToken
);

router.post(
  "/registration-qr/generate",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("settingsChurchProfile", "update"),
  generateQrRegistrationToken
);

router.delete(
  "/registration-qr/revoke",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("settingsChurchProfile", "update"),
  revokeQrRegistrationToken
);

export default router