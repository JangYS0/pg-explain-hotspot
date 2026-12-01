# pg-explain-hotspot

[![CI](https://github.com/JangYS0/pg-explain-hotspot/actions/workflows/ci.yml/badge.svg)](https://github.com/JangYS0/pg-explain-hotspot/actions/workflows/ci.yml) ![Node >=18](https://img.shields.io/badge/node-%3E%3D18-339933?style=flat-square) ![Zero Dependencies](https://img.shields.io/badge/dependencies-0-0f172a?style=flat-square) ![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)

Zero-dependency CLI & ESM library for analyzing PostgreSQL `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` query plans:
- Computes true **Exclusive Node Time** (`(Actual Total Time × Actual Loops) - sum(Children)`)
- Flags **Silent Filter Drops** (`Rows Removed by Filter` >> `Actual Rows`)
- Flags **`work_mem` Disk Spills** (`Temp Written Blocks × 8 KiB`)
- Flags **Planner Row-Estimate Skew** (`Plan Rows` vs `Actual Rows`)

👉 **Interactive Browser Flamegraph Visualizer (100% Client-Side, `0 B` Server Upload):**  
**[https://global-utils.com/en/sql-explain-visualizer](https://global-utils.com/en/sql-explain-visualizer)** ([한국어 버전](https://global-utils.com/ko/sql-explain-visualizer))

![PostgreSQL EXPLAIN ANALYZE Flamegraph Visualizer](./docs/sql-explain-visualizer.png)

---

## Quick Start

Export a JSON execution plan from `psql`, `pgAdmin`, or `DataGrip`:

```sql
EXPLAIN (ANALYZE, BUFFERS, VERBOSE, FORMAT JSON)
SELECT *
FROM orders
WHERE tenant_id = 42 AND status = 'PAID'
ORDER BY created_at DESC
LIMIT 50;
```

Run the CLI locally with zero npm dependencies:

```bash
git clone https://github.com/JangYS0/pg-explain-hotspot.git
cd pg-explain-hotspot

# Run built-in demo plan
node ./cli.mjs --demo

# Analyze your own JSON plan
node ./cli.mjs ./my-plan.json
```

### Example Output

```text
PostgreSQL EXPLAIN Summary — Planning: 0.84 ms | Execution: 151.12 ms | Nodes: 3
────────────────────────────────────────────────────────────────────────────────────────
[ 64.7%]    96.10 ms  Index Scan on orders (rows=14200, loops=1)
[ 35.2%]    52.25 ms  Sort (rows=50, loops=1)
[  0.0%]     0.07 ms  Limit (rows=50, loops=1)

Detected Bottlenecks:
  - [HIGH] SILENT_FILTER_DROP @ Index Scan on orders: Filtered out 185,400 rows after read while keeping 14,200 rows. Consider a composite or partial index.
  - [HIGH] DISK_TEMP_SPILL @ Sort: Spilled 18,432 KiB (2304 blocks) to temporary disk due to insufficient work_mem.
  - [MEDIUM] ROW_ESTIMATE_SKEW @ Index Scan on orders: Planner estimated 420 rows vs 14,200 actual rows per loop.
```

---

## Companion Zero-Upload Developer Tools ([NerdKit](https://global-utils.com))

All tools execute strictly in local browser RAM (`0 B` uploaded over the network):

- **[PostgreSQL EXPLAIN Flamegraph Visualizer](https://global-utils.com/en/sql-explain-visualizer)** — Interactive timeline, buffer hit ratio, and index suggestions
- **[SQL DDL to Drizzle ORM Schema Converter](https://global-utils.com/en/sql-to-drizzle)** — Convert `CREATE TABLE` DDL straight into Drizzle TypeScript schemas
- **[In-Memory Apache Parquet & SQLite Viewer](https://global-utils.com/en/parquet-viewer)** — Tail-first Thrift footer inspection & Row Group preview
- **[LLM GPU VRAM & KV Cache Calculator](https://global-utils.com/en/gpu-vram-calculator)** ([`llm-vram-calc` CLI](https://github.com/JangYS0/llm-vram-calc))
- **[Client-Side HAR Waterfall & Credential Redactor](https://global-utils.com/en/har-analyzer)**

## License

MIT © [JangYS0](https://github.com/JangYS0)
