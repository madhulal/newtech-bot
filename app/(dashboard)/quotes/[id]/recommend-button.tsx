"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function RecommendButton({
  requestId,
  resultId,
}: Readonly<{ requestId: string; resultId: string }>) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  async function handleClick() {
    setSubmitting(true);
    await fetch(`/api/quotes/${requestId}/results/${resultId}/recommend`, { method: "POST" });
    router.refresh();
  }

  return (
    <button type="button" onClick={handleClick} disabled={submitting}>
      {submitting ? "Marking..." : "Mark as recommended"}
    </button>
  );
}
