import { vi } from "vitest";

// Set test environment variable
process.env.TEST_MODE = "true";

// Mock the db module
vi.mock("@/lib/db", () => ({
  prisma: {
    currency: {
      findMany: vi.fn(),
    },
    trade: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    botSettings: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    walletSnapshot: {
      create: vi.fn(),
    },
    positionSnapshot: {
      create: vi.fn(),
    },
  },
}));

