import { AsyncLocalStorage } from "node:async_hooks";

// Node 24's AsyncContextFrame makes AsyncLocalStorage fast enough to use by
// default rather than threading a traceId parameter through every function
// signature. The orchestrator sets this before fanning out to connectors;
// piiRedaction/auditLog read it back automatically for audit correlation.
const traceStorage = new AsyncLocalStorage<string>();

export function runWithTraceId<T>(traceId: string, fn: () => T): T {
  return traceStorage.run(traceId, fn);
}

export function getTraceId(): string | undefined {
  return traceStorage.getStore();
}
