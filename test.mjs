import test from "node:test";
import assert from "node:assert/strict";
import { analyzeExplainJson } from "./index.mjs";

test("computes exclusive node time and detects filter drop, disk spill, and row skew", () => {
  const sample = [
    {
      "Planning Time": 0.42,
      "Execution Time": 125.5,
      Plan: {
        "Node Type": "Sort",
        "Actual Loops": 1,
        "Actual Total Time": 120.0,
        "Plan Rows": 100,
        "Actual Rows": 5000,
        "Temp Written Blocks": 64,
        Plans: [
          {
            "Node Type": "Seq Scan",
            "Relation Name": "orders",
            "Actual Loops": 1,
            "Actual Total Time": 95.0,
            "Plan Rows": 5000,
            "Actual Rows": 200,
            "Rows Removed by Filter": 25000,
            "Shared Read Blocks": 400
          }
        ]
      }
    }
  ];

  const result = analyzeExplainJson(sample);
  assert.equal(result.nodeCount, 2);
  assert.equal(result.planningTimeMs, 0.42);
  assert.equal(result.executionTimeMs, 125.5);

  const scanNode = result.hotspots[0];
  assert.equal(scanNode.label, "Seq Scan on orders");
  assert.equal(scanNode.exclusiveMs, 95);

  const sortNode = result.hotspots[1];
  assert.equal(sortNode.exclusiveMs, 25);
  assert.equal(sortNode.tempWrittenKiB, 512);

  const kinds = new Set(result.warnings.map((w) => w.kind));
  assert.ok(kinds.has("SILENT_FILTER_DROP"));
  assert.ok(kinds.has("DISK_TEMP_SPILL"));
  assert.ok(kinds.has("ROW_ESTIMATE_SKEW"));
});

test("rejects invalid JSON without root Plan object", () => {
  assert.throws(() => analyzeExplainJson({}), /Expected PostgreSQL EXPLAIN/);
});
