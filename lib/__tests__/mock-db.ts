import { vi } from "vitest";

export function createMockCollection() {
  const col = {
    where: vi.fn(),
    whereUnique: vi.fn(),
    with: vi.fn(),
    select: vi.fn(),
    include: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
    offset: vi.fn(),
    distinctOn: vi.fn(),
    all: vi.fn(),
    first: vi.fn(),
    firstOrThrow: vi.fn(),
    create: vi.fn(),
    createAll: vi.fn(),
    createAndCount: vi.fn(),
    updateFirst: vi.fn(),
    updateAll: vi.fn(),
    updateAndCount: vi.fn(),
    deleteFirst: vi.fn(),
    deleteAll: vi.fn(),
    deleteAndCount: vi.fn(),
    aggregate: vi.fn(),
  };

  col.where.mockReturnValue(col);
  col.whereUnique.mockReturnValue(col);
  col.with.mockImplementation((fn: unknown) => {
    const res = typeof fn === "function" ? fn(col) : undefined;
    return res || col;
  });
  col.select.mockReturnValue(col);
  col.include.mockReturnValue(col);
  col.orderBy.mockReturnValue(col);
  col.limit.mockReturnValue(col);
  col.offset.mockReturnValue(col);
  col.distinctOn.mockReturnValue(col);

  return col;
}

export function createMockDb() {
  const models = {
    Bot: createMockCollection(),
    GlobalSettings: createMockCollection(),
    Currency: createMockCollection(),
    Trade: createMockCollection(),
    PartialClose: createMockCollection(),
    WalletSnapshot: createMockCollection(),
    PositionSnapshot: createMockCollection(),
  };

  return {
    orm: {
      public: models,
    },
    query: vi.fn(),
    execute: vi.fn(),
    close: vi.fn(),
  };
}

export function resetMockDb(mockDb: ReturnType<typeof createMockDb>) {
  for (const col of Object.values(mockDb.orm.public)) {
    for (const fn of Object.values(col)) {
      fn.mockClear();
    }
    col.where.mockReturnValue(col);
    col.whereUnique.mockReturnValue(col);
    col.with.mockImplementation((fn: unknown) => {
      const res = typeof fn === "function" ? fn(col) : undefined;
      return res || col;
    });
    col.select.mockReturnValue(col);
    col.include.mockReturnValue(col);
    col.orderBy.mockReturnValue(col);
    col.limit.mockReturnValue(col);
    col.offset.mockReturnValue(col);
    col.distinctOn.mockReturnValue(col);
  }
  mockDb.query.mockClear();
  mockDb.execute.mockClear();
  mockDb.close.mockClear();
}
