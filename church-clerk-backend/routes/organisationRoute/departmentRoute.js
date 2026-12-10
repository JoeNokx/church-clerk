import express from "express";
const router = express.Router();
import {getAllDepartments, getSingleDepartment, createDepartment, updateDepartment, deleteDepartment, addMemberToDepartment, searchMembersToAddToDepartment, getDepartmentMembers, updateDepartmentMemberRole, removeMemberFromDepartment, addDepartmentMeeting, updateDepartmentMeeting, deleteDepartmentMeeting, getDepartmentMeetings} from "../../controllers/organisationController/departmentController.js"    
import {
  createDepartmentIndividualAttendance,
  getAllDepartmentIndividualAttendances,
  getSingleDepartmentIndividualAttendance,
  updateDepartmentIndividualAttendance,
  deleteDepartmentIndividualAttendance,
  getDepartmentCheckInLinkStatus,
  generateDepartmentCheckInLink,
  revokeDepartmentCheckInLink
} from "../../controllers/organisationController/departmentIndividualAttendanceController.js";
import { createDepartmentOffering, updateDepartmentOffering, deleteDepartmentOffering, getAllDepartmentOfferings } from "../../controllers/organisationController/departmentOfferingController.js";
import { createOrgContribution, getOrgContributions, updateOrgContribution, deleteOrgContribution } from "../../controllers/organisationController/organisationContributionController.js";
import { createScopedExpense, getScopedExpenses, updateScopedExpense, deleteScopedExpense, downloadScopedExpenseReceipt } from "../../controllers/scopedExpensesController.js";
import { getOrganisationKPI } from "../../controllers/organisationController/groupController.js";
import { backdatingGuard, conditionalImmutableGuard } from "../../middleware/financialGovernance.js";
import { uploadReceiptFile } from "../../middleware/uploadReceiptFile.js";
import { protect } from "../../middleware/authMiddleware.js";
import { setActiveChurch } from "../../middleware/activeChurchMiddleware.js";
import { readOnlyBranchGuard } from "../../middleware/readOnlyBranchesMiddleware.js";
import authorizeRoles from "../../middleware/roleMiddleware.js";
import { attachPermissions } from "../../middleware/attachPermissionsMiddleware.js";
import { requirePermission } from "../../middleware/permissionMiddleware.js";
import { deletionGuard } from "../../services/recordDependencyService.js";


router.get(
  "/departments",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "read"),
  getAllDepartments
);
router.get(
  "/departments/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "read"),
  getSingleDepartment
); 
router.post(
  "/departments",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "create"),
  createDepartment
);
router.put(
  "/departments/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "update"),
  updateDepartment
);
router.delete(
  "/departments/:id",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "delete"),
  deletionGuard("department"),
  deleteDepartment
);


router.post(
  "/departments/:id/members",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "update"),
  addMemberToDepartment
);
router.get(
  "/departments/:id/members/search",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "read"),
  searchMembersToAddToDepartment
);
router.get(
  "/departments/:id/members",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "read"),
  getDepartmentMembers
);
router.put(
  "/departments/:id/members/:memberId",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "update"),
  updateDepartmentMemberRole
);
router.delete(
  "/departments/:id/members/:memberId",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "update"),
  removeMemberFromDepartment
);


router.post(
  "/departments/:id/meetings",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "create"),
  addDepartmentMeeting
);
router.get(
  "/departments/:id/meetings",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "read"),
  getDepartmentMeetings
);
router.put(
  "/departments/:id/meetings/:meetingId",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "update"),
  updateDepartmentMeeting
);
router.delete(
  "/departments/:id/meetings/:meetingId",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "delete"),
  deleteDepartmentMeeting
);


router.post(
  "/departments/:departmentId/individual-attendances",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "create"),
  createDepartmentIndividualAttendance
);
router.get(
  "/departments/:departmentId/individual-attendances",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "read"),
  getAllDepartmentIndividualAttendances
);
router.get(
  "/departments/:departmentId/individual-attendances/:attendanceId",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "read"),
  getSingleDepartmentIndividualAttendance
);
router.put(
  "/departments/:departmentId/individual-attendances/:attendanceId",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "update"),
  updateDepartmentIndividualAttendance
);
router.delete(
  "/departments/:departmentId/individual-attendances/:attendanceId",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "delete"),
  deletionGuard("departmentIndividualAttendance", "attendanceId"),
  deleteDepartmentIndividualAttendance
);

router.get(
  "/departments/:departmentId/individual-attendances/:attendanceId/checkin-link",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "read"),
  getDepartmentCheckInLinkStatus
);
router.post(
  "/departments/:departmentId/individual-attendances/:attendanceId/checkin-link/generate",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "update"),
  generateDepartmentCheckInLink
);
router.delete(
  "/departments/:departmentId/individual-attendances/:attendanceId/checkin-link/revoke",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "update"),
  revokeDepartmentCheckInLink
);


router.post(
  "/departments/:departmentId/offerings",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "create"),
  backdatingGuard({ dateField: "date", module: "departmentOffering", entityType: "departmentOffering" }),
  createDepartmentOffering
);
router.get(
  "/departments/:departmentId/offerings",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "read"),
  getAllDepartmentOfferings
);
router.put(
  "/departments/:departmentId/offerings/:offeringId",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "update"),
  conditionalImmutableGuard(),
  updateDepartmentOffering
);


router.post(
  "/departments/:departmentId/contributions",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "create"),
  createOrgContribution
);
router.get(
  "/departments/:departmentId/contributions",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "read"),
  getOrgContributions
);
router.put(
  "/departments/:departmentId/contributions/:contributionId",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "update"),
  updateOrgContribution
);
router.delete(
  "/departments/:departmentId/contributions/:contributionId",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "delete"),
  deleteOrgContribution
);


router.post(
  "/departments/:departmentId/expenses",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "create"),
  uploadReceiptFile,
  backdatingGuard({ dateField: "date", module: "expenses", entityType: "generalExpense" }),
  createScopedExpense("department")
);
router.get(
  "/departments/:departmentId/expenses",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "read"),
  getScopedExpenses("department")
);
router.put(
  "/departments/:departmentId/expenses/:expenseId",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "update"),
  uploadReceiptFile,
  conditionalImmutableGuard(),
  updateScopedExpense("department")
);
router.get(
  "/departments/:departmentId/expenses/:expenseId/receipt/download",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "read"),
  downloadScopedExpenseReceipt("department")
);
router.delete(
  "/departments/:departmentId/expenses/:expenseId",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "delete"),
  conditionalImmutableGuard(),
  deleteScopedExpense("department")
);


router.get(
  "/departments/stats/kpi",
  protect,
  setActiveChurch,
  readOnlyBranchGuard,
  attachPermissions,
  authorizeRoles("superadmin", "churchclerkadmin"),
  requirePermission("organisation", "read"),
  getOrganisationKPI
);

export default router
