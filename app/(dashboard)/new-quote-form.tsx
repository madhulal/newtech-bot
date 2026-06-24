"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { IndividualHealthFormData } from "@/src/services/productSchemas/individualHealth";

interface CustomerLookupResult {
  id: string;
  fullName: string;
  dateOfBirth: string;
  email: string | null;
}

function emptyToUndefined(value: string): string | undefined {
  return value === "" ? undefined : value;
}

export interface NewQuoteFormProps {
  initialCustomerId?: string;
  initialApplicant?: IndividualHealthFormData["applicant"];
  initialCoverage?: IndividualHealthFormData["coverage"];
  parentRequestId?: string;
}

export function NewQuoteForm({
  initialCustomerId,
  initialApplicant,
  initialCoverage,
  parentRequestId,
}: Readonly<NewQuoteFormProps>) {
  const router = useRouter();
  const [phone, setPhone] = useState(initialApplicant?.phone ?? "");
  const [customerId, setCustomerId] = useState(initialCustomerId ?? "");
  const [fullName, setFullName] = useState(initialApplicant?.fullName ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(initialApplicant?.dateOfBirth ?? "");
  const [email, setEmail] = useState(initialApplicant?.email ?? "");
  const [lookupStatus, setLookupStatus] = useState<"idle" | "found" | "not-found">(
    initialCustomerId ? "found" : "idle",
  );
  const [tier, setTier] = useState(initialCoverage?.tier ?? "standard");
  const [sumInsuredAed, setSumInsuredAed] = useState(initialCoverage?.sumInsuredAed ?? 100_000);
  const [dependents, setDependents] = useState(initialCoverage?.dependents ?? 0);
  const [preExistingConditions, setPreExistingConditions] = useState(
    initialCoverage?.preExistingConditions ?? false,
  );
  const [smoker, setSmoker] = useState(initialCoverage?.smoker ?? false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLookup() {
    const res = await fetch(`/api/customers/lookup?phone=${encodeURIComponent(phone)}`);
    if (res.ok) {
      const { customer } = (await res.json()) as { customer: CustomerLookupResult };
      setCustomerId(customer.id);
      setFullName(customer.fullName);
      setDateOfBirth(customer.dateOfBirth);
      setEmail(customer.email ?? "");
      setLookupStatus("found");
    } else {
      setCustomerId("");
      setLookupStatus("not-found");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const requestData = {
      productType: "individual_health" as const,
      applicant: { fullName, dateOfBirth, phone, email: emptyToUndefined(email) },
      coverage: { tier, sumInsuredAed, dependents, preExistingConditions, smoker },
    };

    const res = await fetch("/api/quotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: emptyToUndefined(customerId),
        parentRequestId,
        requestData,
      }),
    });

    if (res.ok) {
      const { requestId } = (await res.json()) as { requestId: string };
      router.push(`/quotes/${requestId}`);
    } else {
      const body = (await res.json()) as { error?: unknown };
      setError(typeof body.error === "string" ? body.error : "Submission failed");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>{parentRequestId ? "Resubmit with changes" : "New Individual Health request"}</h2>

      <fieldset>
        <legend>Customer</legend>
        <label htmlFor="phone">Phone</label>
        <input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        <button type="button" onClick={handleLookup}>
          Look up
        </button>
        {lookupStatus === "found" && <span> Existing customer found.</span>}
        {lookupStatus === "not-found" && <span> No existing customer — will create one.</span>}

        <div>
          <label htmlFor="fullName">Full name</label>
          <input
            id="fullName"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
        </div>
        <div>
          <label htmlFor="dateOfBirth">Date of birth</label>
          <input
            id="dateOfBirth"
            type="date"
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            required
          />
        </div>
        <div>
          <label htmlFor="email">Email (optional)</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      </fieldset>

      <fieldset>
        <legend>Coverage</legend>
        <div>
          <label htmlFor="tier">Tier</label>
          <select
            id="tier"
            value={tier}
            onChange={(e) =>
              setTier(e.target.value as IndividualHealthFormData["coverage"]["tier"])
            }
          >
            <option value="basic">Basic</option>
            <option value="standard">Standard</option>
            <option value="premium">Premium</option>
          </select>
        </div>
        <div>
          <label htmlFor="sumInsuredAed">Sum insured (AED)</label>
          <input
            id="sumInsuredAed"
            type="number"
            min={1}
            value={sumInsuredAed}
            onChange={(e) => setSumInsuredAed(Number(e.target.value))}
            required
          />
        </div>
        <div>
          <label htmlFor="dependents">Dependents</label>
          <input
            id="dependents"
            type="number"
            min={0}
            value={dependents}
            onChange={(e) => setDependents(Number(e.target.value))}
          />
        </div>
        <div>
          <label htmlFor="preExistingConditions">
            <input
              id="preExistingConditions"
              type="checkbox"
              checked={preExistingConditions}
              onChange={(e) => setPreExistingConditions(e.target.checked)}
            />
            Pre-existing conditions
          </label>
        </div>
        <div>
          <label htmlFor="smoker">
            <input
              id="smoker"
              type="checkbox"
              checked={smoker}
              onChange={(e) => setSmoker(e.target.checked)}
            />
            Smoker
          </label>
        </div>
      </fieldset>

      {error && <p role="alert">{error}</p>}

      <button type="submit" disabled={submitting}>
        {submitting ? "Submitting..." : "Get quotes"}
      </button>
    </form>
  );
}
