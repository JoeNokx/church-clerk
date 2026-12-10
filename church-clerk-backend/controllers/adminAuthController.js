import crypto from "node:crypto";
import User from "../models/userModel.js";
import Role from "../models/roleModel.js";
import generateToken from "../utils/generateToken.js";
import { SYSTEM_ROLES } from "../config/roles.js";
import { isSystemRole } from "../utils/resolvePermissions.js";
import { sendEmail } from "../services/emailService.js";
import { getAdminPasswordResetEmailTemplate } from "../utils/emailTemplates.js";

const registerSystemAdmin = async (req, res) => {
  try {
    if (req.user?.role !== "superadmin") {
      return res.status(403).json({ message: "You do not have permission to perform this action" });
    }

    const { fullName, email, phoneNumber, password, role } = req.body;

    if (!fullName || !email || !phoneNumber || !password || !role) {
      return res.status(400).json({ message: "All fields are required" });
    }

    // Accept the built-in superadmin or any active DB-backed system role
    // (e.g. a support role created through Users & Roles).
    const roleKey = String(role).trim().toLowerCase();
    const dbRole = await Role.findOne({ key: roleKey, scope: "system" }).select("_id isActive").lean();
    if (!SYSTEM_ROLES.includes(roleKey) && (!dbRole?._id || dbRole?.isActive === false)) {
      return res.status(400).json({ message: "Invalid role selected" });
    }
    const roleRef = dbRole?._id || null;

    const emailExisting = await User.findOne({ email: String(email).toLowerCase().trim() }).lean();
    if (emailExisting) {
      return res.status(400).json({ message: "email already registered." });
    }

    const phoneExisting = await User.findOne({ phoneNumber: String(phoneNumber).trim() }).lean();
    if (phoneExisting) {
      return res.status(400).json({ message: "Phone number already registered" });
    }

    const user = await User.create({
      fullName,
      email: String(email).toLowerCase().trim(),
      phoneNumber: String(phoneNumber).trim(),
      password,
      role: roleKey,
      roleRef,
      church: null,
      isActive: true
    });

    user.password = undefined;

    return res.status(201).json({
      status: "success",
      message: "System admin created successfully",
      data: { user }
    });
  } catch (error) {
    return res.status(500).json({ status: "error", message: error.message });
  }
};

const getSystemAdminMe = async (req, res) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ message: "Not authorized" });
    }
    return res.status(200).json({
      status: "success",
      data: { user, permissions: req.permissions || {} }
    });
  } catch (error) {
    return res.status(500).json({ status: "error", message: error.message });
  }
};

const loginSystemAdmin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "email and password are required" });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select("+password");

    // A system account has no home church — the church check also guards
    // against stale data where a church user carries a system role string.
    if (!user || user.church || !(await isSystemRole(user.role))) {
      return res.status(401).json({ message: "Email or password incorrect" });
    }

    if (user.isActive === false) {
      return res.status(403).json({ message: "This account has been deactivated. Contact the super admin." });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: "Email or password incorrect" });
    }

    const token = generateToken(user._id, undefined, user.tokenVersion);

    user.password = undefined;

    res.cookie("adminToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: 24 * 60 * 60 * 1000
    });

    return res.status(200).json({
      status: "success",
      message: "Login successful",
      data: { user }
    });
  } catch (error) {
    return res.status(500).json({ status: "error", message: error.message });
  }
};

const logoutSystemAdmin = async (req, res) => {
  try {
    // Revoke issued tokens for this admin (incl. delegate tokens).
    if (req.user?._id) {
      await User.findByIdAndUpdate(req.user._id, { $inc: { tokenVersion: 1 } }).catch(() => {});
    }

    res.cookie("adminToken", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      expires: new Date(0)
    });

    return res.status(200).json({
      status: "success",
      message: "Logged out successfully"
    });
  } catch (error) {
    return res.status(500).json({ status: "error", message: error.message });
  }
};

const changeAdminEmail = async (req, res) => {
  try {
    const newEmail = String(req.body?.newEmail || "").toLowerCase().trim();
    const currentPassword = String(req.body?.currentPassword || "");

    if (!newEmail || !currentPassword) {
      return res.status(400).json({ message: "New email and current password are required." });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) {
      return res.status(400).json({ message: "Invalid email address." });
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!user) {
      return res.status(401).json({ message: "Not authorized." });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ message: "Current password is incorrect." });
    }

    if (newEmail === user.email) {
      return res.status(400).json({ message: "New email is the same as your current email." });
    }

    const taken = await User.findOne({ email: newEmail }).lean();
    if (taken) {
      return res.status(400).json({ message: "That email address is already in use." });
    }

    user.email = newEmail;
    await user.save();

    return res.status(200).json({ status: "success", message: "Email updated successfully.", data: { email: user.email } });
  } catch (error) {
    return res.status(500).json({ status: "error", message: "Something went wrong." });
  }
};

const forgotAdminPassword = async (req, res) => {
  try {
    const email = String(req.body?.email || "").toLowerCase().trim();
    if (!email) {
      return res.status(400).json({ message: "Email is required." });
    }

    // Always return a generic message so we don't reveal whether an account exists
    const genericMsg = "If an admin account exists for that email, a reset link has been sent.";

    const user = await User.findOne({ email });
    if (!user || !(await isSystemRole(user.role))) {
      return res.status(200).json({ status: "success", message: genericMsg });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    // Store only the hash — a readable database must not yield usable reset tokens.
    user.passwordResetToken = crypto.createHash("sha256").update(resetToken).digest("hex");
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    try {
      await sendEmail({
        to: user.email,
        subject: "Reset your admin password — Church Clerk",
        html: getAdminPasswordResetEmailTemplate(user.fullName, resetToken)
      });
    } catch (emailErr) {
      console.error("[adminAuthController] forgot-password email failed:", emailErr);
    }

    return res.status(200).json({ status: "success", message: genericMsg });
  } catch (error) {
    return res.status(500).json({ status: "error", message: "Something went wrong." });
  }
};

const resetAdminPassword = async (req, res) => {
  try {
    const token = String(req.body?.token || "").trim();
    const password = String(req.body?.password || "").trim();

    if (!token || !password) {
      return res.status(400).json({ message: "Token and new password are required." });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters." });
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() }
    }).select("+password");

    if (!user || !(await isSystemRole(user.role))) {
      return res.status(400).json({ message: "Invalid or expired reset link." });
    }

    user.password = password;
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    user.tokenVersion = Number(user.tokenVersion || 0) + 1; // revoke issued sessions
    await user.save();

    return res.status(200).json({ status: "success", message: "Password reset successfully." });
  } catch (error) {
    return res.status(500).json({ status: "error", message: "Something went wrong." });
  }
};

export { registerSystemAdmin, loginSystemAdmin, logoutSystemAdmin, getSystemAdminMe, changeAdminEmail, forgotAdminPassword, resetAdminPassword };
