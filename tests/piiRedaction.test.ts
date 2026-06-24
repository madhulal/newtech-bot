import { describe, expect, it } from "vitest";
import {
  redactAuditDetails,
  redactFreeText,
  redactStructuredFields,
} from "../src/services/piiRedaction";

describe("redactStructuredFields", () => {
  it("masks a full name to initials", () => {
    expect(redactStructuredFields({ name: "Fatima Al Mansoori" })).toEqual({
      name: "F*** A*** M***",
    });
  });

  it("masks a phone number, keeping the last 4 digits", () => {
    expect(redactStructuredFields({ phone: "0501234567" })).toEqual({
      phone: "***4567",
    });
  });

  it("masks an email, keeping the first letter and domain", () => {
    expect(redactStructuredFields({ email: "fatima@example.com" })).toEqual({
      email: "f***@example.com",
    });
  });

  it("leaves unspecified fields absent", () => {
    expect(redactStructuredFields({ name: "Omar Khalid" })).toEqual({
      name: "O*** K***",
    });
  });
});

describe("redactFreeText", () => {
  it("scrubs email addresses", () => {
    expect(redactFreeText("contact me at fatima@example.com please")).toBe(
      "contact me at [redacted-email] please",
    );
  });

  it("scrubs UAE phone numbers", () => {
    expect(redactFreeText("call 0501234567 tomorrow")).toBe("call [redacted-phone] tomorrow");
  });

  it("scrubs Emirates ID numbers", () => {
    expect(redactFreeText("ID is 784-1988-1234567-1")).toBe("ID is [redacted-emirates-id]");
  });

  it("truncates text beyond the max length", () => {
    const longText = "a".repeat(250);
    const result = redactFreeText(longText);
    expect(result.endsWith("...")).toBe(true);
    expect(result.length).toBe(203);
  });

  it("leaves clean text under the limit unchanged", () => {
    expect(redactFreeText("a clean short string")).toBe("a clean short string");
  });
});

describe("redactAuditDetails", () => {
  it("masks known structured PII keys", () => {
    const result = redactAuditDetails({ fullName: "Omar Khalid", phone: "0559876543" });
    expect(result).toEqual({ fullName: "O*** K***", phone: "***6543" });
  });

  it("pattern-scrubs free-text fields", () => {
    const result = redactAuditDetails({ notes: "reach out at omar@example.com" });
    expect(result).toEqual({ notes: "reach out at [redacted-email]" });
  });

  it("masks dateOfBirth to year-only, never the full date", () => {
    const result = redactAuditDetails({ dateOfBirth: "1988-03-14" });
    expect(result).toEqual({ dateOfBirth: "1988-**-**" });
  });

  it("recurses into nested objects", () => {
    const result = redactAuditDetails({ applicant: { fullName: "Omar Khalid" } });
    expect(result).toEqual({ applicant: { fullName: "O*** K***" } });
  });

  it("recurses into arrays", () => {
    const result = redactAuditDetails({ notes: ["call 0501234567"] });
    expect(result).toEqual({ notes: ["call [redacted-phone]"] });
  });

  it("passes through non-string, non-object values unchanged", () => {
    const result = redactAuditDetails({ count: 5, active: true, missing: null });
    expect(result).toEqual({ count: 5, active: true, missing: null });
  });
});
