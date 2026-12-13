"""Live 1-Lakh (100,000) order search benchmark comparing CSV/full-scan vs indexed SQLite."""

from __future__ import annotations

import sqlite3
import time
from typing import Any


def run_100k_benchmark(row_count: int = 100_000) -> dict[str, Any]:
    """Build an in-memory 100,000-row dataset and benchmark unindexed scan vs B-tree index lookup."""
    t_setup_start = time.perf_counter()
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row

    conn.execute(
        """
        CREATE TABLE orders_unindexed (
            order_id TEXT,
            customer_phone TEXT,
            customer_name TEXT,
            status TEXT,
            courier TEXT,
            awb TEXT
        );
        """
    )
    conn.execute(
        """
        CREATE TABLE orders_indexed (
            order_id TEXT PRIMARY KEY,
            customer_phone TEXT NOT NULL,
            customer_name TEXT NOT NULL,
            status TEXT NOT NULL,
            courier TEXT NOT NULL,
            awb TEXT NOT NULL
        );
        """
    )

    couriers = ("Delhivery", "BlueDart", "DTDC", "Ekart")
    prefixes = ("DL", "BD", "DT", "EK")
    statuses = ("packed", "shipped", "delivered", "returned")

    # Generate 100,000 rows in memory
    rows = [
        (
            f"DB{100000 + i}",
            f"98{(10000000 + (i % 65000)):08d}",
            f"Customer {i}",
            statuses[i % 4],
            couriers[i % 4],
            f"{prefixes[i % 4]}{100000 + i}",
        )
        for i in range(row_count)
    ]

    conn.executemany("INSERT INTO orders_unindexed VALUES (?, ?, ?, ?, ?, ?);", rows)
    conn.executemany("INSERT INTO orders_indexed VALUES (?, ?, ?, ?, ?, ?);", rows)
    conn.execute("CREATE INDEX idx_bench_phone ON orders_indexed (customer_phone);")
    conn.execute("CREATE INDEX idx_bench_awb ON orders_indexed (awb);")
    conn.commit()
    setup_ms = round((time.perf_counter() - t_setup_start) * 1000, 2)

    target_idx = int(row_count * 0.85)
    target_phone = rows[target_idx][1]
    target_order_id = rows[target_idx][0]
    target_awb = rows[target_idx][5]

    # 1. Python linear scan (simulating repeated CSV scanning)
    t_csv_start = time.perf_counter()
    csv_hits = [r for r in rows if r[1] == target_phone]
    csv_scan_ms = round((time.perf_counter() - t_csv_start) * 1000, 3)

    # 2. Unindexed SQLite full-table scan
    t_unindexed_start = time.perf_counter()
    unindexed_hits = conn.execute(
        "SELECT * FROM orders_unindexed WHERE customer_phone = ?;",
        (target_phone,),
    ).fetchall()
    unindexed_ms = round((time.perf_counter() - t_unindexed_start) * 1000, 3)

    unindexed_plan = [
        dict(r)["detail"]
        for r in conn.execute(
            "EXPLAIN QUERY PLAN SELECT * FROM orders_unindexed WHERE customer_phone = ?;",
            (target_phone,),
        ).fetchall()
    ]

    # 3. Indexed SQLite B-tree lookups
    t_phone_start = time.perf_counter()
    indexed_phone_hits = conn.execute(
        "SELECT * FROM orders_indexed WHERE customer_phone = ?;",
        (target_phone,),
    ).fetchall()
    indexed_phone_ms = round((time.perf_counter() - t_phone_start) * 1000, 3)

    t_oid_start = time.perf_counter()
    conn.execute(
        "SELECT * FROM orders_indexed WHERE order_id = ?;",
        (target_order_id,),
    ).fetchall()
    indexed_order_id_ms = round((time.perf_counter() - t_oid_start) * 1000, 3)

    t_awb_start = time.perf_counter()
    conn.execute(
        "SELECT * FROM orders_indexed WHERE awb = ?;",
        (target_awb,),
    ).fetchall()
    indexed_awb_ms = round((time.perf_counter() - t_awb_start) * 1000, 3)

    indexed_plan = [
        dict(r)["detail"]
        for r in conn.execute(
            "EXPLAIN QUERY PLAN SELECT * FROM orders_indexed WHERE customer_phone = ?;",
            (target_phone,),
        ).fetchall()
    ]

    conn.close()

    speedup = round(unindexed_ms / max(indexed_phone_ms, 0.001), 1)
    return {
        "row_count": row_count,
        "setup_ms": setup_ms,
        "sample_targets": {
            "customer_phone": target_phone,
            "order_id": target_order_id,
            "awb": target_awb,
        },
        "timings_ms": {
            "python_csv_linear_scan": csv_scan_ms,
            "sqlite_unindexed_scan": unindexed_ms,
            "sqlite_indexed_phone": indexed_phone_ms,
            "sqlite_indexed_order_id": indexed_order_id_ms,
            "sqlite_indexed_awb": indexed_awb_ms,
        },
        "matches_found": len(indexed_phone_hits),
        "unindexed_matches": len(unindexed_hits),
        "csv_matches": len(csv_hits),
        "speedup_vs_unindexed": f"{speedup}x faster",
        "query_plans": {
            "unindexed": unindexed_plan,
            "indexed": indexed_plan,
        },
    }
