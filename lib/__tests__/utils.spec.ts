import { describe, it, expect } from "vitest";
import { cn } from "../utils";

describe("utils", () => {
  describe("cn", () => {
    it("should merge single class", () => {
      expect(cn("text-red-500")).toBe("text-red-500");
    });

    it("should merge multiple classes", () => {
      expect(cn("text-red-500", "bg-blue-500")).toBe("text-red-500 bg-blue-500");
    });

    it("should handle conditional classes", () => {
      const isActive = true;
      const isDisabled = false;

      expect(cn("base", isActive && "active", isDisabled && "disabled")).toBe(
        "base active"
      );
    });

    it("should handle false, null, undefined values", () => {
      expect(cn("base", false, null, undefined, "end")).toBe("base end");
    });

    it("should merge tailwind classes and remove conflicts", () => {
      expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
    });

    it("should handle object syntax", () => {
      expect(cn({ "text-red-500": true, "text-blue-500": false })).toBe(
        "text-red-500"
      );
    });

    it("should handle array syntax", () => {
      expect(cn(["text-red-500", "bg-blue-500"])).toBe("text-red-500 bg-blue-500");
    });

    it("should return empty string for no arguments", () => {
      expect(cn()).toBe("");
    });

    it("should handle complex tailwind merging", () => {
      expect(cn("text-sm text-gray-500", "text-lg")).toBe("text-gray-500 text-lg");
    });

    it("should handle responsive and state variants", () => {
      expect(cn("hover:bg-red-500", "hover:bg-blue-500")).toBe("hover:bg-blue-500");
    });
  });
});
