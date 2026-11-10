#!/usr/bin/env node
import fs from "node:fs";
import { analyzeExplainJson } from "./index.mjs";

const SAMPLE_PLAN = [
  {
    "Plan": {
      "Node Type": "Limit",
      "Actual Total Time": 148.42,
      "Actual Rows": 50,
      "Actual Loops": 1,
      "Plan Rows": 50,
      "Plans": [
        {
          "Node Type": "Sort",
          "Sort Key": ["orders.created_at DESC"],
          "Sort Method": "external merge",
          "Sort Space Used": 18432,
          "Sort Space Type": "Disk",
          "Temp Written Blocks": 2304,
          "Actual Total Time": 148.35,
          "Actual Rows": 50,
          "Actual Loops": 1,
          "Plan Rows": 420,
          "Plans": [
            {
              "Node Type": "Index Scan",
              "Index Name": "idx_orders_tenant_id",
              "Relation Name": "orders",
              "Actual Total Time": 96.1,
              "Actual Rows": 14200,
              "Actual Loops": 1,
              "Plan Rows": 420,
              "Rows Removed by Filter": 185400,
              "Shared Hit Blocks": 4120,
              "Shared Read Blocks": 9840
            }
          ]
        }
      ]
    },
    "Planning Time": 0.84,
    "Execution Time": 151.12
  }
];

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log(`pg-explain-hotspot — Zero-dependency PostgreSQL EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) analyzer

Usage:
  node ./cli.mjs <explain-plan.json>
  node ./cli.mjs --demo

Interactive Flamegraph Visualizer (100% Client-Side, 0B Uploaded):
  https://global-utils.com/en/sql-explain-visualizer`);
  process.exit(0);
}

const raw = args.includes("--demo") || args.length === 0
  ? SAMPLE_PLAN
  : fs.readFileSync(args[0], "utf8");

const report = analyzeExplainJson(raw);
console.log(`\nPostgreSQL EXPLAIN Summary — Planning: ${report.planningTimeMs} ms | Execution: ${report.executionTimeMs} ms | Nodes: ${report.nodeCount}`);
console.log("─".repeat(88));
for (const h of report.hotspots.slice(0, 8)) {
  console.log(
    `[${String(h.exclusivePct).padStart(5)}%] ${h.exclusiveMs.toFixed(2).padStart(8)} ms  ${h.label} (rows=${h.actualRows}, loops=${h.loops})`
  );
}
if (report.warnings.length > 0) {
  console.log("\nDetected Bottlenecks:");
  for (const w of report.warnings) {
    console.log(`  - [${w.severity}] ${w.kind} @ ${w.node}: ${w.detail}`);
  }
}
console.log("\nInteractive Flamegraph: https://global-utils.com/en/sql-explain-visualizer\n");
