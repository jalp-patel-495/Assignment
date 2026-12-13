"""Ticket lifecycle operations: create ticket, resolve/reopen, save draft/notes."""

from __future__ import annotations

import csv
import io
import sqlite3
from datetime import datetime
from typing import Any

from backend.config import VALID_TICKET_STATUSES
from backend.csv_loader import _normalize_channel, normalize_phone
from backend.services.alert_service import enrich_order_flags, get_open_ticket_counts
from backend.services.reply_service import generate_suggested_reply


def get_ticket_notes_map(
    conn: sqlite3.Connection, ticket_ids: list[str]
) -> dict[str, dict[str, str]]:
    """Return ticket_id -> {saved_reply, agent_note, updated_at}."""
    if not ticket_ids:
        return {}
    placeholders = ",".join("?" for _ in ticket_ids)
    rows = conn.execute(
        f"SELECT ticket_id, saved_reply, agent_note, updated_at FROM ticket_notes WHERE ticket_id IN ({placeholders});",
        ticket_ids,
    ).fetchall()
    return {row["ticket_id"]: dict(row) for row in rows}


def update_ticket(
    conn: sqlite3.Connection,
    ticket_id: str,
    status: str | None = None,
    saved_reply: str | None = None,
    agent_note: str | None = None,
) -> dict[str, Any] | None:
    """Update ticket status and/or persist agent's edited reply draft and internal note."""
    tid = ticket_id.strip().upper()
    row = conn.execute("SELECT * FROM tickets WHERE ticket_id = ?;", (tid,)).fetchone()
    if not row:
        return None

    now_str = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    with conn:
        if status is not None:
            new_status = status.strip().lower()
            if new_status not in VALID_TICKET_STATUSES:
                raise ValueError(f"Invalid ticket status: {status}")
            conn.execute(
                "UPDATE tickets SET status = ? WHERE ticket_id = ?;",
                (new_status, tid),
            )

        if saved_reply is not None or agent_note is not None:
            existing_note = conn.execute(
                "SELECT saved_reply, agent_note FROM ticket_notes WHERE ticket_id = ?;",
                (tid,),
            ).fetchone()
            final_reply = (
                saved_reply
                if saved_reply is not None
                else (existing_note["saved_reply"] if existing_note else "")
            )
            final_note = (
                agent_note
                if agent_note is not None
                else (existing_note["agent_note"] if existing_note else "")
            )
            conn.execute(
                """
                INSERT INTO ticket_notes (ticket_id, saved_reply, agent_note, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(ticket_id) DO UPDATE SET
                    saved_reply = excluded.saved_reply,
                    agent_note = excluded.agent_note,
                    updated_at = excluded.updated_at;
                """,
                (tid, final_reply, final_note, now_str),
            )

    updated = dict(conn.execute("SELECT * FROM tickets WHERE ticket_id = ?;", (tid,)).fetchone())
    notes_map = get_ticket_notes_map(conn, [tid])
    note_info = notes_map.get(tid, {})
    updated["saved_reply"] = note_info.get("saved_reply", "")
    updated["agent_note"] = note_info.get("agent_note", "")

    order_row = conn.execute(
        "SELECT * FROM orders WHERE customer_phone = ? ORDER BY created_at DESC LIMIT 1;",
        (updated["customer_phone"],),
    ).fetchone()
    latest_order = enrich_order_flags(dict(order_row)) if order_row else None
    open_counts = get_open_ticket_counts(conn)
    open_count = open_counts.get(updated["customer_phone"], 0)
    updated["latest_order"] = latest_order
    updated["open_ticket_count"] = open_count
    updated["multiple_open_tickets"] = open_count > 1
    if updated["status"] == "open":
        suggestion = generate_suggested_reply(latest_order, ticket=updated)
        if updated["saved_reply"]:
            suggestion["reply_text"] = updated["saved_reply"]
            suggestion["is_saved_draft"] = True
        updated["suggested_reply"] = suggestion
    else:
        updated["suggested_reply"] = None
    return updated


def create_ticket(
    conn: sqlite3.Connection,
    customer_phone: str,
    channel: str,
    message: str,
) -> dict[str, Any]:
    """Create a new open support ticket and return it enriched with suggested reply."""
    norm_phone = normalize_phone(customer_phone)
    if len(norm_phone) < 10:
        raise ValueError("Please provide a valid 10-digit customer phone number.")
    cleaned_msg = (message or "").strip()
    if not cleaned_msg:
        raise ValueError("Ticket message cannot be empty.")

    # Generate next unique T-prefixed numeric ID
    existing_ids = conn.execute("SELECT ticket_id FROM tickets;").fetchall()
    max_num = 500
    for r in existing_ids:
        tid = r["ticket_id"]
        digits = "".join(ch for ch in tid if ch.isdigit())
        if digits:
            max_num = max(max_num, int(digits))
    new_tid = f"T{max_num + 1}"
    now_str = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    norm_channel = _normalize_channel(channel)

    with conn:
        conn.execute(
            """
            INSERT INTO tickets (ticket_id, customer_phone, created_at, channel, message, status)
            VALUES (?, ?, ?, ?, ?, 'open');
            """,
            (new_tid, norm_phone, now_str, norm_channel, cleaned_msg),
        )

    order_row = conn.execute(
        "SELECT * FROM orders WHERE customer_phone = ? ORDER BY created_at DESC LIMIT 1;",
        (norm_phone,),
    ).fetchone()
    latest_order = enrich_order_flags(dict(order_row)) if order_row else None
    open_counts = get_open_ticket_counts(conn)
    open_count = open_counts.get(norm_phone, 1)

    ticket = {
        "ticket_id": new_tid,
        "customer_phone": norm_phone,
        "created_at": now_str,
        "channel": norm_channel,
        "message": cleaned_msg,
        "status": "open",
        "saved_reply": "",
        "agent_note": "",
        "customer_name": latest_order["customer_name"] if latest_order else "Customer",
        "latest_order": latest_order,
        "open_ticket_count": open_count,
        "multiple_open_tickets": open_count > 1,
        "has_delayed_shipment": bool(latest_order and latest_order.get("is_delayed")),
    }
    ticket["suggested_reply"] = generate_suggested_reply(latest_order, ticket=ticket)
    return ticket


def export_rows_to_csv(fieldnames: list[str], rows: list[dict[str, Any]]) -> str:
    """Serialize dictionaries to an RFC-4180 CSV string."""
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=fieldnames, extrasaction="ignore")
    writer.writeheader()
    writer.writerows(rows)
    return buf.getvalue()
