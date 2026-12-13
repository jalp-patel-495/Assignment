"""Suggested reply generator for open support tickets.

IMPORTANT: Never auto-send replies. Support agents always review, edit, and copy manually.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

from backend.services.alert_service import is_order_delayed


def _first_name(full_name: str | None) -> str:
    if not full_name:
        return ""
    cleaned = full_name.strip()
    if not cleaned or cleaned.lower() == "customer":
        return ""
    return cleaned.split()[0]


def generate_suggested_reply(
    order: dict[str, Any] | None,
    ticket: dict[str, Any] | None = None,
    variant: int = 0,
    reference_now: datetime | None = None,
) -> dict[str, Any]:
    """Generate a deterministic, review-ready suggested reply for an open ticket.

    Args:
        order: Latest order dictionary for the customer (or None if no orders exist).
        ticket: Ticket dictionary (optional context such as channel/message).
        variant: Index selecting alternate phrasing when the agent clicks "Regenerate Reply".
        reference_now: Optional timestamp for delayed-shipment evaluation.
    """
    if order is None:
        templates = [
            "Hello! Thank you for reaching out to Order Support. Could you please share your Order ID so we can check the latest status for you?",
            "Hi there! We could not locate a recent order linked to this phone number. Please reply with your Order ID and we will assist you right away.",
        ]
        idx = variant % len(templates)
        return {
            "reply_text": templates[idx],
            "order_id": None,
            "order_status": None,
            "variant": idx,
            "is_delayed": False,
            "auto_send": False,
            "requires_agent_review": True,
        }

    first = _first_name(order.get("customer_name"))
    greeting = f"Hello {first}!" if first else "Hello!"
    order_id = order.get("order_id", "")
    courier = order.get("courier") or "our courier partner"
    awb = order.get("awb") or "pending"
    status = str(order.get("status", "")).strip().lower()
    delayed = is_order_delayed(order, reference_now=reference_now)

    if status == "packed":
        templates = [
            f"{greeting} Your order {order_id} has been packed and is getting ready for shipment. We will update you once it is dispatched.",
            f"{greeting} Good news — your order {order_id} is packed at our warehouse and scheduled for courier pickup shortly. You will receive tracking details as soon as it ships.",
            f"{greeting} Thank you for checking in. Order {order_id} is currently packed and awaiting dispatch. We appreciate your patience and will notify you once it leaves our facility.",
        ]
    elif status == "shipped":
        if delayed:
            templates = [
                f"{greeting} Your order {order_id} was shipped through {courier} (AWB: {awb}), and we notice it is taking longer than expected. We are escalating this with {courier} on priority and will share a delivery update shortly.",
                f"{greeting} We apologize for the delay on order {order_id}. It is currently in transit via {courier} with AWB {awb}. Our team has raised a priority follow-up with the courier partner to expedite delivery.",
                f"{greeting} Thank you for your patience regarding order {order_id}. Your shipment via {courier} (AWB: {awb}) is delayed in transit; we are actively tracking it with the carrier and will update you soon.",
            ]
        else:
            templates = [
                f"{greeting} Your order {order_id} has been shipped through {courier}. Your AWB number is {awb}. You can use this number to track your shipment.",
                f"{greeting} Great news! Order {order_id} is on the way via {courier}. You can track your parcel anytime using AWB {awb}.",
                f"{greeting} Your order {order_id} has been dispatched with {courier} (Tracking / AWB: {awb}). Please reach out if you need any further tracking help.",
            ]
    elif status == "delivered":
        templates = [
            f"{greeting} Your order {order_id} has been successfully delivered. Please let us know if you need any further assistance.",
            f"{greeting} According to our courier records, your order {order_id} has been delivered. If you did not receive it or need help with a return/invoice, please reply here.",
            f"{greeting} Your order {order_id} shows as delivered! Let us know if everything arrived in good condition or if there is anything else we can assist you with.",
        ]
    elif status == "returned":
        templates = [
            "Hello! We noticed that your order has been returned. Our support team can help you with the next steps.",
            f"{greeting} We noticed that your order {order_id} ({courier}, AWB: {awb}) has been marked as returned. Would you prefer a full refund or a fresh reshipment?",
            f"{greeting} Your order {order_id} was returned to our warehouse. Please confirm if you would like us to process your refund or arrange a re-delivery.",
        ]
    else:
        templates = [
            f"{greeting} Thank you for contacting support regarding order {order_id}. Our team is reviewing your order details and will get back to you shortly.",
        ]

    idx = variant % len(templates)
    return {
        "reply_text": templates[idx],
        "order_id": order_id,
        "order_status": status,
        "variant": idx,
        "is_delayed": delayed,
        "auto_send": False,
        "requires_agent_review": True,
    }
