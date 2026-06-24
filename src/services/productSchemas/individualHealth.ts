import { z } from "zod";

// Zod schema + form field metadata for the individual_health product type.
// Adding a second product type later means adding a new schema/component
// here, not editing this one.
export const individualHealthSchema = z.object({
  productType: z.literal("individual_health"),
  applicant: z.object({
    fullName: z.string().min(1),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected ISO date (YYYY-MM-DD)"),
    phone: z.string().min(7),
    email: z.string().email().optional(),
  }),
  coverage: z.object({
    tier: z.enum(["basic", "standard", "premium"]),
    sumInsuredAed: z.number().positive(),
    dependents: z.number().int().min(0),
    preExistingConditions: z.boolean(),
    preExistingDetails: z.string().optional(),
    smoker: z.boolean(),
  }),
});

export type IndividualHealthFormData = z.infer<typeof individualHealthSchema>;

export const individualHealthFormFields = {
  tiers: ["basic", "standard", "premium"] as const,
};
