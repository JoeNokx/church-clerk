import Church from "../models/churchModel.js";
import User from "../models/userModel.js";
import Member from "../models/memberModel.js";
import { CHURCH_ROLES, SYSTEM_ROLES } from "../config/roles.js";
import Role from "../models/roleModel.js";
import ActivityLog from "../models/activityLogModel.js";
import { generateDelegateToken } from "../utils/generateToken.js";
import { getRequestLocation } from "../utils/requestHelpers.js";
import ReferralHistory from "../models/referralModel/referralHistoryModel.js";
import ReferralCode from "../models/referralModel/referralCodeModel.js";
import AnnouncementWallet from "../models/announcementWalletModel.js";
import AnnouncementWalletTransaction from "../models/announcementWalletTransactionModel.js";
import AnnouncementMessageDelivery from "../models/announcementMessageDeliveryModel.js";
import SmsAllowance from "../models/billingModel/smsAllowanceModel.js";
import Subscription from "../models/billingModel/subscriptionModel.js";
import BillingHistory from "../models/billingModel/billingHistoryModel.js";
import Plan from "../models/billingModel/planModel.js";
import { purgeChurchData } from "../services/church/churchPurgeService.js";


// GET all churches in system
const getAllChurches = async (req, res) => {
  try {
    const { search = "", type = "" } = req.query;
    const hasPaging = Object.prototype.hasOwnProperty.call(req.query || {}, "page") ||
      Object.prototype.hasOwnProperty.call(req.query || {}, "limit");

    const filter = {};
    const safeType = String(type || "").trim();
    if (safeType) {
      filter.type = safeType;
    }

    const q = String(search || "").trim();
    if (q) {
      const regex = new RegExp(q, "i");
      filter.$or = [
        { name: regex },
        { email: regex },
        { phoneNumber: regex },
        { city: regex },
        { region: regex }
      ];
    }

    if (!hasPaging) {
      const churches = await Church.find(filter).sort({ createdAt: -1 }).lean();
      return res.status(200).json({
        message: "All churches fetched successfully",
        data: churches
      });
    }

    const { page = 1, limit = 25 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 25));
    const skip = (pageNum - 1) * limitNum;

    const totalResult = await Church.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(totalResult / limitNum));

    const churches = await Church.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    return res.status(200).json({
      message: "All churches fetched successfully",
      data: churches,
      pagination: {
        totalResult,
        totalPages,
        currentPage: pageNum,
        hasPrev: pageNum > 1,
        hasNext: pageNum < totalPages,
        prevPage: pageNum > 1 ? pageNum - 1 : null,
        nextPage: pageNum < totalPages ? pageNum + 1 : null,
        limit: limitNum
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// GET a single church in system (superadmin + supportadmin)
const getSystemChurchById = async (req, res) => {
  try {
    const { id } = req.params;
    const church = await Church.findById(id)
      .populate("createdBy", "fullName email")
      .lean();

    if (!church) {
      return res.status(404).json({ message: "Church not found" });
    }

    // Branches are churches whose parentChurch points at this church.
    const branches = await Church.find({ parentChurch: id })
      .select("name type pastor city region country phoneNumber email isActive memberCount createdAt")
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      message: "Church fetched successfully",
      data: { ...church, branches }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// GET all users in system (superadmin + supportadmin)
const getAllSystemUsers = async (req, res) => {
  try {
    const { page = 1, limit = 25, search = "", role = "", churchId = "", isActive = "" } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 25);
    const skip = (pageNum - 1) * limitNum;

    const filter = {};

    if (role) {
      filter.role = String(role);
    }

    if (churchId) {
      filter.church = churchId;
    }

    if (isActive === "true") {
      filter.isActive = true;
    } else if (isActive === "false") {
      filter.isActive = false;
    }

    if (search) {
      const regex = new RegExp(String(search), "i");
      filter.$or = [
        { fullName: regex },
        { email: regex },
        { phoneNumber: regex }
      ];
    }

    const totalResult = await User.countDocuments(filter);
    const users = await User.find(filter)
      .select("-password")
      .populate("church", "name type")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    const totalPages = Math.ceil(totalResult / limitNum) || 1;

    res.status(200).json({
      message: "System users fetched successfully",
      data: users,
      pagination: {
        totalResult,
        totalPages,
        currentPage: pageNum,
        hasPrev: pageNum > 1,
        hasNext: pageNum < totalPages,
        prevPage: pageNum > 1 ? pageNum - 1 : null,
        nextPage: pageNum < totalPages ? pageNum + 1 : null,
        limit: limitNum
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getSystemRoles = async (req, res) => {
  try {
    const dbRoles = await Role.find({ isActive: true }).select("key scope").lean();
    const dbSystemRoles = (dbRoles || [])
      .filter((r) => r?.scope === "system")
      .map((r) => String(r?.key || "").trim().toLowerCase())
      .filter(Boolean);
    const dbChurchRoles = (dbRoles || [])
      .filter((r) => r?.scope === "church")
      .map((r) => String(r?.key || "").trim().toLowerCase())
      .filter(Boolean);

    // Always merge built-in config roles with DB roles so built-in roles
    // never disappear from dropdowns when custom roles are added.
    const systemRoles = Array.from(new Set([...(SYSTEM_ROLES || []), ...dbSystemRoles]));
    const churchRoles = Array.from(new Set([...(CHURCH_ROLES || []), ...dbChurchRoles]));
    const allRoles = Array.from(new Set([...(systemRoles || []), ...(churchRoles || [])]));

    res.status(200).json({
      message: "Roles fetched successfully",
      data: {
        systemRoles,
        churchRoles,
        allRoles
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getSystemUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select("-password")
      .populate("church", "name type")
      .lean();

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({
      message: "User fetched successfully",
      data: user
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateSystemUser = async (req, res) => {
  try {
    const { role, isActive } = req.body || {};

    const target = await User.findById(req.params.id).select("church role").lean();
    if (!target) {
      return res.status(404).json({ message: "User not found" });
    }

    // A user with no church is a system account — managing system accounts
    // is the super admin's domain, regardless of any permission matrix.
    const targetScope = target.church ? "church" : "system";
    const actorIsSuper = String(req.user?.role || "").trim().toLowerCase() === "superadmin";
    if (targetScope === "system" && !actorIsSuper) {
      return res.status(403).json({ message: "Only the super admin can manage system admin accounts" });
    }

    const update = {};
    if (role !== undefined) {
      if (String(req.user?._id || "") === String(req.params.id)) {
        return res.status(403).json({ message: "You cannot change your own role" });
      }

      const nextRole = String(role || "").trim().toLowerCase();
      if (!nextRole) {
        return res.status(400).json({ message: "Invalid role" });
      }

      const isLegacy = [...SYSTEM_ROLES, ...CHURCH_ROLES].includes(nextRole);
      if (isLegacy) {
        const expectedScope = SYSTEM_ROLES.includes(nextRole) ? "system" : "church";
        if (expectedScope !== targetScope) {
          return res.status(400).json({ message: "Invalid role" });
        }
        const dbRole = await Role.findOne({ key: nextRole, scope: expectedScope }).select("_id isActive").lean();
        if (dbRole?._id && dbRole?.isActive === false) {
          return res.status(400).json({ message: "Invalid role" });
        }
        update.role = nextRole;
        update.roleRef = dbRole?._id || null;
      } else {
        // Custom roles must match the target's scope — a church user can
        // only get a church role (theirs or a global one), a system user
        // can only get a system role.
        const roleFilter = { key: nextRole, scope: targetScope, isActive: true };
        if (targetScope === "church") {
          roleFilter.$or = [{ church: target.church }, { church: null }];
        }
        const dbRole = await Role.findOne(roleFilter).select("_id").lean();
        if (!dbRole?._id) {
          return res.status(400).json({ message: "Invalid role" });
        }

        update.role = nextRole;
        update.roleRef = dbRole._id;
      }
    }

    if (isActive !== undefined) {
      if (String(req.user?._id || "") === String(req.params.id)) {
        return res.status(400).json({ message: "You cannot change your own account status" });
      }
      update.isActive = Boolean(isActive);
      if (isActive === false) {
        update.$inc = { tokenVersion: 1 }; // revoke issued sessions immediately
      }
    }

    // Never leave the system without a super admin — block demoting or
    // deactivating the last remaining one.
    const targetIsSuperAdmin = String(target.role || "").trim().toLowerCase() === "superadmin";
    const demoting = role !== undefined && String(role || "").trim().toLowerCase() !== "superadmin";
    const deactivating = isActive === false;
    if (targetIsSuperAdmin && (demoting || deactivating)) {
      const otherSupers = await User.countDocuments({
        _id: { $ne: target._id },
        role: "superadmin",
        isActive: { $ne: false }
      });
      if (otherSupers === 0) {
        return res.status(409).json({ message: "Cannot demote or deactivate the last super admin" });
      }
    }

    const user = await User.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true
    })
      .select("-password")
      .populate("church", "name type");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({
      message: "User updated successfully",
      data: user
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getSystemAuditLogs = async (req, res) => {
  try {
    const {
      search = "",
      module = "",
      action = "",
      role = "",
      churchId = "",
      status = "",
      dateFrom = "",
      dateTo = "",
      page = 1,
      limit = 20
    } = req.query;

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (safePage - 1) * safeLimit;

    const query = {};
    if (churchId) query.church = churchId;

    const q = String(search || "").trim();
    if (q) {
      const regex = new RegExp(q, "i");
      query.$or = [
        { userName: regex },
        { userRole: regex },
        { module: regex },
        { action: regex },
        { resource: regex },
        { path: regex },
        { ipAddress: regex },
        { deviceType: regex },
        { browser: regex },
        { os: regex },
        { model: regex },
        { userAgent: regex }
      ];
    }

    const moduleFilter = String(module || "").trim();
    if (moduleFilter) query.module = moduleFilter;

    const actionFilter = String(action || "").trim();
    if (actionFilter) query.action = actionFilter;

    const roleFilter = String(role || "").trim();
    if (roleFilter) query.userRole = roleFilter;

    const statusFilter = String(status || "").trim();
    if (statusFilter) query.status = statusFilter;

    const from = String(dateFrom || "").trim();
    const to = String(dateTo || "").trim();
    if (from || to) {
      const range = {};
      if (from) {
        const d = new Date(from);
        if (!Number.isNaN(d.getTime())) range.$gte = d;
      }
      if (to) {
        const d = new Date(to);
        if (!Number.isNaN(d.getTime())) {
          d.setHours(23, 59, 59, 999);
          range.$lte = d;
        }
      }
      if (Object.keys(range).length) {
        query.createdAt = range;
      }
    }

    const total = await ActivityLog.countDocuments(query);
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));

    const logs = await ActivityLog.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate("user", "fullName role")
      .populate("church", "name type")
      .lean();

    return res.status(200).json({
      message: "System activity logs fetched",
      logs,
      pagination: {
        total,
        totalPages,
        currentPage: safePage,
        limit: safeLimit,
        nextPage: safePage < totalPages ? safePage + 1 : null,
        prevPage: safePage > 1 ? safePage - 1 : null
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getSystemAuditLogById = async (req, res) => {
  try {
    const log = await ActivityLog.findById(req.params.id)
      .populate("user", "fullName role")
      .populate("church", "name type")
      .lean();

    if (!log) return res.status(404).json({ message: "Activity log not found" });

    return res.status(200).json({ message: "Activity log fetched", log });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getSystemReferralSummary = async (req, res) => {
  try {
    const totalReferrals = await ReferralHistory.countDocuments();
    const pendingReferrals = await ReferralHistory.countDocuments({ rewardStatus: "pending" });
    const rewardedReferrals = await ReferralHistory.countDocuments({ rewardStatus: "rewarded" });
    const totalCodes = await ReferralCode.countDocuments();

    return res.status(200).json({
      message: "Referral summary fetched",
      data: {
        totalReferrals,
        pendingReferrals,
        rewardedReferrals,
        totalCodes
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getSystemReferralHistory = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 25,
      status = "",
      referrerChurchId = "",
      search = ""
    } = req.query;

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
    const skip = (safePage - 1) * safeLimit;

    const query = {};
    const safeStatus = String(status || "").trim();
    if (safeStatus) query.rewardStatus = safeStatus;
    if (referrerChurchId) query.referrerChurch = referrerChurchId;

    const q = String(search || "").trim();
    if (q) {
      const regex = new RegExp(q, "i");
      query.referredChurchEmail = regex;
    }

    const total = await ReferralHistory.countDocuments(query);
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));

    const referrals = await ReferralHistory.find(query)
      .sort({ referredAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate("referrerChurch", "name email")
      .populate("referredChurch", "name email")
      .lean();

    return res.status(200).json({
      message: "Referral history fetched",
      data: referrals,
      pagination: {
        total,
        totalPages,
        currentPage: safePage,
        limit: safeLimit,
        nextPage: safePage < totalPages ? safePage + 1 : null,
        prevPage: safePage > 1 ? safePage - 1 : null
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const getDashboardStats = async (req, res) => {
  try {
    const now = new Date();
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

    const [
      totalChurches,
      churchesThisMonth,
      churchesPrevMonth,
      hqCount,
      branchCount,
      totalMembers,
      totalUsers,
      subStats,
      revenueThisMonth,
      revenuePrevMonth,
      revenueByMonth,
      planDist,
      recentChurches
    ] = await Promise.all([
      Church.countDocuments(),
      Church.countDocuments({ createdAt: { $gte: startOfThisMonth } }),
      Church.countDocuments({ createdAt: { $gte: startOfPrevMonth, $lte: endOfPrevMonth } }),
      Church.countDocuments({ type: "Headquarters" }),
      Church.countDocuments({ type: "Branch" }),
      Member.countDocuments(),
      User.countDocuments(),
      Subscription.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 }
          }
        }
      ]),
      BillingHistory.aggregate([
        { $match: { status: "paid", createdAt: { $gte: startOfThisMonth } } },
        { $group: { _id: null, total: { $sum: "$amount" } } }
      ]),
      BillingHistory.aggregate([
        { $match: { status: "paid", createdAt: { $gte: startOfPrevMonth, $lte: endOfPrevMonth } } },
        { $group: { _id: null, total: { $sum: "$amount" } } }
      ]),
      BillingHistory.aggregate([
        { $match: { status: "paid", createdAt: { $gte: new Date(now.getFullYear(), now.getMonth() - 5, 1) } } },
        {
          $group: {
            _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } },
            total: { $sum: "$amount" }
          }
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } }
      ]),
      Subscription.aggregate([
        { $match: { plan: { $ne: null } } },
        {
          $lookup: {
            from: "plans",
            localField: "plan",
            foreignField: "_id",
            as: "planDoc"
          }
        },
        { $unwind: { path: "$planDoc", preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: "$planDoc.name",
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } }
      ]),
      Church.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .select("name type email country city createdAt")
        .lean()
    ]);

    const statusMap = {};
    for (const s of subStats) {
      statusMap[String(s._id || "unknown").toLowerCase()] = s.count;
    }

    const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const revenueByMonthFormatted = revenueByMonth.map((r) => ({
      month: `${MONTH_NAMES[(r._id.month || 1) - 1]} ${r._id.year}`,
      amount: Math.round(Number(r.total || 0) * 100) / 100
    }));

    const planDistFormatted = planDist.map((p) => ({
      plan: String(p._id || "Unknown"),
      count: Number(p.count || 0)
    }));

    return res.status(200).json({
      message: "Dashboard stats fetched successfully",
      data: {
        churches: {
          total: totalChurches,
          thisMonth: churchesThisMonth,
          prevMonth: churchesPrevMonth,
          hq: hqCount,
          branches: branchCount
        },
        members: { total: totalMembers },
        users: { total: totalUsers },
        subscriptions: {
          active: statusMap["active"] || 0,
          trial: (statusMap["free trial"] || 0) + (statusMap["trialing"] || 0),
          pastDue: statusMap["past_due"] || 0,
          cancelled: statusMap["cancelled"] || 0,
          suspended: statusMap["suspended"] || 0,
          total: Object.values(statusMap).reduce((a, b) => a + b, 0)
        },
        revenue: {
          thisMonth: Math.round(Number(revenueThisMonth[0]?.total || 0) * 100) / 100,
          prevMonth: Math.round(Number(revenuePrevMonth[0]?.total || 0) * 100) / 100,
          currency: "GHS"
        },
        revenueByMonth: revenueByMonthFormatted,
        planDistribution: planDistFormatted,
        recentChurches
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const getGlobalAnnouncementWalletKpis = async (req, res) => {
  try {
    const [walletAgg, creditsAgg, totalTx, smsAgg, allowanceAgg] = await Promise.all([
      AnnouncementWallet.aggregate([
        { $group: { _id: null, totalWalletBalanceCredits: { $sum: "$balanceCredits" } } }
      ]),
      AnnouncementWalletTransaction.aggregate([
        {
          $match: {
            status: "success"
          }
        },
        {
          $group: {
            _id: null,
            totalCreditsIssued: {
              $sum: {
                $cond: [{ $eq: ["$type", "fund"] }, "$amountCredits", 0]
              }
            },
            totalCreditsUsed: {
              $sum: {
                $cond: [{ $eq: ["$type", "deduct"] }, { $multiply: ["$amountCredits", -1] }, 0]
              }
            },
            totalIncludedUsed: {
              $sum: {
                $cond: [{ $eq: ["$type", "deduct"] }, { $ifNull: ["$metadata.fromIncluded", 0] }, 0]
              }
            },
            totalWalletUsed: {
              $sum: {
                $cond: [{ $eq: ["$type", "deduct"] }, { $ifNull: ["$metadata.fromWallet", 0] }, 0]
              }
            }
          }
        }
      ]),
      AnnouncementWalletTransaction.countDocuments({ status: "success" }),
      AnnouncementMessageDelivery.aggregate([
        {
          $match: {
            channel: "sms",
            status: { $ne: "failed" }
          }
        },
        { $group: { _id: null, totalSmsSent: { $sum: 1 } } }
      ]),
      // Allowance aggregates across all churches for the current period.
      SmsAllowance.aggregate([
        {
          $group: {
            _id: null,
            totalIncludedGranted: { $sum: "$grantedCredits" },
            totalIncludedUsed: { $sum: "$usedCredits" },
            totalIncludedRemaining: {
              $sum: { $subtract: ["$grantedCredits", "$usedCredits"] }
            }
          }
        }
      ])
    ]);

    const totalWalletBalanceCredits = Number(walletAgg?.[0]?.totalWalletBalanceCredits || 0);
    const totalCreditsIssued = Number(creditsAgg?.[0]?.totalCreditsIssued || 0);
    const totalCreditsUsed = Number(creditsAgg?.[0]?.totalCreditsUsed || 0);
    const totalWalletTransactions = Number(totalTx || 0);
    const totalSmsSent = Number(smsAgg?.[0]?.totalSmsSent || 0);
    const totalIncludedGranted = Number(allowanceAgg?.[0]?.totalIncludedGranted || 0);
    const totalIncludedUsed = Number(allowanceAgg?.[0]?.totalIncludedUsed || 0);
    const totalIncludedRemaining = Number(allowanceAgg?.[0]?.totalIncludedRemaining || 0);
    const totalIncludedConsumedFromDeductions = Number(creditsAgg?.[0]?.totalIncludedUsed || 0);
    const totalWalletConsumedFromDeductions = Number(creditsAgg?.[0]?.totalWalletUsed || 0);

    return res.status(200).json({
      message: "Global wallet KPIs fetched",
      data: {
        // Wallet (purchased top-up) credits
        totalWalletBalanceCredits,
        totalCreditsIssued,
        totalCreditsUsed,
        totalWalletTransactions,
        totalSmsSent,
        // Subscription included (monthly allowance) credits — current period snapshot
        totalIncludedGranted,
        totalIncludedUsed,
        totalIncludedRemaining,
        // Consumption split across all deductions (historical)
        totalIncludedConsumedFromDeductions,
        totalWalletConsumedFromDeductions
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const listChurchSenderIdRequests = async (req, res) => {
  try {
    const { status = "pending", search = "", page = 1, limit = 25 } = req.query;

    const safeStatus = String(status || "").trim().toLowerCase();
    const safeSearch = String(search || "").trim();

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 25));
    const skip = (pageNum - 1) * limitNum;

    const filter = {
      sender_id: { $exists: true, $nin: [null, ""] }
    };

    if (safeStatus && safeStatus !== "all") {
      filter.sender_id_status = safeStatus;
    } else {
      filter.sender_id_status = { $in: ["pending", "approved", "rejected"] };
    }

    if (safeSearch) {
      const regex = new RegExp(safeSearch, "i");
      filter.$or = [
        { name: regex },
        { email: regex },
        { phoneNumber: regex },
        { city: regex },
        { region: regex },
        { sender_id: regex }
      ];
    }

    const totalResult = await Church.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(totalResult / limitNum));

    const rows = await Church.find(filter)
      .select(
        "name type email phoneNumber city region sender_id sender_id_status sender_id_requested_at sender_id_approved_at createdAt"
      )
      .sort({ sender_id_requested_at: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    return res.status(200).json({
      message: "Sender ID requests fetched",
      data: rows,
      pagination: {
        totalResult,
        totalPages,
        currentPage: pageNum,
        hasPrev: pageNum > 1,
        hasNext: pageNum < totalPages,
        prevPage: pageNum > 1 ? pageNum - 1 : null,
        nextPage: pageNum < totalPages ? pageNum + 1 : null,
        limit: limitNum
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const approveChurchSenderId = async (req, res) => {
  try {
    const id = String(req.params?.id || "").trim();
    if (!id) return res.status(400).json({ message: "Church id is required" });

    const church = await Church.findById(id);
    if (!church) return res.status(404).json({ message: "Church not found" });

    const senderId = String(church?.sender_id || "").trim();
    if (!senderId) {
      return res.status(400).json({ message: "Church has no sender ID to approve" });
    }

    const normalized = senderId.replace(/\s+/g, "").toUpperCase();
    if (normalized.length > 11) {
      return res.status(400).json({ message: "Sender ID must be at most 11 characters" });
    }
    if (!/^[A-Z0-9]{1,11}$/.test(normalized)) {
      return res.status(400).json({ message: "Sender ID must contain letters and numbers only (no spaces or symbols)" });
    }

    if (normalized !== senderId) {
      church.sender_id = normalized;
    }

    church.sender_id_status = "approved";
    church.sender_id_approved_at = new Date();
    await church.save();

    return res.status(200).json({
      message: "Sender ID approved",
      data: church
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const rejectChurchSenderId = async (req, res) => {
  try {
    const id = String(req.params?.id || "").trim();
    if (!id) return res.status(400).json({ message: "Church id is required" });

    const church = await Church.findById(id);
    if (!church) return res.status(404).json({ message: "Church not found" });

    church.sender_id_status = "rejected";
    church.sender_id_approved_at = null;
    await church.save();

    return res.status(200).json({
      message: "Sender ID rejected",
      data: church
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const suspendChurch = async (req, res) => {
  try {
    const id = String(req.params?.id || "").trim();
    if (!id) return res.status(400).json({ message: "Church id is required" });

    const reason = String(req.body?.reason || "").trim() || null;
    const suspendReasonVisible = req.body?.suspendReasonVisible !== false;

    const church = await Church.findByIdAndUpdate(
      id,
      { isActive: false, suspendedAt: new Date(), suspendReason: reason, suspendReasonVisible },
      { new: true }
    ).lean();

    if (!church) return res.status(404).json({ message: "Church not found" });

    return res.status(200).json({ message: "Church suspended", data: church });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const unsuspendChurch = async (req, res) => {
  try {
    const id = String(req.params?.id || "").trim();
    if (!id) return res.status(400).json({ message: "Church id is required" });

    const church = await Church.findByIdAndUpdate(
      id,
      { isActive: true, suspendedAt: null, suspendReason: null, suspendReasonVisible: true },
      { new: true }
    ).lean();

    if (!church) return res.status(404).json({ message: "Church not found" });

    return res.status(200).json({ message: "Church unsuspended", data: church });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const deleteChurch = async (req, res) => {
  try {
    const id = String(req.params?.id || "").trim();
    if (!id) return res.status(400).json({ message: "Church id is required" });

    const church = await Church.findById(id).select("_id").lean();
    if (!church) return res.status(404).json({ message: "Church not found" });

    // Wipe every church-scoped record first — the church doc goes
    // last so a failure partway through can simply be retried.
    const purged = await purgeChurchData(id);
    await Church.findByIdAndDelete(id);

    return res.status(200).json({
      message: "Church and all associated data deleted",
      data: { _id: id, purged }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const deleteSystemUser = async (req, res) => {
  try {
    const id = String(req.params?.id || "").trim();
    if (!id) return res.status(400).json({ message: "User id is required" });

    if (String(req.user?._id) === id) {
      return res.status(400).json({ message: "You cannot delete your own account" });
    }

    // Deleting a system admin account (one with no church) is reserved for
    // the super admin — same rule as updateSystemUser.
    const target = await User.findById(id).select("church role").lean();
    if (!target) return res.status(404).json({ message: "User not found" });
    if (!target.church && String(req.user?.role || "").trim().toLowerCase() !== "superadmin") {
      return res.status(403).json({ message: "Only the super admin can delete system admin accounts" });
    }

    // Never delete the last remaining super admin.
    if (String(target.role || "").trim().toLowerCase() === "superadmin") {
      const otherSupers = await User.countDocuments({
        _id: { $ne: target._id },
        role: "superadmin",
        isActive: { $ne: false }
      });
      if (otherSupers === 0) {
        return res.status(409).json({ message: "Cannot delete the last super admin" });
      }
    }

    const user = await User.findByIdAndDelete(id).lean();

    // Release the link from any member record pointing at this account.
    await Member.updateMany({ user: id }, { $unset: { user: 1 } });

    return res.status(200).json({ message: "User deleted", data: { _id: id } });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const verifyUserEmailByAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id).select("fullName email isEmailVerified").lean();
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    if (user.isEmailVerified === true) {
      return res.status(400).json({ message: "Email is already verified" });
    }
    await User.findByIdAndUpdate(id, { isEmailVerified: true, emailVerificationToken: null });
    return res.status(200).json({ message: `Email verified for ${user.fullName || user.email}` });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// POST /system-admin/churches/:id/delegate
// Issues a short-lived JWT that lets a system admin open the church-facing
// frontend as that church through a delegated session.
const delegateChurchSession = async (req, res) => {
  try {
    const { id } = req.params;
    const church = await Church.findById(id).lean();
    if (!church) {
      return res.status(404).json({ message: "Church not found" });
    }

    const adminUser = req.user;
    if (!adminUser) {
      return res.status(401).json({ message: "Not authorized" });
    }

    const token = generateDelegateToken(adminUser._id, church._id, undefined, adminUser.tokenVersion);

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const delegateUrl = `${frontendUrl}/dashboard?delegateToken=${encodeURIComponent(token)}&churchId=${encodeURIComponent(String(church._id))}`;

    // Audit log
    try {
      await ActivityLog.create({
        user: adminUser._id,
        userName: adminUser.fullName || adminUser.email || "System Admin",
        userRole: adminUser.role,
        church: church._id,
        action: "DELEGATE_CHURCH_SESSION",
        module: "system-admin",
        resource: String(church.name || ""),
        httpMethod: "POST",
        path: `/system-admin/churches/${id}/delegate`,
        description: `System admin ${adminUser.fullName || adminUser.email} opened a delegated session for church "${church.name}"`,
        ipAddress: req.ip || "",
        location: getRequestLocation(req),
        userAgent: String(req.headers["user-agent"] || ""),
        status: "Success"
      });
    } catch {
      // audit failure must not block delegation
    }

    return res.status(200).json({
      message: "Delegated session token issued",
      data: {
        token,
        churchId: String(church._id),
        churchName: church.name,
        delegateUrl
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export {
  getAllChurches,
  getSystemChurchById,
  suspendChurch,
  unsuspendChurch,
  deleteChurch,
  getAllSystemUsers,
  getDashboardStats,
  getSystemRoles,
  getSystemUserById,
  updateSystemUser,
  deleteSystemUser,
  getSystemAuditLogs,
  getSystemAuditLogById,
  getSystemReferralSummary,
  getSystemReferralHistory,
  getGlobalAnnouncementWalletKpis,
  listChurchSenderIdRequests,
  approveChurchSenderId,
  rejectChurchSenderId,
  verifyUserEmailByAdmin,
  delegateChurchSession
};