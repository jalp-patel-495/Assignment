"""SQLite database management, schema, indexes, and CSV ingestion."""

from __future__ import annotations

import sqlite3
from pathlib import Path
from typing import Any

from backend.config import DB_PATH, ORDERS_CSV_PATH, TICKETS_CSV_PATH
from backend.csv_loader import load_orders_csv, load_tickets_csv


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS orders (
    order_id TEXT PRIMARY KEY,
    customer_phone TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    status TEXT NOT NULL,
    courier TEXT NOT NULL,
    awb TEXT NOT NULL,
    pincode TEXT NOT NULL,
    items TEXT NOT NULL,
    total REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS tickets (
    ticket_id TEXT PRIMARY KEY,
    customer_phone TEXT NOT NULL,
    created_at TEXT NOT NULL,
    channel TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ticket_notes (
    ticket_id TEXT PRIMARY KEY,
    saved_reply TEXT NOT NULL DEFAULT '',
    agent_note TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
);

-- Core search indexes requested for high-scale lookup performance (1 lakh+ orders)
CREATE INDEX IF NOT EXISTS idx_orders_customer_phone ON orders (customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_order_id ON orders (order_id);
CREATE INDEX IF NOT EXISTS idx_orders_awb ON orders (awb);
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tickets_customer_phone ON tickets (customer_phone);
CREATE INDEX IF NOT EXISTS idx_tickets_status_created ON tickets (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets (created_at DESC);
"""


def get_connection(db_path: Path = DB_PATH) -> sqlite3.Connection:
    """Open a SQLite connection with row dictionary access."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    return conn


def init_schema(conn: sqlite3.Connection) -> None:
    """Initialize tables and performance indexes."""
    conn.executescript(SCHEMA_SQL)
    conn.commit()


def sync_csv_to_db(
    conn: sqlite3.Connection,
    orders_csv: Path = ORDERS_CSV_PATH,
    tickets_csv: Path = TICKETS_CSV_PATH,
) -> dict[str, Any]:
    """Load orders.csv and tickets.csv into SQLite inside a transaction."""
    init_schema(conn)
    orders_res = load_orders_csv(orders_csv)
    tickets_res = load_tickets_csv(tickets_csv)

    with conn:
        conn.execute("DELETE FROM orders;")
        conn.execute("DELETE FROM tickets;")

        if orders_res.rows:
            conn.executemany(
                """
                INSERT INTO orders (
                    order_id, customer_phone, customer_name, created_at,
                    status, courier, awb, pincode, items, total
                ) VALUES (
                    :order_id, :customer_phone, :customer_name, :created_at,
                    :status, :courier, :awb, :pincode, :items, :total
                );
                """,
                orders_res.rows,
            )

        if tickets_res.rows:
            conn.executemany(
                """
                INSERT INTO tickets (
                    ticket_id, customer_phone, created_at, channel, message, status
                ) VALUES (
                    :ticket_id, :customer_phone, :created_at, :channel, :message, :status
                );
                """,
                tickets_res.rows,
            )

    return {
        "orders_loaded": len(orders_res.rows),
        "orders_skipped": orders_res.skipped_count,
        "order_errors": orders_res.errors[:10],
        "tickets_loaded": len(tickets_res.rows),
        "tickets_skipped": tickets_res.skipped_count,
        "ticket_errors": tickets_res.errors[:10],
    }
