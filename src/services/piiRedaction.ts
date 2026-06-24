const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
// UAE numbers: optional +971/00971 country code, or a local 05x mobile / landline format.
const PHONE_PATTERN = /(?:\+971|00971|0)\d{8,9}/g;
// Emirates ID: 784-YYYY-NNNNNNN-N (with or without dashes).
const EMIRATES_ID_PATTERN = /\b78[4]-?\d{4}-?\d{7}-?\d\b/g;

const MAX_FREE_TEXT_LENGTH = 200;

function maskName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  return parts.map((part) => `${part[0]?.toUpperCase() ?? ""}***`).join(" ");
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "***";
  return `***${digits.slice(-4)}`;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain || !local) return "***";
  return `${local[0] ?? "*"}***@${domain}`;
}

function maskDateOfBirth(dateOfBirth: string): string {
  const year = dateOfBirth.match(/^\d{4}/)?.[0];
  return year ? `${year}-**-**` : "***";
}

function scrubFreeText(text: string): string {
  return text
    .replace(EMAIL_PATTERN, "[redacted-email]")
    .replace(EMIRATES_ID_PATTERN, "[redacted-emirates-id]")
    .replace(PHONE_PATTERN, "[redacted-phone]");
}

function truncate(text: string): string {
  return text.length > MAX_FREE_TEXT_LENGTH ? `${text.slice(0, MAX_FREE_TEXT_LENGTH)}...` : text;
}

export interface StructuredPii {
  name?: string;
  phone?: string;
  email?: string;
  dateOfBirth?: string;
}

/**
 * Redacts a free-text string: scrubs email/phone/Emirates ID patterns, then truncates.
 */
export function redactFreeText(text: string): string {
  return truncate(scrubFreeText(text));
}

/**
 * Redacts known structured PII fields (name, phone, email, dateOfBirth) via
 * masking rather than pattern scrubbing, since their shape is already known.
 */
export function redactStructuredFields(fields: StructuredPii): StructuredPii {
  const result: StructuredPii = {};
  if (fields.name !== undefined) result.name = maskName(fields.name);
  if (fields.phone !== undefined) result.phone = maskPhone(fields.phone);
  if (fields.email !== undefined) result.email = maskEmail(fields.email);
  if (fields.dateOfBirth !== undefined) result.dateOfBirth = maskDateOfBirth(fields.dateOfBirth);
  return result;
}

/**
 * Recursively redacts a details object before it's written to the audit log:
 * known structured PII keys are masked, all other string values are
 * pattern-scrubbed and truncated, nested objects/arrays are walked.
 */
export function redactAuditDetails(details: Record<string, unknown>): Record<string, unknown> {
  const structuredKeys = new Set(["name", "fullName", "phone", "email", "dateOfBirth"]);

  function redactValue(key: string, value: unknown): unknown {
    if (value === null || value === undefined) return value;
    if (typeof value === "string") {
      if (structuredKeys.has(key)) {
        if (key === "phone") return maskPhone(value);
        if (key === "email") return maskEmail(value);
        if (key === "dateOfBirth") return maskDateOfBirth(value);
        return maskName(value);
      }
      return redactFreeText(value);
    }
    if (Array.isArray(value)) {
      return value.map((item) => redactValue(key, item));
    }
    if (typeof value === "object") {
      return redactAuditDetails(value as Record<string, unknown>);
    }
    return value;
  }

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(details)) {
    result[key] = redactValue(key, value);
  }
  return result;
}
