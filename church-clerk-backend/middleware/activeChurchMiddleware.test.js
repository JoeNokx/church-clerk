import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../models/churchModel.js", () => ({
  default: { findById: vi.fn() },
}));
vi.mock("../models/billingModel/subscriptionModel.js", () => ({
  default: { findOne: vi.fn() },
}));
vi.mock("../models/billingModel/planModel.js", () => ({
  default: { findById: vi.fn() },
}));
vi.mock("../utils/featureUsageChecker.js", () => ({
  isFeatureEnabledInPlan: vi.fn(() => true),
}));
vi.mock("../utils/resolvePermissions.js", () => ({
  isSystemRole: vi.fn(async () => false),
  resolvePermissions: vi.fn(),
}));

const { default: Church } = await import("../models/churchModel.js");
const { default: Subscription } = await import("../models/billingModel/subscriptionModel.js");
const { resolvePermissions } = await import("../utils/resolvePermissions.js");
const { setActiveChurch } = await import("./activeChurchMiddleware.js");

const churches = {
  HQ1: { _id: "HQ1", type: "Headquarters" },
  BRANCH_A: { _id: "BRANCH_A", type: "Branch", parentChurch: "HQ1" },
  FOREIGN_BRANCH: { _id: "FOREIGN_BRANCH", type: "Branch", parentChurch: "OTHER_HQ" },
};

const findById = (id) => ({ lean: async () => churches[id] || null });

const makeReq = (over = {}) => ({
  user: { role: "church_admin", church: "HQ1" },
  headers: {},
  ...over,
});

let res;
let next;

beforeEach(() => {
  vi.clearAllMocks();
  res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
  next = vi.fn();
  Church.findById.mockImplementation(findById);
  Subscription.findOne.mockReturnValue({
    populate: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(null),
  });
});

describe("setActiveChurch", () => {
  it("rejects a branch owned by a different HQ — the 'Unauthorized branch access' case", async () => {
    const req = makeReq({ headers: { "x-active-church": "FOREIGN_BRANCH" } });

    await setActiveChurch(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: "Unauthorized branch access" });
    expect(next).not.toHaveBeenCalled();
  });

  it("lets an HQ user view their own branch when they hold branches.view", async () => {
    resolvePermissions.mockResolvedValue({ branches: { view: true } });
    const req = makeReq({ headers: { "x-active-church": "BRANCH_A" } });

    await setActiveChurch(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.activeChurch._id).toBe("BRANCH_A");
  });

  it("forces a Branch user's stale foreign header back to their home church", async () => {
    const req = makeReq({
      user: { role: "church_admin", church: "BRANCH_A" },
      headers: { "x-active-church": "FOREIGN_BRANCH" },
    });

    await setActiveChurch(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.activeChurch._id).toBe("BRANCH_A");
    expect(res.status).not.toHaveBeenCalled();
  });

  it("defaults to the user's home church when no header is sent", async () => {
    const req = makeReq();

    await setActiveChurch(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.activeChurch._id).toBe("HQ1");
    expect(req.activeChurch.canEdit).toBe(true);
  });

  it("rejects an HQ user viewing a branch without branches.view", async () => {
    resolvePermissions.mockResolvedValue({ super: false, branches: { view: false } });
    const req = makeReq({ headers: { "x-active-church": "BRANCH_A" } });

    await setActiveChurch(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
