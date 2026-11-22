import assert from "node:assert/strict";
import { test } from "node:test";
import { parseStoredDecisions } from "./decisions.ts";

const valid = {
  "alert-1": {
    caseId: "alert-1",
    assetId: "PUMP-01",
    faultType: "bearing_wear",
    kind: "approved",
    atHour: 120,
    decidedAt: "2026-11-08T07:00:00.000Z",
  },
};

test("loads valid stored decisions", () => {
  assert.deepEqual(parseStoredDecisions(JSON.stringify(valid)), valid);
});

test("drops malformed entries while keeping valid decisions", () => {
  assert.deepEqual(
    parseStoredDecisions(
      JSON.stringify({
        ...valid,
        broken: { caseId: "broken", kind: "unknown" },
      }),
    ),
    valid,
  );
});

test("starts empty for invalid JSON or non-object storage", () => {
  assert.deepEqual(parseStoredDecisions("{not-json"), {});
  assert.deepEqual(parseStoredDecisions(JSON.stringify([])), {});
  assert.deepEqual(parseStoredDecisions(null), {});
});
