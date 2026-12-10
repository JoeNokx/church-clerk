import express from "express";
const router = express.Router();

import { protect } from "../middleware/authMiddleware.js";
import { setActiveChurch } from "../middleware/activeChurchMiddleware.js";
import { attachBillingBanner } from "../middleware/expiryWarningMiddleware.js";
import { readOnlyBranchGuard } from "../middleware/readOnlyBranchesMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
import { attachPermissions } from "../middleware/attachPermissionsMiddleware.js";
import { requirePermission, requireAnyPermission } from "../middleware/permissionMiddleware.js";
import { deletionGuard } from "../services/recordDependencyService.js";

import {
  getAllOutreachEvents, getOutreachEventById, createOutreachEvent,
  updateOutreachEvent, deleteOutreachEvent, getOutreachKPI,
} from "../controllers/outreachController/outreachEventController.js";

import {
  getAllProspects, getProspectsByEvent, getProspectById,
  checkDuplicate, createProspect, createProspectDirect, updateProspect,
  assignFollowUpWorker, convertToMember, markAsVisitor, deleteProspect,
} from "../controllers/outreachController/outreachProspectController.js";

import {
  getAllFollowUps, getFollowUpsStats, getFollowUpsByEvent,
  getFollowUpsByProspect, createFollowUp, createMemberFollowUp, createVisitorFollowUp, updateFollowUp, deleteFollowUp,
} from "../controllers/outreachController/outreachFollowUpController.js";

import {
  getOutreachAnalytics, getTeamStats,
} from "../controllers/outreachController/outreachAnalyticsController.js";

import {
  getTeams, getTeamById, createTeam, updateTeam, deleteTeam,
} from "../controllers/outreachController/outreachTeamController.js";

import {
  createOutreachSupport, getOutreachSupport, updateOutreachSupport,
  searchPeopleForSupport,
} from "../controllers/outreachController/outreachSupportController.js";

import {
  createScopedExpense, getScopedExpenses, updateScopedExpense,
  deleteScopedExpense, downloadScopedExpenseReceipt,
} from "../controllers/scopedExpensesController.js";

import { uploadReceiptFile } from "../middleware/uploadReceiptFile.js";
import { backdatingGuard, conditionalImmutableGuard } from "../middleware/financialGovernance.js";

const readRoles = ["superadmin", "supportadmin", "churchclerkadmin"];
const writeRoles = ["superadmin", "churchclerkadmin"];
const deleteRoles = ["superadmin", "churchclerkadmin"];

const bm = [protect, attachPermissions, setActiveChurch, readOnlyBranchGuard, attachBillingBanner];
const R = [...bm, authorizeRoles(...readRoles), requirePermission("outreach", "read")];
const W = [...bm, authorizeRoles(...writeRoles), requirePermission("outreach", "create")];
const U = [...bm, authorizeRoles(...writeRoles), requirePermission("outreach", "update")];
const D = [...bm, authorizeRoles(...deleteRoles), requirePermission("outreach", "delete")];

// Follow-ups live under Followup & Care but share this engine — either
// module's permission grants access. The event list is also needed by the
// follow-up form's event picker.
const FR = [...bm, authorizeRoles(...readRoles), requireAnyPermission([["outreach", "read"], ["memberCare", "read"]])];
const FW = [...bm, authorizeRoles(...writeRoles), requireAnyPermission([["outreach", "create"], ["memberCare", "create"]])];
const FU = [...bm, authorizeRoles(...writeRoles), requireAnyPermission([["outreach", "update"], ["memberCare", "update"]])];
const FD = [...bm, authorizeRoles(...deleteRoles), requireAnyPermission([["outreach", "delete"], ["memberCare", "delete"]])];

// ── Events ────────────────────────────────────────────────────────
router.get("/events/kpi", ...R, getOutreachKPI);
router.get("/events", ...FR, getAllOutreachEvents);
router.get("/events/:id", ...R, getOutreachEventById);
router.post("/events", ...W, createOutreachEvent);
router.put("/events/:id", ...U, updateOutreachEvent);
router.delete("/events/:id", ...D, deletionGuard("outreachEvent"), deleteOutreachEvent);

// ── Prospects (cross-event) ───────────────────────────────────────
router.get("/prospects/check-duplicate", ...R, checkDuplicate);
router.get("/prospects", ...R, getAllProspects);
router.post("/prospects", ...W, createProspectDirect);
router.get("/prospects/:prospectId", ...R, getProspectById);
router.put("/prospects/:prospectId", ...U, updateProspect);
router.delete("/prospects/:prospectId", ...D, deletionGuard("outreachProspect", "prospectId"), deleteProspect);
router.post("/prospects/:prospectId/assign-worker", ...U, assignFollowUpWorker);
router.post("/prospects/:prospectId/convert-to-member", ...U, convertToMember);
router.post("/prospects/:prospectId/mark-as-visitor", ...U, markAsVisitor);

// ── Prospects (nested under events) ──────────────────────────────
router.get("/events/:eventId/prospects", ...R, getProspectsByEvent);
router.post("/events/:eventId/prospects", ...W, createProspect);
router.put("/events/:eventId/prospects/:prospectId", ...U, updateProspect);
router.delete("/events/:eventId/prospects/:prospectId", ...D, deletionGuard("outreachProspect", "prospectId"), deleteProspect);

// ── Follow-ups ────────────────────────────────────────────────────
router.get("/follow-ups/stats", ...FR, getFollowUpsStats);
router.get("/follow-ups", ...FR, getAllFollowUps);
router.get("/events/:eventId/follow-ups", ...FR, getFollowUpsByEvent);
router.get("/prospects/:prospectId/follow-ups", ...FR, getFollowUpsByProspect);
router.post("/prospects/:prospectId/follow-ups", ...FW, createFollowUp);
router.post("/follow-ups/members/:memberId", ...FW, createMemberFollowUp);
// Same handler as the attendance route — creating a visitor follow-up from
// the follow-up tab is a followup & care action, not a visitors-register action.
router.post("/follow-ups/visitors/:visitorId", ...FW, createVisitorFollowUp);
router.put("/follow-ups/:followUpId", ...FU, updateFollowUp);
router.delete("/follow-ups/:followUpId", ...FD, deletionGuard("outreachFollowUp", "followUpId"), deleteFollowUp);

// ── Support (nested under events) ─────────────────────────────────
router.get("/events/:eventId/support/people/search", ...R, searchPeopleForSupport);
router.get("/events/:eventId/support", ...R, getOutreachSupport);
router.post("/events/:eventId/support", ...W, backdatingGuard({ dateField: "date", module: "outreach", entityType: "outreachSupport" }), createOutreachSupport);
router.put("/events/:eventId/support/:supportId", ...U, conditionalImmutableGuard(), updateOutreachSupport);

// ── Expenses (nested under events) ────────────────────────────────
router.post(
  "/events/:eventId/expenses",
  ...W,
  uploadReceiptFile,
  backdatingGuard({ dateField: "date", module: "expenses", entityType: "generalExpense" }),
  createScopedExpense("outreach")
);
router.get("/events/:eventId/expenses", ...R, getScopedExpenses("outreach"));
router.put(
  "/events/:eventId/expenses/:expenseId",
  ...U,
  uploadReceiptFile,
  conditionalImmutableGuard(),
  updateScopedExpense("outreach")
);
router.get(
  "/events/:eventId/expenses/:expenseId/receipt/download",
  ...R,
  downloadScopedExpenseReceipt("outreach")
);
router.delete(
  "/events/:eventId/expenses/:expenseId",
  ...D,
  conditionalImmutableGuard(),
  deleteScopedExpense("outreach")
);

// ── Analytics ─────────────────────────────────────────────────────
router.get("/analytics", ...R, getOutreachAnalytics);
router.get("/teams/stats", ...R, getTeamStats);

// ── Outreach Teams ────────────────────────────────────────────────
router.get("/outreach-teams", ...R, getTeams);
router.get("/outreach-teams/:teamId", ...R, getTeamById);
router.post("/outreach-teams", ...W, createTeam);
router.put("/outreach-teams/:teamId", ...U, updateTeam);
router.delete("/outreach-teams/:teamId", ...D, deletionGuard("outreachTeam", "teamId"), deleteTeam);

export default router;
