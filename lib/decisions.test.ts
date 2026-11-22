import assert from "node:assert/strict";
import { test } from "node:test";
import { parseStoredDecisions, saveStoredDecisions } from "./decisions.ts";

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

test("drops decisions whose map key does not match their case id", () => {
  assert.deepEqual(
    parseStoredDecisions(
      JSON.stringify({
        "wrong-key": valid["alert-1"],
      }),
    ),
    {},
  );
});

test("drops decisions with invalid optional fields", () => {
  assert.deepEqual(
    parseStoredDecisions(
      JSON.stringify({
        "alert-1": { ...valid["alert-1"], finding: "invented" },
      }),
    ),
    {},
  );
});

test("starts empty for invalid JSON or non-object storage", () => {
  assert.deepEqual(parseStoredDecisions("{not-json"), {});
  assert.deepEqual(parseStoredDecisions(JSON.stringify([])), {});
  assert.deepEqual(parseStoredDecisions(null), {});
});

test("saves decisions through browser storage", () => {
  let saved = "";
  const storage = { setItem: (_key: string, value: string) => { saved = value; } };

  assert.equal(saveStoredDecisions(storage, "decisions", valid), true);
  assert.deepEqual(JSON.parse(saved), valid);
});

test("returns false when browser storage rejects a write", () => {
  const storage = {
    setItem: () => { throw new Error("storage unavailable"); },
  };

  assert.equal(saveStoredDecisions(storage, "decisions", valid), false);
});
