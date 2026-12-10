import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import api from "./http.js";

vi.mock("../utils/toast.js", () => ({
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));

// Block the module-load geolocation/IP lookup from hitting the real network.
const fetchStub = vi.fn(() => Promise.reject(new Error("offline in tests")));
vi.stubGlobal("fetch", fetchStub);

const ok = (config, data = {}) =>
  Promise.resolve({ data, status: 200, statusText: "OK", headers: {}, config });

const fail403 = (config, message, extra = {}) =>
  Promise.reject({
    config,
    response: {
      status: 403,
      statusText: "Forbidden",
      data: { message, ...extra },
      headers: {},
    },
  });

let adapterCalls;
let behavior;

const originalAdapter = api.defaults.adapter;
api.defaults.adapter = (config) => {
  // Snapshot primitives — a retry mutates this same config object, so
  // storing the reference would show post-mutation state.
  adapterCalls.push({
    url: String(config.url || ""),
    method: String(config.method || "get"),
    church: config.headers["x-active-church"],
    config,
  });
  const url = String(config.url || "");
  if (url.includes("/csrf-token")) return ok(config, { csrfToken: "test-token" });
  return behavior(config);
};

// Snapshot entries expose `.church`; live configs use .headers.
const churchHeader = (call) => call.church;
const churchHeaderOn = (config) => config.headers["x-active-church"];

beforeEach(() => {
  adapterCalls = [];
  localStorage.clear();
  sessionStorage.clear();
});

afterAll(() => {
  api.defaults.adapter = originalAdapter;
});

describe("request interceptor", () => {
  it("attaches x-active-church from localStorage", async () => {
    localStorage.setItem("activeChurch", "branch-123");
    behavior = (config) => ok(config, {});
    await api.get("/anything", { toastError: false });
    const req = adapterCalls.find((c) => c.url === "/anything");
    expect(churchHeader(req)).toBe("branch-123");
  });

  it("sends no church header when none is stored", async () => {
    behavior = (config) => ok(config, {});
    await api.get("/anything", { toastError: false });
    const req = adapterCalls.find((c) => c.url === "/anything");
    expect(churchHeader(req)).toBeUndefined();
  });
});

describe("stale branch context (403) self-heal", () => {
  it("clears activeChurch and retries a GET once without the header", async () => {
    localStorage.setItem("activeChurch", "stale-branch");
    behavior = (config) =>
      churchHeaderOn(config)
        ? fail403(config, "Unauthorized branch access")
        : ok(config, { healed: true });

    const res = await api.get("/user/me", { toastError: false });

    expect(localStorage.getItem("activeChurch")).toBeNull();
    const profileCalls = adapterCalls.filter((c) => c.url === "/user/me");
    expect(profileCalls).toHaveLength(2);
    expect(churchHeader(profileCalls[0])).toBe("stale-branch");
    expect(churchHeader(profileCalls[1])).toBeUndefined();
    expect(res.data).toEqual({ healed: true });
  });

  it("does not retry a mutation — re-scoping a write could hit the wrong church", async () => {
    localStorage.setItem("activeChurch", "stale-branch");
    behavior = (config) => fail403(config, "Unauthorized branch access");

    await expect(
      api.post("/offerings", { amount: 10 }, { toastError: false })
    ).rejects.toMatchObject({ response: { status: 403 } });

    expect(localStorage.getItem("activeChurch")).toBeNull();
    const mutationCalls = adapterCalls.filter((c) => c.url === "/offerings");
    expect(mutationCalls).toHaveLength(1);
  });

  it("does not retry a second time if the retry also fails", async () => {
    localStorage.setItem("activeChurch", "stale-branch");
    behavior = (config) => fail403(config, "Unauthorized branch access");

    await expect(api.get("/user/me", { toastError: false })).rejects.toMatchObject({
      response: { status: 403 },
    });

    const profileCalls = adapterCalls.filter((c) => c.url === "/user/me");
    expect(profileCalls).toHaveLength(2); // original + single retry, no loop
  });

  it("leaves activeChurch alone for non-branch 403s", async () => {
    localStorage.setItem("activeChurch", "valid-branch");
    behavior = (config) => fail403(config, "You do not have permission");

    await expect(api.get("/admin/stats", { toastError: false })).rejects.toMatchObject({
      response: { status: 403 },
    });

    expect(localStorage.getItem("activeChurch")).toBe("valid-branch");
    expect(adapterCalls.filter((c) => c.url === "/admin/stats")).toHaveLength(1);
  });
});
