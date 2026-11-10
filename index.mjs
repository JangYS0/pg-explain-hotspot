/**
 * Zero-dependency PostgreSQL EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) analyzer.
 * Interactive flamegraph visualizer: https://global-utils.com/en/sql-explain-visualizer
 */

export function analyzeExplainJson(rawInput) {
  const parsed = typeof rawInput === "string" ? JSON.parse(rawInput) : rawInput;
  const rootWrapper = Array.isArray(parsed) ? parsed[0] : parsed;
  if (!rootWrapper || !rootWrapper.Plan) {
    throw new Error("Expected PostgreSQL EXPLAIN (FORMAT JSON) output containing a root 'Plan' object.");
  }

  const flatNodes = [];
  const warnings = [];

  function walk(node, depth = 0) {
    const loops = Number(node["Actual Loops"] ?? 1) || 1;
    const inclusiveMs = (Number(node["Actual Total Time"] ?? 0) || 0) * loops;
    const children = Array.isArray(node.Plans) ? node.Plans : [];

    let childrenMs = 0;
    for (const child of children) {
      childrenMs += walk(child, depth + 1);
    }

    const exclusiveMs = Math.max(0, inclusiveMs - childrenMs);
    const planRows = Number(node["Plan Rows"] ?? 0) || 0;
    const actualRows = Number(node["Actual Rows"] ?? 0) || 0;
    const removedByFilter =
      (Number(node["Rows Removed by Filter"] ?? 0) || 0) +
      (Number(node["Rows Removed by Index Recheck"] ?? 0) || 0);
    const tempWrittenBlocks =
      (Number(node["Temp Written Blocks"] ?? 0) || 0) +
      (Number(node["Local Written Blocks"] ?? 0) || 0);
    const sharedReadBlocks = Number(node["Shared Read Blocks"] ?? 0) || 0;
    const sharedHitBlocks = Number(node["Shared Hit Blocks"] ?? 0) || 0;

    const label = node["Relation Name"]
      ? `${node["Node Type"]} on ${node["Relation Name"]}`
      : node["Node Type"] || "Unknown Node";

    const entry = {
      depth,
      nodeType: node["Node Type"],
      relation: node["Relation Name"] || null,
      indexName: node["Index Name"] || null,
      label,
      loops,
      inclusiveMs: Number(inclusiveMs.toFixed(3)),
      exclusiveMs: Number(exclusiveMs.toFixed(3)),
      planRows,
      actualRows,
      rowEstimateRatio: planRows > 0 ? Number((actualRows / planRows).toFixed(2)) : null,
      removedByFilter,
      tempWrittenKiB: tempWrittenBlocks * 8,
      sharedReadKiB: sharedReadBlocks * 8,
      sharedHitKiB: sharedHitBlocks * 8
    };
    flatNodes.push(entry);

    if (removedByFilter > 1000 && removedByFilter > actualRows * 5) {
      warnings.push({
        severity: "HIGH",
        kind: "SILENT_FILTER_DROP",
        node: label,
        detail: `Filtered out ${removedByFilter.toLocaleString()} rows after read while keeping ${actualRows.toLocaleString()} rows. Consider a composite or partial index.`
      });
    }
    if (tempWrittenBlocks > 0) {
      warnings.push({
        severity: "HIGH",
        kind: "DISK_TEMP_SPILL",
        node: label,
        detail: `Spilled ${(tempWrittenBlocks * 8).toLocaleString()} KiB (${tempWrittenBlocks} blocks) to temporary disk due to insufficient work_mem.`
      });
    }
    if (planRows > 0 && (actualRows / planRows >= 10 || (actualRows > 0 && planRows / actualRows >= 10 && planRows >= 1000))) {
      warnings.push({
        severity: "MEDIUM",
        kind: "ROW_ESTIMATE_SKEW",
        node: label,
        detail: `Planner estimated ${planRows.toLocaleString()} rows vs ${actualRows.toLocaleString()} actual rows per loop. Check ANALYZE statistics or correlated columns.`
      });
    }

    return inclusiveMs;
  }

  const rootTotalMs = walk(rootWrapper.Plan, 0);
  const executionTimeMs = Number(rootWrapper["Execution Time"] ?? rootTotalMs);
  const planningTimeMs = Number(rootWrapper["Planning Time"] ?? 0);

  for (const n of flatNodes) {
    n.exclusivePct = rootTotalMs > 0 ? Number(((n.exclusiveMs / rootTotalMs) * 100).toFixed(1)) : 0;
  }

  const hotspots = [...flatNodes].sort((a, b) => b.exclusiveMs - a.exclusiveMs);

  return {
    planningTimeMs,
    executionTimeMs,
    nodeCount: flatNodes.length,
    hotspots,
    warnings
  };
}
