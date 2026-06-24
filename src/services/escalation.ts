import type { NormalizedQuoteResult, QuoteRequestData } from "./connectors/types";

export async function attemptAgenticFallback(
  _insurerCode: string,
  _request: QuoteRequestData,
): Promise<NormalizedQuoteResult> {
  // PRODUCTION TODO: this is where an agentic browser-control attempt would
  // go (e.g. Claude's computer-use tool, or Claude driving Playwright via
  // MCP) when a Tier 1 scripted/API attempt fails. Not implemented in this
  // PoC. Any real implementation MUST capture screenshots and the model's
  // reasoning alongside the action log — for a CBUAE-regulated broker, "an
  // AI decided what to click" needs a stronger audit trail than "a script
  // ran line 47." Run in an isolated, minimal-privilege environment. Never
  // pass raw insurer credentials through a prompt.
  throw new Error("Tier 2 (agentic fallback) is not implemented in this PoC.");
}
