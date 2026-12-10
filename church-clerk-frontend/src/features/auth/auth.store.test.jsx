import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, waitFor, act } from "@testing-library/react";
import { createContext, useContext } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mockPermissionCtx = {
  setPermissions: vi.fn(),
  clearPermissions: vi.fn(),
};
const mockChurchCtx = {
  setActiveChurch: vi.fn(),
  clearActiveChurch: vi.fn(),
};

vi.mock("../permissions/permission.store.js", () => ({
  default: createContext(mockPermissionCtx),
}));
vi.mock("../church/church.store.js", () => ({
  default: createContext(mockChurchCtx),
}));

vi.mock("./services/auth.api.js", () => ({
  loginUser: vi.fn(),
  logoutUser: vi.fn(),
  getMyProfile: vi.fn(),
}));
vi.mock("../dashboard/services/dashboard.api.js", () => ({
  getDashboardAnalytics: vi.fn(),
  getDashboardKPI: vi.fn(),
  getDashboardWidgets: vi.fn(),
}));

const { loginUser, getMyProfile } = await import("./services/auth.api.js");
const { AuthProvider, default: AuthContext } = await import("./auth.store.jsx");

let ctx;
function Probe() {
  ctx = useContext(AuthContext);
  return null;
}

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

function renderAuth() {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>
  );
}

const profile = { data: { data: { user: { _id: "u1", church: null }, permissions: [], activeChurch: null } } };

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
  getMyProfile.mockResolvedValue(profile);
});

describe("login()", () => {
  it("clears a stale activeChurch before the login request fires", async () => {
    renderAuth();
    await waitFor(() => expect(ctx.loading).toBe(false));

    localStorage.setItem("activeChurch", "stale-branch-from-old-session");

    let activeChurchAtLoginCall = "unset";
    loginUser.mockImplementation(() => {
      // Capture the header state at the moment the login request is made —
      // the bug was the stale value surviving past this point.
      activeChurchAtLoginCall = localStorage.getItem("activeChurch");
      return Promise.resolve({ data: { token: "tok" } });
    });

    await act(async () => {
      await ctx.login({ email: "a@b.c", password: "pw" });
    });

    expect(activeChurchAtLoginCall).toBeNull();
    expect(localStorage.getItem("activeChurch")).toBeNull();
    expect(loginUser).toHaveBeenCalledWith({ email: "a@b.c", password: "pw", rememberMe: undefined });
  });

  it("stores the token in sessionStorage when rememberMe is off", async () => {
    renderAuth();
    await waitFor(() => expect(ctx.loading).toBe(false));

    loginUser.mockResolvedValue({ data: { token: "tok-1" } });
    await act(async () => {
      await ctx.login({ email: "a@b.c", password: "pw", rememberMe: false });
    });

    expect(sessionStorage.getItem("cckAuthToken")).toBe("tok-1");
    expect(localStorage.getItem("cckAuthToken")).toBeNull();
  });

  it("stores the token in localStorage when rememberMe is on", async () => {
    renderAuth();
    await waitFor(() => expect(ctx.loading).toBe(false));

    loginUser.mockResolvedValue({ data: { token: "tok-2" } });
    await act(async () => {
      await ctx.login({ email: "a@b.c", password: "pw", rememberMe: true });
    });

    expect(localStorage.getItem("cckAuthToken")).toBe("tok-2");
    expect(sessionStorage.getItem("cckAuthToken")).toBeNull();
  });
});
