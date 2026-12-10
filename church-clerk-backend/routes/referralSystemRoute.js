import express from "express";
import { getMyReferralCode, getReferralHistory, getMyReferrer } from "../controllers/referralSystemController.js";

import { protect } from "../middleware/authMiddleware.js";
import {setActiveChurch} from "../middleware/activeChurchMiddleware.js";
import {readOnlyBranchGuard} from "../middleware/readOnlyBranchesMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";   
import { attachPermissions } from "../middleware/attachPermissionsMiddleware.js";
import { requirePermission } from "../middleware/permissionMiddleware.js";


const router = express.Router();

router.get(
  "/my-referral-code",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("referrals", "read"),
  getMyReferralCode
);
router.get(
  "/my-referral-history",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("referrals", "read"),
  getReferralHistory
);

router.get(
  "/my-referrer",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "supportadmin", "churchclerkadmin"),
  requirePermission("referrals", "read"),
  getMyReferrer
);

export default router;
