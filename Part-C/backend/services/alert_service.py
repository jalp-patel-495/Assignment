"""Alert detection business logic (Delayed Shipments & Multiple Open Tickets)."""

from __future__ import annotations

import sqlite3
from datetime import datetime
from typing import Any

from backend.config import DELAYED_SHIPMENT_DAYS
from backend.csv_loader import parse_timestamp


def compute_order_age_days(created_at: str, reference_now: datetime | None = None) -> float:
    """Return age of an order in days (fractional)."""
    now = reference_now or datetime.now()
    dt = parse_timestamp(created_at)
    if dt is None:
        return 0.0
    delta = now - dt
    return max(0.0, delta.total_seconds() / 86400.0)


def is_order_delayed(
    order: dict[str, Any],
    threshold_days: int = DELAYED_SHIPMENT_DAYS,
    reference_now: datetime | None = None,
) -> bool:
    """Return True when order status is 'shipped' and shipped more than threshold_days ago."""
    status = str(order.get("status", "")).strip().lower()
    if status != "shipped":
        return False
    age_days = compute_order_age_days(str(order.get("created_at", "")), reference_now=reference_now)
    return age_days > threshold_days


def enrich_order_flags(
    order: dict[str, Any],
    threshold_days: int = DELAYED_SHIPMENT_DAYS,
    reference_now: datetime | None = None,
) -> dict[str, Any]:
    """Attach computed age_days and delayed alert metadata to an order dictionary."""
    age_days = compute_order_age_days(str(order.get("created_at", "")), reference_now=reference_now)
    delayed = is_order_delayed(order, threshold_days=threshold_days, reference_now=reference_now)
    enriched = dict(order)
    enriched["age_days"] = round(age_days, 1)
    enriched["days_since_order"] = int(age_days)
    enriched["is_delayed"] = delayed
    enriched["priority"] = "HIGH" if delayed else "NORMAL"
    return enriched


def get_open_ticket_counts(conn: sqlite3.Connection) -> dict[str, int]:
    """Map customer_phone -> total open ticket count."""
    rows = conn.execute(
        """
        SELECT customer_phone, COUNT(*) AS open_count
        FROM tickets
        WHERE status = 'open'
        GROUP BY customer_phone;
        """
    ).fetchall()
    return {row["customer_phone"]: int(row["open_count"]) for row in rows}


def get_delayed_shipments(
    conn: sqlite3.Connection,
    threshold_days: int = DELAYED_SHIPMENT_DAYS,
    reference_now: datetime | None = None,
    limit: int | None = None,
) -> list[dict[str, Any]]:
    """Return all shipped orders older than threshold_days, oldest/most delayed first."""
    rows = conn.execute(
        """
        SELECT *
        FROM orders
        WHERE status = 'shipped'
        ORDER BY created_at ASC;
        """
    ).fetchall()

    delayed: list[dict[str, Any]] = []
    for row in rows:
        item = enrich_order_flags(dict(row), threshold_days=threshold_days, reference_now=reference_now)
        if item["is_delayed"]:
            delayed.append(item)

    if limit is not None:
        return delayed[:limit]
    return delayed


def get_multiple_open_ticket_customers(
    conn: sqlite3.Connection,
    limit: int | None = None,
) -> list[dict[str, Any]]:
    """Return customers who have more than 1 open support ticket."""
    rows = conn.execute(
        """
        SELECT
            t.customer_phone,
            COUNT(*) AS open_ticket_count,
            MAX(t.created_at) AS latest_ticket_at,
            COALESCE(
                (SELECT o.customer_name FROM orders o WHERE o.customer_phone = t.customer_phone ORDER BY o.created_at DESC LIMIT 1),
                'Customer'
            ) AS customer_name,
            (SELECT o.order_id FROM orders o WHERE o.customer_phone = t.customer_phone ORDER BY o.created_at DESC LIMIT 1) AS latest_order_id,
            (SELECT o.status FROM orders o WHERE o.customer_phone = t.customer_phone ORDER BY o.created_at DESC LIMIT 1) AS latest_order_status
        FROM tickets t
        WHERE t.status = 'open'
        GROUP BY t.customer_phone
        HAVING COUNT(*) > 1
        ORDER BY open_ticket_count DESC, latest_ticket_at DESC;
        """
    ).fetchall()

    results = [dict(row) for row in rows]
    if limit is not None:
        return results[:limit]
    return results
