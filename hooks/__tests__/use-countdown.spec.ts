// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useCountdownToMidnightUTC } from "../use-countdown";

describe("useCountdownToMidnightUTC", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe("Happy Path - Standard countdown behavior", () => {
    it("should calculate time remaining to midnight UTC correctly", () => {
      // #given current time is 23:30:45 UTC
      const mockDate = new Date("2024-01-15T23:30:45.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then countdown shows correct time to midnight (29 minutes, 15 seconds)
      expect(result.current.hours).toBe(0);
      expect(result.current.minutes).toBe(29);
      expect(result.current.seconds).toBe(15);
      expect(result.current.formatted).toBe("0h 29m 15s");
    });

    it("should update countdown every second", () => {
      // #given current time is 23:30:00 UTC
      const mockDate = new Date("2024-01-15T23:30:00.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then initial countdown is correct
      expect(result.current.seconds).toBe(0);

      // #when 1 second passes
      act(() => {
        vi.advanceTimersByTime(1000);
      });

      // #then countdown decreases by 1 second
      expect(result.current.minutes).toBe(29);
      expect(result.current.seconds).toBe(59);
    });

    it("should handle hours-long countdowns", () => {
      // #given current time is 12:00:00 UTC (12 hours to midnight)
      const mockDate = new Date("2024-01-15T12:00:00.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then countdown shows 12 hours remaining
      expect(result.current.hours).toBe(12);
      expect(result.current.minutes).toBe(0);
      expect(result.current.seconds).toBe(0);
      expect(result.current.formatted).toBe("12h 0m 0s");
    });
  });

  describe("Edge Cases - Boundary conditions", () => {
    it("should handle countdown when exactly at midnight", () => {
      // #given current time is exactly midnight UTC
      const mockDate = new Date("2024-01-15T00:00:00.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then countdown shows full 24 hours to next midnight
      expect(result.current.hours).toBe(24);
      expect(result.current.minutes).toBe(0);
      expect(result.current.seconds).toBe(0);
      expect(result.current.formatted).toBe("24h 0m 0s");
    });

    it("should handle countdown one millisecond before midnight", () => {
      // #given current time is 23:59:59.999 UTC
      const mockDate = new Date("2024-01-15T23:59:59.999Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then countdown shows 0h 0m 0s (rounds down to nearest second)
      expect(result.current.hours).toBe(0);
      expect(result.current.minutes).toBe(0);
      expect(result.current.seconds).toBe(0);
      expect(result.current.formatted).toBe("0h 0m 0s");
    });

    it("should reset to 24 hours after midnight passes", () => {
      // #given current time is 23:59:59 UTC
      const mockDate = new Date("2024-01-15T23:59:59.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then countdown shows 0h 0m 1s
      expect(result.current.seconds).toBe(1);

      // #when time advances past midnight (2 seconds)
      act(() => {
        vi.advanceTimersByTime(2000);
      });

      // #then countdown resets to nearly 24 hours
      expect(result.current.hours).toBe(23);
      expect(result.current.minutes).toBe(59);
      expect(result.current.seconds).toBe(59);
    });

    it("should handle leap second scenarios gracefully", () => {
      // #given current time includes a leap second situation
      const mockDate = new Date("2024-06-30T23:59:59.500Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then countdown calculates without throwing errors
      expect(result.current.hours).toBe(0);
      expect(result.current.minutes).toBe(0);
      expect(result.current.seconds).toBe(0);
    });
  });

  describe("Timer Management - Lifecycle and cleanup", () => {
    it("should start timer on mount", () => {
      // #given current time is set
      const mockDate = new Date("2024-01-15T12:00:00.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());
      const initialSeconds = result.current.seconds;

      // #when time advances
      act(() => {
        vi.advanceTimersByTime(1000);
      });

      // #then countdown updates automatically
      expect(result.current.seconds).not.toBe(initialSeconds);
    });

    it("should cleanup timer on unmount", () => {
      // #given hook is rendered
      const mockDate = new Date("2024-01-15T12:00:00.000Z");
      vi.setSystemTime(mockDate);
      const { unmount } = renderHook(() => useCountdownToMidnightUTC());

      // #when hook unmounts
      unmount();

      // #then no error occurs and timers are cleared
      expect(() => {
        act(() => {
          vi.advanceTimersByTime(1000);
        });
      }).not.toThrow();
    });

    it("should not create multiple intervals on re-render", () => {
      // #given hook is rendered
      const mockDate = new Date("2024-01-15T12:00:00.000Z");
      vi.setSystemTime(mockDate);
      const { rerender } = renderHook(() => useCountdownToMidnightUTC());

      // #when hook re-renders multiple times
      rerender();
      rerender();
      rerender();

      // #then only one interval is active (no timer leaks)
      const timerCount = vi.getTimerCount();
      expect(timerCount).toBe(1);
    });
  });

  describe("Formatted Output - String representation", () => {
    it("should format single digit values without zero-padding", () => {
      // #given 5h 3m 7s remaining
      const mockDate = new Date("2024-01-15T18:56:53.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then formatted string uses single digits
      expect(result.current.formatted).toBe("5h 3m 7s");
    });

    it("should format double digit values correctly", () => {
      // #given 15h 45m 30s remaining
      const mockDate = new Date("2024-01-15T08:14:30.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then formatted string shows double digits
      expect(result.current.formatted).toBe("15h 45m 30s");
    });

    it("should format zero values correctly", () => {
      // #given exactly midnight
      const mockDate = new Date("2024-01-15T00:00:00.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then formatted string shows 24h 0m 0s
      expect(result.current.formatted).toBe("24h 0m 0s");
    });
  });

  describe("Cross-Day Transitions - Date boundary handling", () => {
    it("should handle month-end transitions correctly", () => {
      // #given last second of January
      const mockDate = new Date("2024-01-31T23:59:59.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then countdown shows 0h 0m 1s
      expect(result.current.seconds).toBe(1);

      // #when time crosses into February
      act(() => {
        vi.advanceTimersByTime(2000);
      });

      // #then countdown resets correctly for new day
      expect(result.current.hours).toBe(23);
    });

    it("should handle year-end transitions correctly", () => {
      // #given last second of the year
      const mockDate = new Date("2024-12-31T23:59:59.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then countdown shows 0h 0m 1s
      expect(result.current.seconds).toBe(1);

      // #when time crosses into new year
      act(() => {
        vi.advanceTimersByTime(2000);
      });

      // #then countdown resets correctly for new year
      expect(result.current.hours).toBe(23);
    });

    it("should handle DST transitions without breaking (UTC unaffected)", () => {
      // #given time during DST transition in some timezone
      const mockDate = new Date("2024-03-10T12:00:00.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then countdown calculates correctly (UTC has no DST)
      expect(result.current.hours).toBe(12);
      expect(result.current.minutes).toBe(0);
      expect(result.current.seconds).toBe(0);
    });
  });

  describe("Precision and Rounding - Mathematical accuracy", () => {
    it("should floor fractional seconds correctly", () => {
      // #given 30.9 seconds remaining (should floor to 30)
      const mockDate = new Date("2024-01-15T23:59:29.100Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then seconds are floored, not rounded
      expect(result.current.seconds).toBe(30);
    });

    it("should calculate millisecond-precision differences correctly", () => {
      // #given time with milliseconds
      const mockDate = new Date("2024-01-15T12:34:56.789Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then calculation uses full millisecond precision
      expect(result.current.hours).toBe(11);
      expect(result.current.minutes).toBe(25);
      expect(result.current.seconds).toBe(3);
    });
  });

  describe("Continuous Operation - Long-running stability", () => {
    it("should maintain accuracy over multiple updates", () => {
      // #given starting time
      const mockDate = new Date("2024-01-15T23:59:55.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then initial state is correct
      expect(result.current.seconds).toBe(5);

      // #when time advances 1 second at a time (5 times)
      for (let i = 0; i < 5; i++) {
        act(() => {
          vi.advanceTimersByTime(1000);
        });
      }

      // #then at exactly midnight, countdown resets to 24 hours (next midnight)
      expect(result.current.hours).toBe(24);
      expect(result.current.minutes).toBe(0);
      expect(result.current.seconds).toBe(0);
    });

    it("should not accumulate drift over many ticks", () => {
      // #given starting at 23:00:00 UTC
      const mockDate = new Date("2024-01-15T23:00:00.000Z");
      vi.setSystemTime(mockDate);

      // #when hook is rendered
      const { result } = renderHook(() => useCountdownToMidnightUTC());

      // #then initial countdown is 1 hour
      expect(result.current.hours).toBe(1);

      // #when 30 ticks pass (30 seconds)
      for (let i = 0; i < 30; i++) {
        act(() => {
          vi.advanceTimersByTime(1000);
        });
      }

      // #then countdown is accurate (0h 59m 30s)
      expect(result.current.hours).toBe(0);
      expect(result.current.minutes).toBe(59);
      expect(result.current.seconds).toBe(30);
    });
  });
});
