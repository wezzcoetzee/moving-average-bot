import { describe, it, expect } from "vitest";
import { validateDiscordWebhookUrl } from "../discord";

describe("validateDiscordWebhookUrl", () => {
  describe("valid URLs", () => {
    it("should accept a valid discord.com webhook URL", () => {
      // #given
      const url = "https://discord.com/api/webhooks/1234567890/abc-token";

      // #when / #then
      expect(() => validateDiscordWebhookUrl(url)).not.toThrow();
    });

    it("should accept a valid discordapp.com webhook URL", () => {
      // #given
      const url = "https://discordapp.com/api/webhooks/1234567890/abc-token";

      // #when / #then
      expect(() => validateDiscordWebhookUrl(url)).not.toThrow();
    });

    it("should accept a valid canary.discord.com webhook URL", () => {
      // #given
      const url = "https://canary.discord.com/api/webhooks/1234567890/abc-token";

      // #when / #then
      expect(() => validateDiscordWebhookUrl(url)).not.toThrow();
    });

    it("should return a URL object for a valid webhook", () => {
      // #given
      const raw = "https://discord.com/api/webhooks/1234567890/abc-token";

      // #when
      const result = validateDiscordWebhookUrl(raw);

      // #then
      expect(result).toBeInstanceOf(URL);
      expect(result.hostname).toBe("discord.com");
    });
  });

  describe("invalid protocol", () => {
    it("should throw for http:// webhook URLs", () => {
      // #given
      const url = "http://discord.com/api/webhooks/1234567890/abc-token";

      // #when / #then
      expect(() => validateDiscordWebhookUrl(url)).toThrow("Webhook must be https");
    });
  });

  describe("disallowed hosts", () => {
    it("should throw for a non-discord host", () => {
      // #given
      const url = "https://attacker.example.com/api/webhooks/1234567890/token";

      // #when / #then
      expect(() => validateDiscordWebhookUrl(url)).toThrow("Host not allowed");
    });

    it("should throw for localhost SSRF attempt", () => {
      // #given
      const url = "https://localhost/api/webhooks/1234567890/token";

      // #when / #then
      expect(() => validateDiscordWebhookUrl(url)).toThrow("Host not allowed");
    });

    it("should throw for AWS metadata endpoint SSRF attempt", () => {
      // #given
      const url = "http://169.254.169.254/latest/meta-data/";

      // #when / #then
      expect(() => validateDiscordWebhookUrl(url)).toThrow();
    });
  });

  describe("invalid path", () => {
    it("should throw for a discord.com URL with wrong path", () => {
      // #given
      const url = "https://discord.com/not/webhooks/path";

      // #when / #then
      expect(() => validateDiscordWebhookUrl(url)).toThrow("Path not allowed");
    });
  });
});
