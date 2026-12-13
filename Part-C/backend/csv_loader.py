"""CSV parsing, normalization, and validation utilities."""

from __future__ import annotations

import csv
import logging
import re
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any

from backend.config import VALID_ORDER_STATUSES, VALID_TICKET_STATUSES

logger = logging.getLogger(__name__)

ORDER_REQUIRED_COLUMNS = {
    "order_id",
    "customer_phone",
    "customer_name",
    "created_at",
    "status",
    "courier",
    "awb",
    "pincode",
    "items",
    "total",
}

TICKET_REQUIRED_COLUMNS = {
    "ticket_id",
    "customer_phone",
    "created_at",
    "channel",
    "message",
    "status",
}


def normalize_phone(raw_phone: str | None) -> str:
    """Normalize an Indian phone number to its trailing 10 digits when possible."""
    if not raw_phone:
        return ""
    digits = re.sub(r"\D", "", str(raw_phone).strip())
    if len(digits) == 12 and digits.startswith("91"):
        return digits[2:]
    if len(digits) == 11 and digits.startswith("0"):
        return digits[1:]
    return digits


def parse_timestamp(raw_dt: str | None) -> datetime | None:
    """Parse common ISO / CSV timestamp formats into a naive datetime."""
    if not raw_dt:
        return None
    text = str(raw_dt).strip()
    if not text:
        return None
    formats = (
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%dT%H:%M:%S",
        "%Y-%m-%d %H:%M",
        "%Y-%m-%d",
        "%d-%m-%Y %H:%M:%S",
        "%d-%m-%Y",
    )
    for fmt in formats:
        try:
            return datetime.strptime(text, fmt)
        except ValueError:
            continue
    try:
        return datetime.fromisoformat(text.replace("Z", "+00:00")).replace(tzinfo=None)
    except ValueError:
        return None


def _normalize_channel(raw_channel: str | None) -> str:
    cleaned = (raw_channel or "").strip().lower()
    mapping = {
        "whatsapp": "WhatsApp",
        "email": "Email",
        "phone": "Phone",
    }
    return mapping.get(cleaned, (raw_channel or "").strip() or "Email")


def _parse_float(raw_value: Any, default: float = 0.0) -> float:
    if raw_value is None:
        return default
    cleaned = re.sub(r"[^\d.\-]", "", str(raw_value).strip())
    if not cleaned:
        return default
    try:
        value = float(cleaned)
        return value if value >= 0 else default
    except ValueError:
        return default


@dataclass
class ParseResult:
    rows: list[dict[str, Any]]
    skipped_count: int
    errors: list[str]


def load_orders_csv(path: Path) -> ParseResult:
    """Parse and validate orders.csv, skipping malformed rows gracefully."""
    if not path.exists():
        return ParseResult(rows=[], skipped_count=0, errors=[f"Orders CSV not found: {path}"])

    rows: list[dict[str, Any]] = []
    skipped = 0
    errors: list[str] = []
    seen_order_ids: set[str] = set()

    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames:
            return ParseResult(rows=[], skipped_count=0, errors=[])

        missing_cols = ORDER_REQUIRED_COLUMNS - {c.strip() for c in reader.fieldnames if c}
        if missing_cols:
            msg = f"Missing required order columns: {', '.join(sorted(missing_cols))}"
            logger.warning(msg)
            return ParseResult(rows=[], skipped_count=0, errors=[msg])

        for idx, raw in enumerate(reader, start=2):
            order_id = (raw.get("order_id") or "").strip().upper()
            phone = normalize_phone(raw.get("customer_phone"))
            created_dt = parse_timestamp(raw.get("created_at"))
            status = (raw.get("status") or "").strip().lower()

            if not order_id or not phone or created_dt is None:
                skipped += 1
                errors.append(f"Row {idx}: missing order_id, valid phone, or valid created_at")
                continue

            if order_id in seen_order_ids:
                skipped += 1
                errors.append(f"Row {idx}: duplicate order_id {order_id}")
                continue

            if status not in VALID_ORDER_STATUSES:
                skipped += 1
                errors.append(f"Row {idx}: invalid order status '{status}'")
                continue

            seen_order_ids.add(order_id)
            rows.append(
                {
                    "order_id": order_id,
                    "customer_phone": phone,
                    "customer_name": (raw.get("customer_name") or "").strip() or "Customer",
                    "created_at": created_dt.strftime("%Y-%m-%d %H:%M:%S"),
                    "status": status,
                    "courier": (raw.get("courier") or "").strip() or "Unassigned",
                    "awb": (raw.get("awb") or "").strip().upper(),
                    "pincode": (raw.get("pincode") or "").strip(),
                    "items": (raw.get("items") or "").strip() or "Order items unavailable",
                    "total": _parse_float(raw.get("total"), default=0.0),
                }
            )

    return ParseResult(rows=rows, skipped_count=skipped, errors=errors)


def load_tickets_csv(path: Path) -> ParseResult:
    """Parse and validate tickets.csv, skipping malformed rows gracefully."""
    if not path.exists():
        return ParseResult(rows=[], skipped_count=0, errors=[f"Tickets CSV not found: {path}"])

    rows: list[dict[str, Any]] = []
    skipped = 0
    errors: list[str] = []
    seen_ticket_ids: set[str] = set()

    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames:
            return ParseResult(rows=[], skipped_count=0, errors=[])

        missing_cols = TICKET_REQUIRED_COLUMNS - {c.strip() for c in reader.fieldnames if c}
        if missing_cols:
            msg = f"Missing required ticket columns: {', '.join(sorted(missing_cols))}"
            logger.warning(msg)
            return ParseResult(rows=[], skipped_count=0, errors=[msg])

        for idx, raw in enumerate(reader, start=2):
            ticket_id = (raw.get("ticket_id") or "").strip().upper()
            phone = normalize_phone(raw.get("customer_phone"))
            created_dt = parse_timestamp(raw.get("created_at"))
            status = (raw.get("status") or "").strip().lower()
            channel = _normalize_channel(raw.get("channel"))
            message = (raw.get("message") or "").strip()

            if not ticket_id or not phone or created_dt is None:
                skipped += 1
                errors.append(f"Row {idx}: missing ticket_id, valid phone, or valid created_at")
                continue

            if ticket_id in seen_ticket_ids:
                skipped += 1
                errors.append(f"Row {idx}: duplicate ticket_id {ticket_id}")
                continue

            if status not in VALID_TICKET_STATUSES:
                skipped += 1
                errors.append(f"Row {idx}: invalid ticket status '{status}'")
                continue

            seen_ticket_ids.add(ticket_id)
            rows.append(
                {
                    "ticket_id": ticket_id,
                    "customer_phone": phone,
                    "created_at": created_dt.strftime("%Y-%m-%d %H:%M:%S"),
                    "channel": channel,
                    "message": message or "(No message provided)",
                    "status": status,
                }
            )

    return ParseResult(rows=rows, skipped_count=skipped, errors=errors)
