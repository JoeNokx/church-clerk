import Church from "../models/churchModel.js";
import User from "../models/userModel.js";
import Member from "../models/memberModel.js";
import { getChurchPrefix, generateMemberId, takeMemberSerial, releaseMemberSerial } from "../utils/memberHelpers.js";
import cloudinary from "../config/cloudinary.js";
import Subscription from "../models/billingModel/subscriptionModel.js";
import { sendEmail } from "../services/emailService.js";
import { validatePhoneNumber } from "../utils/validatePhoneNumber.js";
import { AFRICAN_CURRENCY_CODES } from "../utils/africanCurrencies.js";
import { isCurrencyLockedForChurch } from "../utils/isCurrencyLockedForChurch.js";
import { getWelcomeEmailTemplate } from "../utils/emailTemplates.js";
import { buildPaginationParams, buildPaginationResponse } from "../utils/paginationHelper.js";
import { buildSearchQuery } from "../utils/searchHelper.js";
import { escapeRegex } from "../utils/csvParser.js";
import { handleReferralCode, assignUserRole, createReferralCodeForChurch } from "../services/church/churchCreationService.js";
import { getBranchesPaginated, getBranchKPIs, getBranchesConsolidated, getBranchMembers, getBranchAttendanceRecords, getBranchFinances, getBranchPerformance } from "../services/church/branchService.js";
import { isSystemViewer } from "../utils/resolvePermissions.js";

const createMyChurch = async (req, res) => {
  try {
    if (req.user?.isEmailVerified === false) {
      return res.status(403).json({
        message: "Please verify your email to continue.",
        needsEmailVerification: true
      });
    }

    const {
      name,
      type,
      parentChurchId,
      branchIds,
      phoneNumber,
      pastor,
      email,
      streetAddress,
      city,
      region,
      country,
      currency,
      foundedDate,
      referralCodeInput,
      registerAsMember
    } = req.body;

    if (!name || !type || !phoneNumber || !pastor || !city) {
      return res.status(400).json({
        message: "Church name, pastor, city, phone number and type are required"
      });
    }

    let validatedPhoneNumber;
    try {
      validatedPhoneNumber = validatePhoneNumber(phoneNumber, "GH");
    } catch (e) {
      return res.status(400).json({ message: e?.message || "Invalid phone number" });
    }

    let parentChurch = null;
    if (type === "Branch" && parentChurchId) {
      const hq = await Church.findById(parentChurchId);
      if (!hq || hq.type !== "Headquarters") {
        return res.status(400).json({ message: "Invalid HQ selected" });
      }
      parentChurch = hq._id;
    }

    if (type !== "Branch") {
      parentChurch = null;
    }

    const requestedCurrency = String(currency || "").trim().toUpperCase();
    const finalCurrency = requestedCurrency || "GHS";
    if (!AFRICAN_CURRENCY_CODES.includes(finalCurrency)) {
      return res.status(400).json({ message: "Currency must be an African currency" });
    }

    const church = await Church.create({
      name,
      type,
      parentChurch,
      phoneNumber: validatedPhoneNumber,
      pastor,
      email,
      streetAddress,
      city,
      region,
      country,
      currency: finalCurrency,
      foundedDate,
      referralCodeInput,
      createdBy: req.user._id
    });

    await createReferralCodeForChurch({ churchId: church._id, churchName: name });

    try {
      await handleReferralCode({ churchId: church._id, referralCodeInput, email });
    } catch (e) {
      return res.status(400).json({ message: e.message });
    }

    if (type === "Headquarters" && Array.isArray(branchIds) && branchIds.length) {
      // Only unclaimed branches can be adopted — never re-parent a branch that
      // already belongs to another headquarters.
      await Church.updateMany(
        { _id: { $in: branchIds }, type: "Branch", parentChurch: null },
        { $set: { parentChurch: church._id } }
      );
    }

    const updatedUser = await assignUserRole({ userId: req.user._id, churchId: church._id, currentRole: req.user.role });

    // If the registrant opted in, seed them as the church's first member —
    // they can complete the rest of the profile from the members page.
    let registeredMember = null;
    if (registerAsMember) {
      try {
        const nameParts = String(req.user?.fullName || "").trim().split(/\s+/).filter(Boolean);
        const firstName = nameParts[0] || "Member";
        const lastName = nameParts.slice(1).join(" ") || "—";

        let memberPhone = validatedPhoneNumber;
        try {
          memberPhone = validatePhoneNumber(req.user?.phoneNumber || "", "GH");
        } catch { /* fall back to the church phone just validated */ }

        const memberPrefix = await getChurchPrefix(church._id);
        const issuedSerial = await takeMemberSerial(church._id);
        const memberId = generateMemberId(memberPrefix || "CH", issuedSerial - 1);

        try {
          registeredMember = await Member.create({
            memberId,
            firstName,
            lastName,
            email: req.user?.email,
            phoneNumber: memberPhone,
            status: "active",
            church: church._id,
            createdBy: req.user._id
          });
        } catch (memberErr) {
          if (memberErr?.code !== 11000 && memberErr?.errorResponse?.code !== 11000) {
            await releaseMemberSerial(church._id, issuedSerial).catch(() => {});
          }
          throw memberErr;
        }

        const totalMembers = await Member.countDocuments({ church: church._id });
        await Church.findByIdAndUpdate(church._id, { memberCount: totalMembers });
      } catch (memberErr) {
        // Member seeding is best-effort — never fail church creation over it.
        console.error("[createMyChurch] member seed failed:", memberErr?.message || memberErr);
      }
    }

    try {
      const recipient = updatedUser?.email || req.user?.email;
      if (recipient) {
        await sendEmail({
          to: recipient,
          subject: "Welcome to Church Clerk",
          html: getWelcomeEmailTemplate(updatedUser?.fullName || req.user?.fullName || "", church?.name || "")
        });
      }
    } catch {
      void 0;
    }

    return res.status(201).json({
      message: "Church created successfully. You now belong to a church.",
      churchId: church._id,
      type: church.type,
      parentChurch: church.parentChurch,
      user: {
        userId: updatedUser._id,
        fullName: updatedUser.fullName,
        church: updatedUser.church
      },
      member: registeredMember ? { memberId: registeredMember.memberId } : null
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const searchBranchChurches = async (req, res) => {
  try {
    const { search = "", excludeId } = req.query;
    const term = String(search || "").trim();
    if (term.length < 2) return res.status(200).json([]);

    const filter = {
      type: "Branch",
      name: { $regex: escapeRegex(term), $options: "i" }
    };

    if (excludeId) filter._id = { $ne: excludeId };

    const churches = await Church.find(filter)
      .select("_id name city region parentChurch")
      .populate("parentChurch", "name city")
      .limit(10)
      .lean();

    if (!churches.length) return res.status(200).json({ message: "No branch matched your search" });

    return res.status(200).json(churches);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const searchHeadquartersChurches = async (req, res) => {
  try {
    const { search = "" } = req.query;
    const term = String(search || "").trim();
    if (term.length < 2) return res.status(200).json([]);

    const churches = await Church.find({
      type: "Headquarters",
      name: { $regex: escapeRegex(term), $options: "i" }
    })
      .select("_id name city region createdBy")
      .populate("createdBy", "fullName")
      .limit(10)
      .lean();

    if (!churches.length) return res.status(200).json({ message: "No church matched your search" });

    return res.status(200).json(churches);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// GET My Church Profile
const getMyChurchProfile = async (req, res) => {
  try {
    const query = {};

    //  Only superadmin and supportadmin can choose which church to view
    if (isSystemViewer(req)) {
      if (!req.params.id) {
        return res.status(400).json({ message: "Church ID is required" });
      }
      query._id = req.params.id;
    } 
    // Everyone else sees ONLY their own church
    else {
      query._id = req.activeChurch._id;
    }

    const church = await Church.findOne(query)
     .populate("createdBy", "fullName email")
     .populate("parentChurch", "name city region type")
     
     .lean();
    if (!church) {
      return res.status(404).json({ message: "Church not found" });
    }

    const currencyLocked = await isCurrencyLockedForChurch(church._id);

    res.status(200).json({
      message: "Church profile fetched successfully",
      church: {
        ...church,
        currencyLocked
      }
    });

  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// UPDATE My Church Profile
const updateMyChurchProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    if (updateData.phoneNumber !== undefined) {
      const rawPhone = String(updateData.phoneNumber || "").trim();
      if (rawPhone) {
        try {
          updateData.phoneNumber = validatePhoneNumber(rawPhone, "GH");
        } catch (e) {
          return res.status(400).json({ message: e?.message || "Invalid phone number" });
        }
      } else {
        updateData.phoneNumber = "";
      }
    }

    // Build query based on role
    let query = {};

    if (isSystemViewer(req)) {
      if (!id) {
        return res.status(400).json({ message: "Church ID is required" });
      }
      query._id = id;
    } else {
      // Non-admins can ONLY update their own church
      query._id = req.activeChurch._id;
    }

    //  Prevent invalid church type changes
    if (
      updateData.type &&
      !["Independent", "Branch", "Headquarters"].includes(updateData.type)
    ) {
      return res.status(400).json({ message: "Invalid church type" });
    }

    // Block switching TO Headquarters unless the church already holds an active Premium subscription
    if (updateData.type === "Headquarters") {
      const currentChurch = await Church.findOne(query).select("type").lean();
      if (currentChurch && currentChurch.type !== "Headquarters") {
        const sub = await Subscription.findOne({ church: currentChurch._id }).populate("plan").lean();
        const planName = String(sub?.plan?.name || "").trim().toLowerCase();
        const status = String(sub?.status || "").trim().toLowerCase();
        if ((planName !== "premium" && planName !== "enterprise") || status !== "active") {
          return res.status(403).json({
            message: "Your church must have an active Premium or Enterprise subscription before switching to Headquarters type. Please upgrade to Premium or Enterprise first."
          });
        }
      }
    }

    if (
      updateData.titheRecordingMode &&
      !["individual", "aggregate"].includes(updateData.titheRecordingMode)
    ) {
      return res.status(400).json({ message: "Invalid tithe recording mode" });
    }

    if (updateData.currency !== undefined) {
      const cur = String(updateData.currency || "").trim().toUpperCase();
      if (!cur || !/^[A-Z]{3}$/.test(cur)) {
        return res.status(400).json({ message: "Invalid currency" });
      }

      const lockId = query?._id;
      const locked = await isCurrencyLockedForChurch(lockId);
      if (locked) {
        const current = await Church.findById(lockId).select("currency").lean();
        const currentCur = String(current?.currency || "").trim().toUpperCase();

        if (currentCur !== cur) {
          return res.status(403).json({
            message: "Currency cannot be changed after transactions have been recorded"
          });
        }

        // Allow keeping legacy non-African currencies (do not force migration when locked)
        updateData.currency = currentCur;
      } else {
        if (!AFRICAN_CURRENCY_CODES.includes(cur)) {
          return res.status(400).json({ message: "Currency must be an African currency" });
        }
        updateData.currency = cur;
      }
    }

    /**
     * Branch → HQ validation
     *  Only allow parentChurch if type === "Branch"
     *  parentChurch must exist and be headquarters
     */
    if (updateData.type === "Branch" && updateData.parentChurch) {
      const hq = await Church.findById(updateData.parentChurch).lean();

      if (!hq || hq.type !== "Headquarters") {
        return res.status(400).json({
          message: "Invalid headquarters selected"
        });
      }
    }

    // Normalize parentChurch: null when not a branch, or when branch with no HQ chosen
    if (updateData.type !== "Branch" || !updateData.parentChurch) {
      updateData.parentChurch = null;
    }

    // Handle logo upload
    const file = req.file;
    if (file) {
      if (!file.buffer) {
        return res.status(400).json({ message: "File buffer is missing" });
      }
      const mt = String(file.mimetype || "").toLowerCase();
      if (!mt.startsWith("image/")) {
        return res.status(400).json({ message: "Only image files are allowed for the logo" });
      }
      const churchId = query._id || req.activeChurch._id;
      const folder = `church-clerk/churches/${churchId}/logo`;
      const uploadResult = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder, resource_type: "image", use_filename: true, unique_filename: true },
          (err, result) => { if (err) return reject(err); resolve(result); }
        );
        stream.end(file.buffer);
      });
      if (!uploadResult?.secure_url) {
        return res.status(502).json({ message: "Failed to upload logo" });
      }
      updateData.logoUrl = uploadResult.secure_url;
      updateData.logoPublicId = uploadResult.public_id || "";
    }

    const branchIds = updateData.branchIds;
    delete updateData.branchIds;

    // Changing the linked-branch list requires branches.create on top of the
    // general profile update permission (enforced on the route).
    if (branchIds !== undefined) {
      const perms = req.permissions || {};
      if (!perms.super && !perms?.branches?.create) {
        return res.status(403).json({ message: "You do not have permission to perform this action" });
      }
    }

    // Update church
    const updatedChurch = await Church.findOneAndUpdate(
      query,
      updateData,
      {
        new: true,
        runValidators: true
      }
    ).lean();

    if (
      updatedChurch &&
      updateData.type === "Headquarters" &&
      Array.isArray(branchIds) &&
      branchIds.length
    ) {
      await Church.updateMany(
        { _id: { $in: branchIds }, type: "Branch" },
        { $set: { parentChurch: updatedChurch._id } }
      );
    }

    // Moving away from Headquarters releases all linked branches — otherwise
    // their parentChurch pointers dangle and no other HQ can adopt them.
    if (updatedChurch && updatedChurch.type !== "Headquarters") {
      await Church.updateMany(
        { parentChurch: updatedChurch._id },
        { $set: { parentChurch: null } }
      );
    }

    if (!updatedChurch) {
      return res.status(404).json({
        message: "Church not found or not authorized"
      });
    }

    return res.status(200).json({
      message: "Church profile updated successfully",
      church: {
        ...updatedChurch,
        currencyLocked: await isCurrencyLockedForChurch(updatedChurch?._id)
      }
    });

  } catch (error) {
    return res.status(500).json({
      message: "Failed to update church profile",
      error: error.message
    });
  }
};



//headquarters branch churches

const getMyBranches = async (req, res) => {
  try {
    const { page, limit, status } = req.query;
    const { search = "" } = req.query;

    const headquarters = req.activeChurch;

    if (String(headquarters?.type || "").toLowerCase() !== "headquarters") {
      return res.status(403).json({
        message: "Only headquarters churches can view branches"
      });
    }

    const { branches, totalBranches, pagination } = await getBranchesPaginated({
      churchId: req.activeChurch._id,
      search,
      status,
      page,
      limit
    });

    const kpi = await getBranchKPIs({ churchId: req.activeChurch._id });

    return res.status(200).json({
      message: branches.length ? "branches fetched successfully" : "No branches church found.",
      kpis: {
        totalBranches: kpi.totalBranches,
        totalMembers: kpi.totalMembers,
        activeBranches: kpi.activeBranches,
        newMembersThisMonth: kpi.newMembersThisMonth,
        change: kpi.change || {},
        diff: kpi.diff || {},
      },
      pagination: {
        ...pagination,
        totalResult: totalBranches
      },
      count: branches.length,
      branches
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


//consolidated per-branch stats for headquarters overview

const getMyBranchesConsolidated = async (req, res) => {
  try {
    const headquarters = req.activeChurch;

    if (String(headquarters?.type || "").toLowerCase() !== "headquarters") {
      return res.status(403).json({
        message: "Only headquarters churches can view branches"
      });
    }

    const data = await getBranchesConsolidated({ churchId: req.activeChurch._id });

    return res.status(200).json({
      message: "Consolidated branch data fetched successfully",
      currency: headquarters?.currency || "GHS",
      ...data
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


//view spcified modules by branch or hq

const getActiveChurchContext = (req, res) => {
  const { _id, name, type, parentChurch, canEdit, titheRecordingMode, currency } = req.activeChurch;

  res.status(200).json({
    message: "Church context fetched",
    activeChurch: {
      _id,
      name,
      type,
      parentChurch: parentChurch || null,
      canEdit,
      titheRecordingMode,
      currency
    }
  });
};


const requestMyChurchSenderId = async (req, res) => {
  try {
    const churchId = req.activeChurch?._id;
    if (!churchId) {
      return res.status(400).json({ message: "Active church context is required" });
    }

    const planName = String(req.plan?.name || "").trim().toLowerCase();
    const subscriptionStatus = String(req.subscription?.status || "").trim().toLowerCase();
    const isTrial =
      (subscriptionStatus === "free trial" || subscriptionStatus === "trialing") &&
      (!req.subscription?.trialEnd || new Date() <= new Date(req.subscription.trialEnd));
    const allowedByPlan = isTrial || planName === "standard" || planName === "premium" || planName === "enterprise";

    if (!allowedByPlan) {
      return res.status(403).json({
        message: "Sender ID requests are available on Standard, Premium and Enterprise plans only"
      });
    }

    const raw = String(req.body?.senderId || "").trim();
    if (!raw) {
      return res.status(400).json({ message: "senderId is required" });
    }

    const normalized = raw.replace(/\s+/g, "").toUpperCase();

    if (normalized.length > 11) {
      return res.status(400).json({ message: "Sender ID must be at most 11 characters" });
    }

    if (!/^[A-Z0-9]{1,11}$/.test(normalized)) {
      return res.status(400).json({
        message: "Sender ID must contain letters and numbers only (no spaces or symbols)"
      });
    }

    const updated = await Church.findByIdAndUpdate(
      churchId,
      {
        $set: {
          sender_id: normalized,
          sender_id_status: "pending",
          sender_id_requested_at: new Date(),
          sender_id_approved_at: null
        }
      },
      { new: true, runValidators: true }
    ).lean();

    return res.status(200).json({
      message: "Sender ID request submitted",
      church: updated
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const generateRegistrationToken = async (req, res) => {
  try {
    const churchId = req.activeChurch?._id;
    if (!churchId) return res.status(400).json({ message: "Church context not found." });

    const token = crypto.randomUUID().replace(/-/g, "");

    const church = await Church.findByIdAndUpdate(
      churchId,
      { registrationToken: token, registrationTokenActive: true },
      { new: true }
    );

    if (!church) return res.status(404).json({ message: "Church not found." });

    return res.status(200).json({
      message: "Registration link generated.",
      token,
      registrationTokenActive: church.registrationTokenActive
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to generate link.", error: error.message });
  }
};

const revokeRegistrationToken = async (req, res) => {
  try {
    const churchId = req.activeChurch?._id;
    if (!churchId) return res.status(400).json({ message: "Church context not found." });

    await Church.findByIdAndUpdate(churchId, {
      $unset: { registrationToken: "" },
      registrationTokenActive: false
    });

    return res.status(200).json({ message: "Registration link revoked." });
  } catch (error) {
    return res.status(500).json({ message: "Failed to revoke link.", error: error.message });
  }
};

const getMyRegistrationToken = async (req, res) => {
  try {
    const churchId = req.activeChurch?._id;
    if (!churchId) return res.status(400).json({ message: "Church context not found." });

    const church = await Church.findById(churchId).select("registrationToken registrationTokenActive").lean();
    if (!church) return res.status(404).json({ message: "Church not found." });

    return res.status(200).json({
      token: church.registrationToken || null,
      registrationTokenActive: church.registrationTokenActive || false
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch registration link.", error: error.message });
  }
};

const generateQrRegistrationToken = async (req, res) => {
  try {
    const churchId = req.activeChurch?._id;
    if (!churchId) return res.status(400).json({ message: "Church context not found." });

    const token = crypto.randomUUID().replace(/-/g, "");

    const church = await Church.findByIdAndUpdate(
      churchId,
      { qrRegistrationToken: token, qrRegistrationTokenActive: true },
      { new: true }
    );

    if (!church) return res.status(404).json({ message: "Church not found." });

    return res.status(200).json({
      message: "Registration QR code generated.",
      token,
      qrRegistrationTokenActive: church.qrRegistrationTokenActive
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to generate QR code.", error: error.message });
  }
};

const revokeQrRegistrationToken = async (req, res) => {
  try {
    const churchId = req.activeChurch?._id;
    if (!churchId) return res.status(400).json({ message: "Church context not found." });

    await Church.findByIdAndUpdate(churchId, {
      $unset: { qrRegistrationToken: "" },
      qrRegistrationTokenActive: false
    });

    return res.status(200).json({ message: "Registration QR code revoked." });
  } catch (error) {
    return res.status(500).json({ message: "Failed to revoke QR code.", error: error.message });
  }
};

const getMyQrRegistrationToken = async (req, res) => {
  try {
    const churchId = req.activeChurch?._id;
    if (!churchId) return res.status(400).json({ message: "Church context not found." });

    const church = await Church.findById(churchId).select("qrRegistrationToken qrRegistrationTokenActive").lean();
    if (!church) return res.status(404).json({ message: "Church not found." });

    return res.status(200).json({
      token: church.qrRegistrationToken || null,
      qrRegistrationTokenActive: church.qrRegistrationTokenActive || false
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch registration QR code.", error: error.message });
  }
};

function requireHeadquarters(req, res) {
  const headquarters = req.activeChurch;
  if (String(headquarters?.type || "").toLowerCase() !== "headquarters") {
    res.status(403).json({ message: "Only headquarters churches can view branches" });
    return false;
  }
  return true;
}

//member-level listing across headquarters + branches
const getMyBranchMembers = async (req, res) => {
  try {
    if (!requireHeadquarters(req, res)) return;

    const { page, limit, search, status, branchId } = req.query;
    const data = await getBranchMembers({
      churchId: req.activeChurch._id,
      page,
      limit,
      search,
      status,
      branchId
    });

    return res.status(200).json({ message: "Branch members fetched successfully", ...data });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

//attendance records across headquarters + branches
const getMyBranchAttendance = async (req, res) => {
  try {
    if (!requireHeadquarters(req, res)) return;

    const { page, limit, search, branchId } = req.query;
    const data = await getBranchAttendanceRecords({
      churchId: req.activeChurch._id,
      page,
      limit,
      search,
      branchId
    });

    return res.status(200).json({ message: "Branch attendance fetched successfully", ...data });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

//per-church income/expense breakdown across all money modules (HQ + branches)
const getMyBranchFinances = async (req, res) => {
  try {
    if (!requireHeadquarters(req, res)) return;

    const data = await getBranchFinances({
      churchId: req.activeChurch._id,
      period: req.query.period,
      month: req.query.month,
      year: req.query.year
    });

    return res.status(200).json({ message: "Branch finances fetched successfully", ...data });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

//ranked performance scorecard across headquarters + branches
const getMyBranchPerformance = async (req, res) => {
  try {
    if (!requireHeadquarters(req, res)) return;

    const data = await getBranchPerformance({ churchId: req.activeChurch._id });
    return res.status(200).json({ message: "Branch performance fetched successfully", ...data });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export {
  createMyChurch,
  searchHeadquartersChurches,
  searchBranchChurches,
  getMyChurchProfile,
  updateMyChurchProfile,
  getMyBranches,
  getMyBranchesConsolidated,
  getMyBranchMembers,
  getMyBranchAttendance,
  getMyBranchFinances,
  getMyBranchPerformance,
  getActiveChurchContext,
  requestMyChurchSenderId,
  generateRegistrationToken,
  revokeRegistrationToken,
  getMyRegistrationToken,
  generateQrRegistrationToken,
  revokeQrRegistrationToken,
  getMyQrRegistrationToken
}