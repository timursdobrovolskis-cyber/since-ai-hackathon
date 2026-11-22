import type { Decision, DecisionKind } from "./types";

const DECISION_KINDS = new Set<DecisionKind>(["approved", "rejected", "watching", "escalated"]);

function isDecision(value: unknown): value is Decision {
  if (!value || typeof value !== "object") return false;
  const decision = value as Partial<Decision>;
  return (
    typeof decision.caseId === "string" &&
    typeof decision.assetId === "string" &&
    typeof decision.faultType === "string" &&
    typeof decision.kind === "string" &&
    DECISION_KINDS.has(decision.kind as DecisionKind) &&
    typeof decision.atHour === "number" &&
    Number.isFinite(decision.atHour) &&
    typeof decision.decidedAt === "string"
  );
}

/** Ignore malformed or stale browser data instead of letting it enter application state. */
export function parseStoredDecisions(value: string | null): Record<string, Decision> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(([key, decision]) => key.length > 0 && isDecision(decision)),
    ) as Record<string, Decision>;
  } catch {
    return {};
  }
}

/** Keep an in-memory decision usable when browser persistence is unavailable. */
export function saveStoredDecisions(
  storage: Pick<Storage, "setItem">,
  key: string,
  decisions: Record<string, Decision>,
): boolean {
  try {
    storage.setItem(key, JSON.stringify(decisions));
    return true;
  } catch {
    return false;
  }
}
