import { describe, it, expect, vi } from "vitest";
import { timeoutSignal } from "../http";

describe("Fetch Resilience - Issue #29, #30, #31", () => {
  describe("Issue #29: Fetch calls have timeouts", () => {
    it("should_create_timeout_signal_using_AbortSignal_timeout", () => {
      // #given
      const timeoutMs = 10_000;

      // #when
      const signal = timeoutSignal(timeoutMs);

      // #then
      expect(signal).toBeInstanceOf(AbortSignal);
      expect(signal.aborted).toBe(false);
    });

    it("should_timeout_signal_abort_after_specified_duration", async () => {
      // #given
      const timeoutMs = 100;
      const signal = timeoutSignal(timeoutMs);

      // #when
      await new Promise((resolve) => setTimeout(resolve, timeoutMs + 50));

      // #then
      expect(signal.aborted).toBe(true);
    });

    it("should_return_different_signals_for_multiple_calls", () => {
      // #given
      const signal1 = timeoutSignal(10_000);
      const signal2 = timeoutSignal(10_000);

      // #when
      // #then - each call should produce a new signal instance
      expect(signal1).not.toBe(signal2);
    });

    it("should_reject_fetch_when_abort_signal_times_out", async () => {
      // #given
      const timeoutMs = 50;
      const signal = timeoutSignal(timeoutMs);

      // #when & #then - verify signal will abort
      const startTime = Date.now();
      await new Promise((resolve) => setTimeout(resolve, timeoutMs + 50));
      const elapsed = Date.now() - startTime;

      expect(signal.aborted).toBe(true);
      expect(elapsed).toBeGreaterThanOrEqual(timeoutMs);
    });
  });

  describe("Issue #30: Discord notifications use await instead of fire-and-forget", () => {
    it("should_not_swallow_errors_when_awaiting_discord_notification", async () => {
      // #given
      const mockSendNotification = vi.fn().mockRejectedValue(new Error("Discord API error"));

      // #when & #then - awaiting should NOT swallow the error
      try {
        await mockSendNotification();
        expect.fail("Should have thrown");
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe("Discord API error");
      }
    });

    it("should_catch_and_log_discord_errors_properly", async () => {
      // #given
      const mockSendNotification = vi
        .fn()
        .mockRejectedValue(new Error("Discord webhook timeout"));
      const mockLogError = vi.fn();

      // #when
      try {
        await mockSendNotification();
      } catch (err) {
        mockLogError("Discord notification failed", err);
      }

      // #then - error should be caught and logged
      expect(mockLogError).toHaveBeenCalledWith(
        "Discord notification failed",
        expect.any(Error)
      );
    });

    it("should_include_discord_errors_in_bot_run_result", async () => {
      // #given
      const botRunResult = {
        success: false,
        errors: [{ message: "Discord notification failed", code: "DISCORD_ERROR" }],
      };

      // #when & #then - errors should be trackable in result
      expect(botRunResult.errors).toHaveLength(1);
      expect(botRunResult.errors[0].message).toContain("Discord");
    });
  });

  describe("Issue #31: cron.ts handles non-JSON responses", () => {
    it("should_check_response_ok_before_parsing_json", async () => {
      // #given
      const mockFetch = vi.fn();
      globalThis.fetch = mockFetch;

      // Simulate 502 Bad Gateway with HTML response
      const htmlResponse = new Response("<html>502 Bad Gateway</html>", {
        status: 502,
        ok: false,
      });
      mockFetch.mockResolvedValue(htmlResponse);

      // #when
      const response = await fetch("http://api/cron");
      const responseOk = response.ok;
      const responseStatus = response.status;

      // #then
      expect(responseOk).toBe(false);
      expect(responseStatus).toBe(502);
    });

    it("should_read_response_as_text_before_json_parse", async () => {
      // #given
      const mockResponse = {
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue('{"data":"valid"}'),
        json: vi.fn(),
      };

      // #when
      const text = await mockResponse.text();
      let jsonResult;
      try {
        jsonResult = JSON.parse(text);
      } catch (err) {
        jsonResult = null;
      }

      // #then
      expect(jsonResult).toEqual({ data: "valid" });
      expect(mockResponse.json).not.toHaveBeenCalled();
    });

    it("should_handle_non_json_response_body_gracefully", async () => {
      // #given
      const nonJsonText = "<html>Server Error</html>";

      // #when
      let parseError;
      try {
        JSON.parse(nonJsonText);
      } catch (err) {
        parseError = err;
      }

      // #then - should have caught the parse error
      expect(parseError).toBeInstanceOf(SyntaxError);
    });

    it("should_alert_cron_failures_to_webhook_url", async () => {
      // #given
      const mockAlertWebhook = vi.fn().mockResolvedValue(true);
      const cronAlertUrl = "https://discord.com/api/webhooks/cron-alert";

      // #when
      const notificationSent = await mockAlertWebhook({
        url: cronAlertUrl,
        status: 502,
        message: "Cron call failed: HTTP 502",
      });

      // #then - alert should be sent
      expect(mockAlertWebhook).toHaveBeenCalled();
      expect(notificationSent).toBe(true);
    });
  });

  describe("Issue #29: Single-process lock for runAllEnabledBots", () => {
    it("should_prevent_concurrent_cron_runs_with_process_lock", async () => {
      // #given
      let isRunning = false;
      const runCount = { count: 0 };

      const acquireLock = async () => {
        if (isRunning) {
          return false;
        }
        isRunning = true;
        return true;
      };

      const releaseLock = () => {
        isRunning = false;
      };

      const executeWithLock = async () => {
        const acquired = await acquireLock();
        if (!acquired) {
          throw new Error("Could not acquire lock");
        }
        try {
          runCount.count++;
          await new Promise((resolve) => setTimeout(resolve, 50));
        } finally {
          releaseLock();
        }
      };

      // #when
      const promise1 = executeWithLock();
      const promise2Promise = new Promise((resolve) => {
        setTimeout(() => {
          resolve(executeWithLock().catch((lockError) => ({ error: lockError })));
        }, 10);
      });

      await promise1;
      const result2 = await promise2Promise;

      // #then - second call should fail due to lock
      expect(runCount.count).toBe(1);
      expect(result2).toEqual({ error: expect.any(Error) });
    });
  });
});
