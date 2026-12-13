"""Smart Search service across customer phone, order ID, and AWB number."""

from __future__ import annotations

import sqlite3
import time
from datetime import datetime
from typing import Any

from backend.csv_loader import normalize_phone
from backend.services.alert_service import enrich_order_flags, get_open_ticket_counts
from backend.services.reply_service import generate_suggested_reply
from backend.services.ticket_service import get_ticket_notes_map


def detect_search_type(query: str) -> str:
    """Infer whether a query looks like an order_id, awb, or phone number."""
    cleaned = query.strip().upper()
    if cleaned.startswith("DB") and any(ch.isdigit() for ch in cleaned):
        return "order_id"
    if cleaned[:2] in {"DL", "BD", "DT", "EK"} and len(cleaned) >= 4:
        return "awb"
    digits = normalize_phone(query)
    if len(digits) >= 7 and digits.isdigit():
        return "phone"
    return "auto"


def _build_customer_bundle(
    conn: sqlite3.Connection,
    phone: str,
    open_ticket_counts: dict[str, int],
    reference_now: datetime | None = None,
) -> dict[str, Any]:
    """Assemble full customer profile, newest-first orders, tickets, alerts, and suggested replies."""
    order_rows = conn.execute(
        """
        SELECT *
        FROM orders
        WHERE customer_phone = ?
        ORDER BY created_at DESC;
        """,
        (phone,),
    ).fetchall()

    ticket_rows = conn.execute(
        """
        SELECT *
        FROM tickets
        WHERE customer_phone = ?
        ORDER BY created_at DESC;
        """,
        (phone,),
    ).fetchall()

    orders = [
        enrich_order_flags(dict(row), reference_now=reference_now)
        for row in order_rows
    ]
    latest_order = orders[0] if orders else None

    open_count = open_ticket_counts.get(phone, sum(1 for t in ticket_rows if t["status"] == "open"))
    has_multiple_open = open_count > 1
    delayed_orders = [o for o in orders if o["is_delayed"]]

    notes_map = get_ticket_notes_map(conn, [r["ticket_id"] for r in ticket_rows])
    tickets: list[dict[str, Any]] = []
    for row in ticket_rows:
        t = dict(row)
        note_info = notes_map.get(t["ticket_id"], {})
        t["saved_reply"] = note_info.get("saved_reply", "")
        t["agent_note"] = note_info.get("agent_note", "")
        t["multiple_open_tickets"] = has_multiple_open
        t["open_ticket_count"] = open_count
        if t["status"] == "open":
            suggestion = generate_suggested_reply(
                latest_order, ticket=t, reference_now=reference_now
            )
            if t["saved_reply"]:
                suggestion["reply_text"] = t["saved_reply"]
                suggestion["is_saved_draft"] = True
            t["suggested_reply"] = suggestion
        else:
            t["suggested_reply"] = None
        tickets.append(t)

    customer_name = latest_order["customer_name"] if latest_order else "Unknown Customer"
    pincode = latest_order["pincode"] if latest_order else ""
    total_spent = round(sum(float(o.get("total", 0)) for o in orders), 2)

    return {
        "customer": {
            "customer_phone": phone,
            "customer_name": customer_name,
            "pincode": pincode,
            "total_orders": len(orders),
            "total_spent": total_spent,
            "total_tickets": len(tickets),
            "open_ticket_count": open_count,
            "has_multiple_open_tickets": has_multiple_open,
            "has_delayed_shipment": len(delayed_orders) > 0,
            "delayed_order_ids": [o["order_id"] for o in delayed_orders],
        },
        "latest_order": latest_order,
        "orders": orders,
        "tickets": tickets,
    }


def smart_search(
    conn: sqlite3.Connection,
    query: str,
    search_type: str = "auto",
    reference_now: datetime | None = None,
) -> dict[str, Any]:
    """Search orders/customers by phone, order ID, or AWB using indexed SQLite lookups."""
    started = time.perf_counter()
    raw_query = (query or "").strip()

    if not raw_query:
        return {
            "query": "",
            "search_type": search_type,
            "detected_type": "none",
            "query_time_ms": 0.0,
            "total_customers": 0,
            "total_orders": 0,
            "results": [],
            "error": "Please enter a phone number, Order ID, or AWB number to search.",
        }

    effective_type = search_type if search_type in {"phone", "order_id", "awb"} else detect_search_type(raw_query)
    matched_phones: list[str] = []
    matched_order_id: str | None = None

    if effective_type == "phone":
        norm_phone = normalize_phone(raw_query)
        if not norm_phone or len(norm_phone) < 4:
            elapsed_ms = round((time.perf_counter() - started) * 1000, 3)
            return {
                "query": raw_query,
                "search_type": search_type,
                "detected_type": "phone",
                "query_time_ms": elapsed_ms,
                "total_customers": 0,
                "total_orders": 0,
                "results": [],
                "error": "Please enter at least 4 digits of a valid phone number.",
            }
        rows = conn.execute(
            "SELECT DISTINCT customer_phone FROM orders WHERE customer_phone = ?;",
            (norm_phone,),
        ).fetchall()
        if not rows:
            # Also check tickets in case a customer has tickets without orders
            rows = conn.execute(
                "SELECT DISTINCT customer_phone FROM tickets WHERE customer_phone = ?;",
                (norm_phone,),
            ).fetchall()
        if not rows and len(norm_phone) >= 6:
            rows = conn.execute(
                "SELECT DISTINCT customer_phone FROM orders WHERE customer_phone LIKE ? LIMIT 10;",
                (f"%{norm_phone}%",),
            ).fetchall()
        matched_phones = [r["customer_phone"] for r in rows]

    elif effective_type == "order_id":
        upper_id = raw_query.upper()
        row = conn.execute(
            "SELECT order_id, customer_phone FROM orders WHERE order_id = ?;",
            (upper_id,),
        ).fetchone()
        if row:
            matched_phones = [row["customer_phone"]]
            matched_order_id = row["order_id"]
        else:
            rows = conn.execute(
                "SELECT order_id, customer_phone FROM orders WHERE order_id LIKE ? ORDER BY created_at DESC LIMIT 10;",
                (f"{upper_id}%",),
            ).fetchall()
            seen: set[str] = set()
            for r in rows:
                if r["customer_phone"] not in seen:
                    seen.add(r["customer_phone"])
                    matched_phones.append(r["customer_phone"])
            if len(rows) == 1:
                matched_order_id = rows[0]["order_id"]

    elif effective_type == "awb":
        upper_awb = raw_query.upper()
        row = conn.execute(
            "SELECT order_id, customer_phone FROM orders WHERE awb = ?;",
            (upper_awb,),
        ).fetchone()
        if row:
            matched_phones = [row["customer_phone"]]
            matched_order_id = row["order_id"]
        else:
            rows = conn.execute(
                "SELECT order_id, customer_phone FROM orders WHERE awb LIKE ? ORDER BY created_at DESC LIMIT 10;",
                (f"{upper_awb}%",),
            ).fetchall()
            seen = set()
            for r in rows:
                if r["customer_phone"] not in seen:
                    seen.add(r["customer_phone"])
                    matched_phones.append(r["customer_phone"])
            if len(rows) == 1:
                matched_order_id = rows[0]["order_id"]

    else:
        # Fallback auto search across order_id, awb, phone, or customer_name
        upper_q = raw_query.upper()
        norm_phone = normalize_phone(raw_query)
        rows = conn.execute(
            """
            SELECT DISTINCT customer_phone
            FROM orders
            WHERE order_id = ? OR awb = ? OR customer_phone = ? OR UPPER(customer_name) LIKE ?
            LIMIT 10;
            """,
            (upper_q, upper_q, norm_phone, f"%{upper_q}%"),
        ).fetchall()
        matched_phones = [r["customer_phone"] for r in rows]

    open_counts = get_open_ticket_counts(conn)
    results = [
        _build_customer_bundle(conn, phone, open_counts, reference_now=reference_now)
        for phone in matched_phones
    ]
    total_orders = sum(len(item["orders"]) for item in results)
    elapsed_ms = round((time.perf_counter() - started) * 1000, 3)

    return {
        "query": raw_query,
        "search_type": search_type,
        "detected_type": effective_type,
        "matched_order_id": matched_order_id,
        "query_time_ms": elapsed_ms,
        "total_customers": len(results),
        "total_orders": total_orders,
        "results": results,
        "error": None,
    }
