import { vi } from "vitest";
import { createMockDb } from "./lib/__tests__/mock-db";

// Set test environment variable
process.env.TEST_MODE = "true";

// Mock the db module
vi.mock("@/lib/db", () => ({
  db: createMockDb(),
}));
