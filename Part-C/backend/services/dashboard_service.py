"""Dashboard, orders, tickets, customers, and analytics aggregation service."""

from __future__ import annotations

import sqlite3
from datetime import datetime
from typing import Any

from backend.config import DELAYED_SHIPMENT_DAYS
from backend.services.alert_service import (
    enrich_order_flags,
    get_delayed_shipments,
    get_multiple_open_ticket_customers,
    get_open_ticket_counts,
)
from backend.services.reply_service import generate_suggested_reply
from backend.services.ticket_service import get_ticket_notes_map


def get_dashboard_summary(
    conn: sqlite3.Connection,
    reference_now: datetime | None = None,
) -> dict[str, Any]:
    """Compute all dashboard KPIs, distributions, recent lists, and high-priority alerts from DB."""
    order_counts_rows = conn.execute(
        "SELECT status, COUNT(*) AS cnt FROM orders GROUP BY status;"
    ).fetchall()
    order_status_counts = {r["status"]: int(r["cnt"]) for r in order_counts_rows}
    for st in ("packed", "shipped", "delivered", "returned"):
        order_status_counts.setdefault(st, 0)

    total_orders = sum(order_status_counts.values())

    ticket_counts_rows = conn.execute(
        "SELECT status, COUNT(*) AS cnt FROM tickets GROUP BY status;"
    ).fetchall()
    ticket_status_counts = {r["status"]: int(r["cnt"]) for r in ticket_counts_rows}
    ticket_status_counts.setdefault("open", 0)
    ticket_status_counts.setdefault("closed", 0)
    total_tickets = sum(ticket_status_counts.values())

    delayed_shipments = get_delayed_shipments(
        conn, threshold_days=DELAYED_SHIPMENT_DAYS, reference_now=reference_now
    )
    multi_open_customers = get_multiple_open_ticket_customers(conn)
    open_ticket_counts = get_open_ticket_counts(conn)

    # Recent orders (newest 8)
    recent_orders_rows = conn.execute(
        "SELECT * FROM orders ORDER BY created_at DESC LIMIT 8;"
    ).fetchall()
    recent_orders = [
        enrich_order_flags(dict(r), reference_now=reference_now)
        for r in recent_orders_rows
    ]

    # Recent tickets (newest 8, prioritized or chronological with latest order + flags)
    recent_tickets_rows = conn.execute(
        "SELECT * FROM tickets ORDER BY created_at DESC LIMIT 8;"
    ).fetchall()
    recent_tickets = _enrich_tickets(
        conn,
        [dict(r) for r in recent_tickets_rows],
        open_ticket_counts,
        reference_now=reference_now,
    )

    return {
        "stats": {
            "total_orders": total_orders,
            "total_tickets": total_tickets,
            "open_tickets": ticket_status_counts["open"],
            "closed_tickets": ticket_status_counts["closed"],
            "packed_orders": order_status_counts["packed"],
            "shipped_orders": order_status_counts["shipped"],
            "delivered_orders": order_status_counts["delivered"],
            "returned_orders": order_status_counts["returned"],
            "delayed_shipments": len(delayed_shipments),
            "multiple_open_customers": len(multi_open_customers),
        },
        "order_status_distribution": [
            {"status": st, "count": order_status_counts[st]}
            for st in ("packed", "shipped", "delivered", "returned")
        ],
        "ticket_status_distribution": [
            {"status": st, "count": ticket_status_counts[st]}
            for st in ("open", "closed")
        ],
        "recent_orders": recent_orders,
        "recent_tickets": recent_tickets,
        "alerts": {
            "delayed_shipments": delayed_shipments[:10],
            "multiple_open_customers": multi_open_customers[:10],
        },
    }


def _latest_orders_by_phone(
    conn: sqlite3.Connection,
    phones: list[str],
    reference_now: datetime | None = None,
) -> dict[str, dict[str, Any]]:
    if not phones:
        return {}
    placeholders = ",".join("?" for _ in phones)
    rows = conn.execute(
        f"""
        SELECT * FROM orders
        WHERE customer_phone IN ({placeholders})
        ORDER BY created_at DESC;
        """,
        phones,
    ).fetchall()
    mapping: dict[str, dict[str, Any]] = {}
    for row in rows:
        phone = row["customer_phone"]
        if phone not in mapping:
            mapping[phone] = enrich_order_flags(dict(row), reference_now=reference_now)
    return mapping


def _enrich_tickets(
    conn: sqlite3.Connection,
    tickets: list[dict[str, Any]],
    open_ticket_counts: dict[str, int],
    reference_now: datetime | None = None,
) -> list[dict[str, Any]]:
    phones = list({t["customer_phone"] for t in tickets})
    latest_map = _latest_orders_by_phone(conn, phones, reference_now=reference_now)
    notes_map = get_ticket_notes_map(conn, [t["ticket_id"] for t in tickets])

    enriched: list[dict[str, Any]] = []
    for t in tickets:
        item = dict(t)
        phone = item["customer_phone"]
        latest_order = latest_map.get(phone)
        open_count = open_ticket_counts.get(phone, 0)
        note_info = notes_map.get(item["ticket_id"], {})

        item["saved_reply"] = note_info.get("saved_reply", "")
        item["agent_note"] = note_info.get("agent_note", "")
        item["customer_name"] = latest_order["customer_name"] if latest_order else "Customer"
        item["latest_order"] = latest_order
        item["open_ticket_count"] = open_count
        item["multiple_open_tickets"] = open_count > 1
        item["has_delayed_shipment"] = bool(latest_order and latest_order.get("is_delayed"))
        if item["status"] == "open":
            suggestion = generate_suggested_reply(
                latest_order, ticket=item, reference_now=reference_now
            )
            if item["saved_reply"]:
                suggestion["reply_text"] = item["saved_reply"]
                suggestion["is_saved_draft"] = True
            item["suggested_reply"] = suggestion
        else:
            item["suggested_reply"] = None
        enriched.append(item)
    return enriched


def list_orders(
    conn: sqlite3.Connection,
    status: str | None = None,
    courier: str | None = None,
    delayed_only: bool = False,
    q: str | None = None,
    page: int = 1,
    page_size: int = 25,
    reference_now: datetime | None = None,
) -> dict[str, Any]:
    """List orders with filtering and pagination."""
    where_clauses: list[str] = []
    params: list[Any] = []

    if status and status != "all":
        where_clauses.append("status = ?")
        params.append(status.lower())
    if courier and courier != "all":
        where_clauses.append("courier = ?")
        params.append(courier)
    if q and q.strip():
        like_q = f"%{q.strip()}%"
        where_clauses.append(
            "(UPPER(order_id) LIKE UPPER(?) OR customer_phone LIKE ? OR UPPER(awb) LIKE UPPER(?) OR UPPER(customer_name) LIKE UPPER(?))"
        )
        params.extend([like_q, like_q, like_q, like_q])

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""
    rows = conn.execute(
        f"SELECT * FROM orders {where_sql} ORDER BY created_at DESC;",
        params,
    ).fetchall()

    enriched = [
        enrich_order_flags(dict(r), reference_now=reference_now)
        for r in rows
    ]
    if delayed_only:
        enriched = [o for o in enriched if o["is_delayed"]]

    total = len(enriched)
    start = max(0, (page - 1) * page_size)
    end = start + page_size
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": enriched[start:end],
    }


def get_order_details(
    conn: sqlite3.Connection,
    order_id: str,
    reference_now: datetime | None = None,
) -> dict[str, Any] | None:
    """Retrieve complete Order Details page payload for a given order_id."""
    row = conn.execute(
        "SELECT * FROM orders WHERE order_id = ?;",
        (order_id.strip().upper(),),
    ).fetchone()
    if not row:
        return None

    order = enrich_order_flags(dict(row), reference_now=reference_now)
    phone = order["customer_phone"]

    sibling_orders_rows = conn.execute(
        "SELECT * FROM orders WHERE customer_phone = ? ORDER BY created_at DESC;",
        (phone,),
    ).fetchall()
    customer_orders = [
        enrich_order_flags(dict(r), reference_now=reference_now)
        for r in sibling_orders_rows
    ]
    latest_order = customer_orders[0] if customer_orders else order

    ticket_rows = conn.execute(
        "SELECT * FROM tickets WHERE customer_phone = ? ORDER BY created_at DESC;",
        (phone,),
    ).fetchall()
    open_counts = get_open_ticket_counts(conn)
    open_count = open_counts.get(phone, 0)
    notes_map = get_ticket_notes_map(conn, [r["ticket_id"] for r in ticket_rows])
    enriched_tickets = []
    for t_row in ticket_rows:
        t = dict(t_row)
        note_info = notes_map.get(t["ticket_id"], {})
        t["saved_reply"] = note_info.get("saved_reply", "")
        t["agent_note"] = note_info.get("agent_note", "")
        t["multiple_open_tickets"] = open_count > 1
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
        enriched_tickets.append(t)

    # Also provide a direct suggested reply preview contextualized to this specific order
    order_reply = generate_suggested_reply(order, reference_now=reference_now)

    return {
        "order": order,
        "customer": {
            "customer_phone": phone,
            "customer_name": order["customer_name"],
            "pincode": order["pincode"],
            "total_orders": len(customer_orders),
            "open_ticket_count": open_count,
            "has_multiple_open_tickets": open_count > 1,
            "latest_order_id": latest_order["order_id"],
        },
        "customer_orders": customer_orders,
        "related_tickets": enriched_tickets,
        "suggested_reply": order_reply,
    }


def list_tickets(
    conn: sqlite3.Connection,
    status: str | None = None,
    channel: str | None = None,
    multiple_open_only: bool = False,
    q: str | None = None,
    page: int = 1,
    page_size: int = 25,
    reference_now: datetime | None = None,
) -> dict[str, Any]:
    """List support tickets with filtering, alert flags, and suggested replies for open tickets."""
    where_clauses: list[str] = []
    params: list[Any] = []

    if status and status != "all":
        where_clauses.append("status = ?")
        params.append(status.lower())
    if channel and channel != "all":
        where_clauses.append("LOWER(channel) = LOWER(?)")
        params.append(channel)
    if q and q.strip():
        like_q = f"%{q.strip()}%"
        where_clauses.append(
            "(UPPER(ticket_id) LIKE UPPER(?) OR customer_phone LIKE ? OR UPPER(message) LIKE UPPER(?))"
        )
        params.extend([like_q, like_q, like_q])

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""
    rows = conn.execute(
        f"SELECT * FROM tickets {where_sql} ORDER BY created_at DESC;",
        params,
    ).fetchall()

    open_counts = get_open_ticket_counts(conn)
    raw_tickets = [dict(r) for r in rows]
    if multiple_open_only:
        raw_tickets = [t for t in raw_tickets if open_counts.get(t["customer_phone"], 0) > 1]

    total = len(raw_tickets)
    start = max(0, (page - 1) * page_size)
    end = start + page_size
    page_items = _enrich_tickets(
        conn, raw_tickets[start:end], open_counts, reference_now=reference_now
    )

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": page_items,
    }


def list_customers(
    conn: sqlite3.Connection,
    multiple_open_only: bool = False,
    q: str | None = None,
    page: int = 1,
    page_size: int = 25,
    reference_now: datetime | None = None,
) -> dict[str, Any]:
    """List aggregated customers with order count, open tickets, and alert flags."""
    rows = conn.execute(
        """
        SELECT
            o.customer_phone,
            MAX(o.created_at) AS latest_order_at,
            COUNT(*) AS total_orders,
            ROUND(SUM(o.total), 2) AS total_spent,
            (SELECT o2.customer_name FROM orders o2 WHERE o2.customer_phone = o.customer_phone ORDER BY o2.created_at DESC LIMIT 1) AS customer_name,
            (SELECT o2.pincode FROM orders o2 WHERE o2.customer_phone = o.customer_phone ORDER BY o2.created_at DESC LIMIT 1) AS pincode,
            (SELECT o2.order_id FROM orders o2 WHERE o2.customer_phone = o.customer_phone ORDER BY o2.created_at DESC LIMIT 1) AS latest_order_id,
            (SELECT o2.status FROM orders o2 WHERE o2.customer_phone = o.customer_phone ORDER BY o2.created_at DESC LIMIT 1) AS latest_order_status
        FROM orders o
        GROUP BY o.customer_phone
        ORDER BY latest_order_at DESC;
        """
    ).fetchall()

    open_counts = get_open_ticket_counts(conn)
    ticket_totals_rows = conn.execute(
        "SELECT customer_phone, COUNT(*) AS total_tickets FROM tickets GROUP BY customer_phone;"
    ).fetchall()
    ticket_totals = {r["customer_phone"]: int(r["total_tickets"]) for r in ticket_totals_rows}

    delayed_phones = {
        d["customer_phone"]
        for d in get_delayed_shipments(conn, reference_now=reference_now)
    }

    customers: list[dict[str, Any]] = []
    search_q = (q or "").strip().lower()
    for row in rows:
        item = dict(row)
        phone = item["customer_phone"]
        open_cnt = open_counts.get(phone, 0)
        item["open_ticket_count"] = open_cnt
        item["total_tickets"] = ticket_totals.get(phone, 0)
        item["has_multiple_open_tickets"] = open_cnt > 1
        item["has_delayed_shipment"] = phone in delayed_phones

        if multiple_open_only and not item["has_multiple_open_tickets"]:
            continue
        if search_q:
            haystack = f"{phone} {item['customer_name']} {item['latest_order_id']} {item['pincode']}".lower()
            if search_q not in haystack:
                continue
        customers.append(item)

    # Sort multiple-open-ticket customers first when not searching
    customers.sort(
        key=lambda c: (c["has_multiple_open_tickets"], c["open_ticket_count"], c["latest_order_at"]),
        reverse=True,
    )

    total = len(customers)
    start = max(0, (page - 1) * page_size)
    end = start + page_size
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": customers[start:end],
    }


def get_analytics(
    conn: sqlite3.Connection,
    reference_now: datetime | None = None,
) -> dict[str, Any]:
    """Compute courier performance, channel breakdown, and order/ticket analytics."""
    courier_rows = conn.execute(
        """
        SELECT
            courier,
            COUNT(*) AS total_orders,
            SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered,
            SUM(CASE WHEN status = 'shipped' THEN 1 ELSE 0 END) AS shipped,
            SUM(CASE WHEN status = 'packed' THEN 1 ELSE 0 END) AS packed,
            SUM(CASE WHEN status = 'returned' THEN 1 ELSE 0 END) AS returned,
            ROUND(AVG(total), 2) AS avg_order_value
        FROM orders
        GROUP BY courier
        ORDER BY total_orders DESC;
        """
    ).fetchall()

    delayed_list = get_delayed_shipments(conn, reference_now=reference_now)
    delayed_by_courier: dict[str, int] = {}
    for d in delayed_list:
        c = d["courier"]
        delayed_by_courier[c] = delayed_by_courier.get(c, 0) + 1

    courier_breakdown = []
    for row in courier_rows:
        item = dict(row)
        item["delayed"] = delayed_by_courier.get(item["courier"], 0)
        courier_breakdown.append(item)

    channel_rows = conn.execute(
        """
        SELECT
            channel,
            COUNT(*) AS total,
            SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_count,
            SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) AS closed_count
        FROM tickets
        GROUP BY channel
        ORDER BY total DESC;
        """
    ).fetchall()

    daily_orders_rows = conn.execute(
        """
        SELECT SUBSTR(created_at, 1, 10) AS date, COUNT(*) AS count
        FROM orders
        GROUP BY SUBSTR(created_at, 1, 10)
        ORDER BY date DESC
        LIMIT 14;
        """
    ).fetchall()

    daily_tickets_rows = conn.execute(
        """
        SELECT SUBSTR(created_at, 1, 10) AS date, COUNT(*) AS count
        FROM tickets
        GROUP BY SUBSTR(created_at, 1, 10)
        ORDER BY date DESC
        LIMIT 14;
        """
    ).fetchall()

    summary = get_dashboard_summary(conn, reference_now=reference_now)
    return {
        "stats": summary["stats"],
        "order_status_distribution": summary["order_status_distribution"],
        "ticket_status_distribution": summary["ticket_status_distribution"],
        "courier_breakdown": courier_breakdown,
        "channel_breakdown": [dict(r) for r in channel_rows],
        "daily_orders": list(reversed([dict(r) for r in daily_orders_rows])),
        "daily_tickets": list(reversed([dict(r) for r in daily_tickets_rows])),
    }
