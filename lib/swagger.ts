import type { OpenAPIV3 } from "openapi-types";

export const openApiSpec: OpenAPIV3.Document = {
  openapi: "3.0.0",
  info: {
    title: "Moving Average Bot API",
    version: "1.0.0",
    description:
      "API for automated cryptocurrency trading on Hyperliquid using moving average strategies",
  },
  servers: [
    {
      url: "/api",
      description: "API Server",
    },
  ],
  tags: [
    { name: "Bot", description: "Trading bot settings and execution" },
    { name: "Currencies", description: "Trading pair configuration" },
    { name: "Positions", description: "Position management" },
    { name: "Price", description: "Price and moving average data" },
    { name: "Trades", description: "Trade history and management" },
    { name: "Wallet", description: "Wallet information and snapshots" },
  ],
  paths: {
    "/bot": {
      get: {
        tags: ["Bot"],
        summary: "Get bot settings",
        description: "Returns current bot settings",
        responses: {
          "200": {
            description: "Bot settings",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/BotSettings" },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
      patch: {
        tags: ["Bot"],
        summary: "Update bot settings",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/BotSettingsUpdate" },
            },
          },
        },
        responses: {
          "200": {
            description: "Updated bot settings",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/BotSettings" },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
      post: {
        tags: ["Bot"],
        summary: "Run bot manually",
        description: "Triggers the trading bot for the current user",
        responses: {
          "200": {
            description: "Bot run result",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/BotRunResult" },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/bot/run": {
      get: {
        tags: ["Bot"],
        summary: "Run bot (GET)",
        description: "Triggers the trading bot (alias for POST /bot)",
        responses: {
          "200": {
            description: "Bot run result",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean" },
                    results: { $ref: "#/components/schemas/BotRunResult" },
                  },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
      post: {
        tags: ["Bot"],
        summary: "Run bot (POST)",
        description: "Triggers the trading bot",
        responses: {
          "200": {
            description: "Bot run result",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean" },
                    results: { $ref: "#/components/schemas/BotRunResult" },
                  },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
        "/cron": {
      get: {
        tags: ["Bot"],
        summary: "Run cron job",
        description: "Runs the trading bot for all enabled users (cron endpoint)",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Cron run result",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean" },
                    usersProcessed: { type: "integer" },
                    results: {
                      type: "array",
                      items: { $ref: "#/components/schemas/BotRunResult" },
                    },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
      post: {
        tags: ["Bot"],
        summary: "Run cron job (POST)",
        description: "Runs the trading bot for all enabled users",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Cron run result",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean" },
                    usersProcessed: { type: "integer" },
                    results: {
                      type: "array",
                      items: { $ref: "#/components/schemas/BotRunResult" },
                    },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/currencies": {
      get: {
        tags: ["Currencies"],
        summary: "List currencies",
        description: "Returns all currencies for the current user",
        responses: {
          "200": {
            description: "List of currencies",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Currency" },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
      post: {
        tags: ["Currencies"],
        summary: "Create currency",
        description: "Creates a new trading pair configuration",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CurrencyCreate" },
            },
          },
        },
        responses: {
          "201": {
            description: "Currency created",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Currency" },
              },
            },
          },
          "400": { $ref: "#/components/responses/BadRequest" },
          "409": {
            description: "Currency already exists",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/currencies/{id}": {
      get: {
        tags: ["Currencies"],
        summary: "Get currency",
        description: "Returns a single currency with recent trades",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Currency with trades",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CurrencyWithTrades" },
              },
            },
          },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
      patch: {
        tags: ["Currencies"],
        summary: "Update currency",
        description: "Updates a currency configuration",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CurrencyUpdate" },
            },
          },
        },
        responses: {
          "200": {
            description: "Updated currency",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Currency" },
              },
            },
          },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
      delete: {
        tags: ["Currencies"],
        summary: "Delete currency",
        description: "Deletes a currency configuration",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Currency deleted",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean" },
                  },
                },
              },
            },
          },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/positions/close": {
      post: {
        tags: ["Positions"],
        summary: "Close position",
        description:
          "Closes a position partially or fully. Can close by trade ID, symbol, or all positions.",
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  symbol: { type: "string", description: "Symbol to close" },
                  tradeId: { type: "string", description: "Trade ID to close" },
                  percentage: {
                    type: "integer",
                    enum: [10, 25, 50, 100],
                    default: 100,
                    description: "Percentage to close",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Position closed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ClosePositionResponse" },
              },
            },
          },
          "400": { $ref: "#/components/responses/BadRequest" },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/positions/history": {
      get: {
        tags: ["Positions"],
        summary: "Get position history",
        description: "Returns position snapshots over time",
        parameters: [
          {
            name: "currencyId",
            in: "query",
            schema: { type: "string" },
            description: "Filter by currency ID",
          },
          {
            name: "days",
            in: "query",
            schema: { type: "integer", default: 30 },
            description: "Number of days to look back",
          },
        ],
        responses: {
          "200": {
            description: "Position snapshots",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/PositionSnapshot" },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/positions/summary": {
      get: {
        tags: ["Positions"],
        summary: "Get position summary",
        description: "Returns overall performance summary across all positions",
        responses: {
          "200": {
            description: "Position summary",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PositionSummary" },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/price/{symbol}": {
      get: {
        tags: ["Price"],
        summary: "Get price and MA",
        description:
          "Returns current price, moving average, and historical prices for a symbol",
        parameters: [
          {
            name: "symbol",
            in: "path",
            required: true,
            schema: { type: "string" },
            description: "Trading symbol (e.g., BTC, ETH)",
          },
          {
            name: "ma",
            in: "query",
            schema: { type: "integer", default: 200 },
            description: "Moving average period",
          },
        ],
        responses: {
          "200": {
            description: "Price data",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PriceData" },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/trades": {
      get: {
        tags: ["Trades"],
        summary: "List trades",
        description: "Returns trades for the current user",
        parameters: [
          {
            name: "status",
            in: "query",
            schema: { type: "string", enum: ["OPEN", "CLOSED", "CANCELLED"] },
            description: "Filter by trade status",
          },
          {
            name: "currencyId",
            in: "query",
            schema: { type: "string" },
            description: "Filter by currency ID",
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 50 },
            description: "Maximum trades to return",
          },
        ],
        responses: {
          "200": {
            description: "List of trades",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Trade" },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/trades/{id}": {
      get: {
        tags: ["Trades"],
        summary: "Get trade",
        description: "Returns a single trade with current price for open trades",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Trade details",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/TradeWithPnl" },
              },
            },
          },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/trades/open": {
      get: {
        tags: ["Trades"],
        summary: "Get open trades",
        description: "Returns all open trades with unrealized P/L",
        responses: {
          "200": {
            description: "Open trades with P/L",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/TradeWithPnl" },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/trades/stats": {
      get: {
        tags: ["Trades"],
        summary: "Get trading stats",
        description: "Returns trading statistics and performance metrics",
        responses: {
          "200": {
            description: "Trading statistics",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/TradingStats" },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/pnl": {
      get: {
        tags: ["Wallet"],
        summary: "Get PnL summary",
        description:
          "Returns realized PnL (closed trades + partial closes on open trades), unrealized PnL (live from Hyperliquid), and total PnL",
        responses: {
          "200": {
            description: "PnL summary",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PnlSummary" },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/wallet": {
      get: {
        tags: ["Wallet"],
        summary: "Get wallet info",
        description: "Returns wallet balance and open positions",
        responses: {
          "200": {
            description: "Wallet information",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/WalletInfo" },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
      post: {
        tags: ["Wallet"],
        summary: "Create wallet snapshot",
        description: "Creates a snapshot of the current wallet balance",
        responses: {
          "201": {
            description: "Snapshot created",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/WalletSnapshot" },
              },
            },
          },
          "400": { $ref: "#/components/responses/BadRequest" },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/wallet/history": {
      get: {
        tags: ["Wallet"],
        summary: "Get wallet history",
        description: "Returns wallet balance snapshots over time",
        parameters: [
          {
            name: "days",
            in: "query",
            schema: { type: "integer", default: 30 },
            description: "Number of days to look back",
          },
        ],
        responses: {
          "200": {
            description: "Wallet snapshots",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/WalletSnapshot" },
                },
              },
            },
          },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        description: "CRON_SECRET for cron endpoint",
      },
    },
    responses: {
      BadRequest: {
        description: "Bad request",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
          },
        },
      },
      Unauthorized: {
        description: "Not authenticated",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
          },
        },
      },
      NotFound: {
        description: "Resource not found",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
          },
        },
      },
      ServerError: {
        description: "Internal server error",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
          },
        },
      },
    },
    schemas: {
      Error: {
        type: "object",
        properties: {
          error: { type: "string" },
        },
        required: ["error"],
      },
      BotSettings: {
        type: "object",
        properties: {
          id: { type: "string" },
          isEnabled: { type: "boolean" },
          maxLeverage: { type: "number" },
          lastRunAt: { type: "string", format: "date-time", nullable: true },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      BotSettingsUpdate: {
        type: "object",
        properties: {
          isEnabled: { type: "boolean" },
          maxLeverage: { type: "number", minimum: 1, maximum: 50 },
        },
      },
      BotRunResult: {
        type: "object",
        properties: {
          userId: { type: "string" },
          success: { type: "boolean" },
          tradesExecuted: { type: "integer" },
          errors: {
            type: "array",
            items: { type: "string" },
          },
        },
      },
      Currency: {
        type: "object",
        properties: {
          id: { type: "string" },
          symbol: { type: "string" },
          name: { type: "string" },
          strategy: { type: "string", enum: ["SINGLE_SMA", "SMA_CROSSOVER"] },
          strategyConfig: { type: "object" },
          longLeverage: { type: "number" },
          shortLeverage: { type: "number" },
          marginAllocation: { type: "number" },
          isActive: { type: "boolean" },
          atrTrailingEnabled: { type: "boolean" },
          atrPeriod: { type: "integer", nullable: true },
          atrMultiplier: { type: "number", nullable: true },
          atrClosePercent: { type: "number", nullable: true },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      CurrencyCreate: {
        type: "object",
        required: ["symbol", "name", "strategy", "strategyConfig"],
        properties: {
          symbol: { type: "string" },
          name: { type: "string" },
          strategy: { type: "string", enum: ["SINGLE_SMA", "SMA_CROSSOVER"] },
          strategyConfig: { type: "object" },
          longLeverage: { type: "number", default: 1 },
          shortLeverage: { type: "number", default: 1 },
          marginAllocation: { type: "number", default: 100 },
        },
      },
      CurrencyUpdate: {
        type: "object",
        properties: {
          name: { type: "string" },
          strategy: { type: "string", enum: ["SINGLE_SMA", "SMA_CROSSOVER"] },
          strategyConfig: { type: "object" },
          longLeverage: { type: "number" },
          shortLeverage: { type: "number" },
          marginAllocation: { type: "number" },
          isActive: { type: "boolean" },
          atrTrailingEnabled: { type: "boolean" },
          atrPeriod: { type: "integer", nullable: true },
          atrMultiplier: { type: "number", nullable: true },
          atrClosePercent: { type: "number", nullable: true },
        },
      },
      CurrencyWithTrades: {
        allOf: [
          { $ref: "#/components/schemas/Currency" },
          {
            type: "object",
            properties: {
              trades: {
                type: "array",
                items: { $ref: "#/components/schemas/Trade" },
              },
            },
          },
        ],
      },
      Trade: {
        type: "object",
        properties: {
          id: { type: "string" },
          currencyId: { type: "string" },
          type: { type: "string", enum: ["LONG", "SHORT"] },
          status: { type: "string", enum: ["OPEN", "CLOSED", "CANCELLED"] },
          quantity: { type: "number" },
          remainingQuantity: { type: "number", nullable: true },
          entryPrice: { type: "number" },
          exitPrice: { type: "number", nullable: true },
          leverage: { type: "number" },
          profitPercent: { type: "number", nullable: true },
          profitUsd: { type: "number", nullable: true },
          openedAt: { type: "string", format: "date-time" },
          closedAt: { type: "string", format: "date-time", nullable: true },
          currency: { $ref: "#/components/schemas/Currency" },
          partialCloses: {
            type: "array",
            items: { $ref: "#/components/schemas/PartialClose" },
          },
        },
      },
      TradeWithPnl: {
        allOf: [
          { $ref: "#/components/schemas/Trade" },
          {
            type: "object",
            properties: {
              currentPrice: { type: "number", nullable: true },
              unrealizedPnlUsd: { type: "number", nullable: true },
              unrealizedPnlPercent: { type: "number", nullable: true },
              priceError: { type: "string" },
            },
          },
        ],
      },
      PartialClose: {
        type: "object",
        properties: {
          id: { type: "string" },
          tradeId: { type: "string" },
          quantity: { type: "number" },
          exitPrice: { type: "number" },
          profitPercent: { type: "number", nullable: true },
          profitUsd: { type: "number", nullable: true },
          closedAt: { type: "string", format: "date-time" },
        },
      },
      ClosePositionResponse: {
        type: "object",
        properties: {
          success: { type: "boolean" },
          message: { type: "string" },
          partialClose: { $ref: "#/components/schemas/PartialClose" },
          trade: {
            type: "object",
            properties: {
              id: { type: "string" },
              remainingQuantity: { type: "number" },
              status: { type: "string" },
            },
          },
          forcedFullClose: { type: "boolean" },
          error: { type: "string" },
        },
      },
      PositionSnapshot: {
        type: "object",
        properties: {
          id: { type: "string" },
          currencyId: { type: "string" },
          cumulativePnlUsd: { type: "number" },
          cumulativePnlPct: { type: "number" },
          unrealizedPnlUsd: { type: "number" },
          unrealizedPnlPct: { type: "number" },
          positionType: { type: "string", nullable: true },
          currentPrice: { type: "number" },
          entryPrice: { type: "number", nullable: true },
          movingAverageData: { type: "object" },
          walletBalance: { type: "number" },
          positionSize: { type: "number" },
          positionValue: { type: "number" },
          timestamp: { type: "string", format: "date-time" },
          currency: {
            type: "object",
            properties: {
              symbol: { type: "string" },
              name: { type: "string" },
            },
          },
        },
      },
      PositionSummary: {
        type: "object",
        properties: {
          currencies: {
            type: "array",
            items: {
              type: "object",
              properties: {
                currencyId: { type: "string" },
                symbol: { type: "string" },
                name: { type: "string" },
                latestSnapshot: {
                  $ref: "#/components/schemas/PositionSnapshot",
                },
                firstSnapshot: { $ref: "#/components/schemas/PositionSnapshot" },
                totalRealizedPnlUsd: { type: "number" },
                totalRealizedPnlPct: { type: "number" },
                totalTrades: { type: "integer" },
                winningTrades: { type: "integer" },
              },
            },
          },
          overall: {
            type: "object",
            properties: {
              cumulativePnlUsd: { type: "number" },
              cumulativePnlPct: { type: "number" },
              startingBalance: { type: "number" },
              currentBalance: { type: "number" },
              totalReturnPct: { type: "number" },
            },
          },
        },
      },
      PriceData: {
        type: "object",
        properties: {
          symbol: { type: "string" },
          currentPrice: { type: "number" },
          movingAverageData: { type: "object" },
          strategy: { type: "string", enum: ["SINGLE_SMA", "SMA_CROSSOVER"] },
          priceChange24h: { type: "number" },
          isAboveMA: { type: "boolean" },
          historicalPrices: {
            type: "array",
            items: { type: "number" },
            description: "Last 30 days of prices",
          },
        },
      },
      TradingStats: {
        type: "object",
        properties: {
          totalTrades: { type: "integer" },
          winningTrades: { type: "integer" },
          losingTrades: { type: "integer" },
          winRate: { type: "number" },
          totalPnlUsd: { type: "number" },
          totalPnlPct: { type: "number" },
          averagePnlUsd: { type: "number" },
          averagePnlPct: { type: "number" },
          bestTrade: { type: "number" },
          worstTrade: { type: "number" },
          longestWinStreak: { type: "integer" },
          longestLoseStreak: { type: "integer" },
        },
      },
      PnlSummary: {
        type: "object",
        properties: {
          realizedPnl: {
            type: "number",
            description:
              "Sum of closed trade profits + partial close profits on open trades",
          },
          unrealizedPnl: {
            type: "number",
            description:
              "Sum of unrealized PnL across all Hyperliquid positions (0 if wallet not configured)",
          },
          totalPnl: {
            type: "number",
            description: "realizedPnl + unrealizedPnl",
          },
        },
        required: ["realizedPnl", "unrealizedPnl", "totalPnl"],
      },
      WalletInfo: {
        type: "object",
        properties: {
          configured: { type: "boolean" },
          balance: { type: "number" },
          walletAddress: { type: "string" },
          positions: {
            type: "array",
            items: {
              type: "object",
              properties: {
                coin: { type: "string" },
                size: { type: "number" },
                entryPrice: { type: "number" },
                positionValue: { type: "number" },
                unrealizedPnl: { type: "number" },
                leverage: {
                  type: "object",
                  properties: {
                    type: { type: "string" },
                    value: { type: "number" },
                  },
                },
              },
            },
          },
        },
      },
      WalletSnapshot: {
        type: "object",
        properties: {
          id: { type: "string" },
          balance: { type: "number" },
          timestamp: { type: "string", format: "date-time" },
        },
      },
    },
  },
};
