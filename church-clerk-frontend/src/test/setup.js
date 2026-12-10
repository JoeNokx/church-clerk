import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// globals are disabled in vitest config, so RTL's auto-cleanup doesn't run —
// unregister rendered trees explicitly between tests.
afterEach(cleanup);
