import Member from "../models/memberModel.js";
import ServiceIndividualAttendance from "../models/serviceIndividualAttendanceModel.js";
import Program from "../models/programModel/programModel.js";
import GroupModel from "../models/organisationModel/groupModel.js";
import DepartmentModel from "../models/organisationModel/departmentModel.js";
import MinistryModel from "../models/organisationModel/ministryModel.js";
import CellModel from "../models/organisationModel/cellModel.js";
import Visitor from "../models/visitorsModel.js";
import OutreachEvent from "../models/outreachModel/outreachEventModel.js";
import OutreachProspect from "../models/outreachModel/outreachProspectModel.js";
import OutreachFollowUp from "../models/outreachModel/outreachFollowUpModel.js";
import OutreachTeam from "../models/outreachModel/outreachTeamModel.js";
import CareCase from "../models/memberCareModel/careCaseModel.js";
import CareVisit from "../models/memberCareModel/careVisitModel.js";
import PastoralAppointment from "../models/memberCareModel/pastoralAppointmentModel.js";
import Announcement from "../models/announcementModel.js";
import TitheIndividual from "../models/financeModel/tithesModel/titheIndividualModel.js";
import Budget from "../models/financeModel/budgetingModel.js";
import ChurchProject from "../models/financeModel/projectModel/churchProjectModel.js";
import SpecialFund from "../models/financeModel/specialFundModel.js";
import Offering from "../models/financeModel/offeringModel.js";
import WelfareContribution from "../models/financeModel/welfareModel/welfareContributionModel.js";
import Pledge from "../models/financeModel/pledgeModel/pledgeModel.js";
import BusinessVenture from "../models/financeModel/businessModel/businessVenturesModel.js";
import Expense from "../models/financeModel/incomeExpenseModel/expenseModel.js";
import FinancialStatement from "../models/financeModel/financialStatementModel.js";

const hasData = async (Model, churchId) => {
  try {
    return (await Model.countDocuments({ church: churchId })) > 0;
  } catch {
    return false;
  }
};

export const detectTrialFeatureUsage = async (churchId) => {
  const [
    members, attendance, visitors, programs,
    groups, departments, ministries, cells,
    outreachEvents, outreachProspects, outreachFollowUps, outreachTeams,
    careCases, careVisits, pastoralAppointments,
    announcements, tithes, budgeting,
    projects, specialFunds, offerings,
    welfare, pledges, businessVentures,
    expenses, financialStatement
  ] = await Promise.all([
    hasData(Member, churchId),
    hasData(ServiceIndividualAttendance, churchId),
    hasData(Visitor, churchId),
    hasData(Program, churchId),
    hasData(GroupModel, churchId),
    hasData(DepartmentModel, churchId),
    hasData(MinistryModel, churchId),
    hasData(CellModel, churchId),
    hasData(OutreachEvent, churchId),
    hasData(OutreachProspect, churchId),
    hasData(OutreachFollowUp, churchId),
    hasData(OutreachTeam, churchId),
    hasData(CareCase, churchId),
    hasData(CareVisit, churchId),
    hasData(PastoralAppointment, churchId),
    hasData(Announcement, churchId),
    hasData(TitheIndividual, churchId),
    hasData(Budget, churchId),
    hasData(ChurchProject, churchId),
    hasData(SpecialFund, churchId),
    hasData(Offering, churchId),
    hasData(WelfareContribution, churchId),
    hasData(Pledge, churchId),
    hasData(BusinessVenture, churchId),
    hasData(Expense, churchId),
    hasData(FinancialStatement, churchId)
  ]);

  const used = [];
  if (members) used.push("Members");
  if (attendance || visitors) used.push("Attendance");
  if (programs) used.push("ProgramsEvents");
  if (groups || departments || ministries || cells) used.push("Organisations");
  if (outreachEvents || outreachProspects || outreachFollowUps || outreachTeams) used.push("Outreach");
  if (careCases || careVisits || pastoralAppointments) used.push("MemberCare");
  if (announcements) used.push("Announcements");
  if (tithes) used.push("Tithe");
  if (budgeting) used.push("Budgeting");
  if (projects) used.push("ChurchProjects");
  if (specialFunds) used.push("SpecialFunds");
  if (offerings) used.push("Offerings");
  if (welfare) used.push("Welfare");
  if (pledges) used.push("Pledges");
  if (businessVentures) used.push("BusinessVentures");
  if (expenses) used.push("Expenses");
  if (financialStatement) used.push("FinancialStatement");

  return used;
};

export const FEATURE_ROUTE_MAP = [
  // member-care must precede member — its prefix is a superset.
  { feature: "MemberCare",       prefixes: ["/api/v1/member-care"] },
  { feature: "Members",          prefixes: ["/api/v1/member"] },
  { feature: "Attendance",       prefixes: ["/api/v1/attendance"] },
  { feature: "ProgramsEvents",   prefixes: ["/api/v1/program"] },
  { feature: "Organisations",    prefixes: ["/api/v1/organisations"] },
  { feature: "Outreach",         prefixes: ["/api/v1/outreach"] },
  { feature: "Announcements",    prefixes: ["/api/v1/announcement"] },
  { feature: "Tithe",            prefixes: ["/api/v1/tithe"] },
  { feature: "Budgeting",        prefixes: ["/api/v1/budgeting"] },
  { feature: "ChurchProjects",   prefixes: ["/api/v1/church-project"] },
  { feature: "SpecialFunds",     prefixes: ["/api/v1/special-fund"] },
  { feature: "Offerings",        prefixes: ["/api/v1/offering"] },
  { feature: "Welfare",          prefixes: ["/api/v1/welfare"] },
  { feature: "Pledges",          prefixes: ["/api/v1/pledge"] },
  { feature: "BusinessVentures", prefixes: ["/api/v1/business-ventures"] },
  { feature: "Expenses",         prefixes: ["/api/v1/expense", "/api/v1/income", "/api/v1/general-expenses"] },
  { feature: "FinancialStatement", prefixes: ["/api/v1/financial-statement"] },
  { feature: "ReportsAnalytics", prefixes: ["/api/v1/reports-analytics"] }
];

export const isFeatureEnabledInPlan = (planFeatures, moduleKey) => {
  const f = planFeatures || {};
  switch (moduleKey) {
    case "Members":          return Boolean(f.members);
    case "Attendance":       return Boolean(f.attendance);
    case "ProgramsEvents":   return Boolean(f.programsEvents);
    case "Organisations":    return Boolean(f.organisations || f.ministries);
    // Plans created before the outreach feature existed have no `outreach`
    // key — treat undefined as allowed so existing plans are unaffected.
    // Admins can explicitly set it to false to gate the module.
    case "Outreach":         return f.outreach !== false;
    case "MemberCare":       return f.memberCare !== false;
    case "Announcements":    return Boolean(f.announcements || f.announcement);
    case "Tithe":            return Boolean(f.tithes);
    case "Budgeting":        return Boolean(f.budgeting || f.financeModule);
    case "ChurchProjects":   return Boolean(f.churchProjects || f.fundraising);
    case "SpecialFunds":     return Boolean(f.specialFunds || f.specialFund);
    case "Offerings":        return Boolean(f.offerings);
    case "Welfare":          return Boolean(f.welfare);
    case "Pledges":          return Boolean(f.pledges || f.fundraising);
    case "BusinessVentures": return Boolean(f.businessVentures);
    case "Expenses":         return Boolean(f.expenses);
    case "FinancialStatement": return Boolean(f.financialStatement);
    case "ReportsAnalytics": return Boolean(f.reportsAnalytics);
    default:                 return true;
  }
};
