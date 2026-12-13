"""Comprehensive test suite for Order Support Dashboard."""

from __future__ import annotations

import csv
from datetime import datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.config import ORDERS_CSV_PATH, TICKETS_CSV_PATH
from backend.csv_loader import load_orders_csv, load_tickets_csv, normalize_phone
from backend.database import get_connection, sync_csv_to_db
from backend.main import create_app
from backend.services.alert_service import (
    get_delayed_shipments,
    get_multiple_open_ticket_customers,
    is_order_delayed,
)
from backend.services.dashboard_service import get_dashboard_summary
from backend.services.reply_service import generate_suggested_reply
from backend.services.search_service import smart_search


def _write_csv(path: Path, fieldnames: list[str], rows: list[dict[str, str]]) -> None:
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


ORDER_COLS = [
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
]

TICKET_COLS = [
    "ticket_id",
    "customer_phone",
    "created_at",
    "channel",
    "message",
    "status",
]


@pytest.fixture()
def sample_env(tmp_path: Path):
    now = datetime.now().replace(microsecond=0)
    orders_csv = tmp_path / "orders.csv"
    tickets_csv = tmp_path / "tickets.csv"
    db_path = tmp_path / "test.db"

    _write_csv(
        orders_csv,
        ORDER_COLS,
        [
            # Asha has 2 orders: DB10231 (newest, packed) and DB10230 (older, delivered)
            {
                "order_id": "DB10230",
                "customer_phone": "9876543210",
                "customer_name": "Asha Patel",
                "created_at": (now - timedelta(days=15)).strftime("%Y-%m-%d %H:%M:%S"),
                "status": "delivered",
                "courier": "BlueDart",
                "awb": "BD100001",
                "pincode": "380015",
                "items": "Mug",
                "total": "499",
            },
            {
                "order_id": "DB10231",
                "customer_phone": "9876543210",
                "customer_name": "Asha Patel",
                "created_at": (now - timedelta(days=1)).strftime("%Y-%m-%d %H:%M:%S"),
                "status": "packed",
                "courier": "Delhivery",
                "awb": "DL100002",
                "pincode": "380015",
                "items": "Kurta",
                "total": "1299",
            },
            # Rohit: shipped 3 days ago (NOT delayed)
            {
                "order_id": "DB10232",
                "customer_phone": "9820112233",
                "customer_name": "Rohit Sharma",
                "created_at": (now - timedelta(days=3)).strftime("%Y-%m-%d %H:%M:%S"),
                "status": "shipped",
                "courier": "Delhivery",
                "awb": "DL883201",
                "pincode": "400050",
                "items": "Earbuds",
                "total": "2499",
            },
            # Meera: delivered 12 days ago (NOT delayed because delivered)
            {
                "order_id": "DB10233",
                "customer_phone": "9900112233",
                "customer_name": "Meera Nair",
                "created_at": (now - timedelta(days=12)).strftime("%Y-%m-%d %H:%M:%S"),
                "status": "delivered",
                "courier": "BlueDart",
                "awb": "BD774109",
                "pincode": "560034",
                "items": "Shoes",
                "total": "2999",
            },
            # Vikram: shipped 10 days ago -> DELAYED
            {
                "order_id": "DB10234",
                "customer_phone": "9811223344",
                "customer_name": "Vikram Malhotra",
                "created_at": (now - timedelta(days=10)).strftime("%Y-%m-%d %H:%M:%S"),
                "status": "shipped",
                "courier": "DTDC",
                "awb": "DT551290",
                "pincode": "110016",
                "items": "Keyboard",
                "total": "3899",
            },
            # Ananya: returned
            {
                "order_id": "DB10235",
                "customer_phone": "9765432109",
                "customer_name": "Ananya Iyer",
                "created_at": (now - timedelta(days=9)).strftime("%Y-%m-%d %H:%M:%S"),
                "status": "returned",
                "courier": "Ekart",
                "awb": "EK992014",
                "pincode": "600042",
                "items": "Headphones",
                "total": "5499",
            },
        ],
    )

    _write_csv(
        tickets_csv,
        TICKET_COLS,
        [
            # Asha: 1 open + 1 closed -> NOT flagged for multiple open tickets
            {
                "ticket_id": "TKT1001",
                "customer_phone": "9876543210",
                "created_at": (now - timedelta(hours=2)).strftime("%Y-%m-%d %H:%M:%S"),
                "channel": "WhatsApp",
                "message": "Where is my order?",
                "status": "open",
            },
            {
                "ticket_id": "TKT1002",
                "customer_phone": "9876543210",
                "created_at": (now - timedelta(days=14)).strftime("%Y-%m-%d %H:%M:%S"),
                "channel": "Email",
                "message": "Thanks for earlier delivery",
                "status": "closed",
            },
            # Rohit: 1 open
            {
                "ticket_id": "TKT1003",
                "customer_phone": "9820112233",
                "created_at": (now - timedelta(hours=3)).strftime("%Y-%m-%d %H:%M:%S"),
                "channel": "WhatsApp",
                "message": "When will my order arrive?",
                "status": "open",
            },
            # Meera: 1 open
            {
                "ticket_id": "TKT1004",
                "customer_phone": "9900112233",
                "created_at": (now - timedelta(hours=5)).strftime("%Y-%m-%d %H:%M:%S"),
                "channel": "Email",
                "message": "I received my order.",
                "status": "open",
            },
            # Vikram: 2 open -> FLAGGED for multiple open tickets
            {
                "ticket_id": "TKT1005",
                "customer_phone": "9811223344",
                "created_at": (now - timedelta(hours=6)).strftime("%Y-%m-%d %H:%M:%S"),
                "channel": "Phone",
                "message": "My order has not arrived yet.",
                "status": "open",
            },
            {
                "ticket_id": "TKT1006",
                "customer_phone": "9811223344",
                "created_at": (now - timedelta(hours=1)).strftime("%Y-%m-%d %H:%M:%S"),
                "channel": "WhatsApp",
                "message": "Still waiting on DB10234!",
                "status": "open",
            },
            # Ananya: 1 open
            {
                "ticket_id": "TKT1007",
                "customer_phone": "9765432109",
                "created_at": (now - timedelta(hours=4)).strftime("%Y-%m-%d %H:%M:%S"),
                "channel": "Email",
                "message": "I want a refund.",
                "status": "open",
            },
        ],
    )

    conn = get_connection(db_path)
    sync_csv_to_db(conn, orders_csv=orders_csv, tickets_csv=tickets_csv)
    yield {"conn": conn, "db_path": db_path, "orders_csv": orders_csv, "tickets_csv": tickets_csv, "now": now}
    conn.close()


# 1. Search by phone number
def test_search_by_phone_number_variants(sample_env):
    conn = sample_env["conn"]
    for query in ["9876543210", "+91 98765 43210", "09876543210"]:
        res = smart_search(conn, query=query, search_type="phone")
        assert res["error"] is None
        assert res["total_customers"] == 1
        assert res["total_orders"] == 2
        assert res["results"][0]["customer"]["customer_name"] == "Asha Patel"


# 2. Search by order ID
def test_search_by_order_id(sample_env):
    conn = sample_env["conn"]
    res = smart_search(conn, query="db10232", search_type="order_id")
    assert res["total_customers"] == 1
    assert res["matched_order_id"] == "DB10232"
    assert res["results"][0]["orders"][0]["awb"] == "DL883201"


# 3. Search by AWB
def test_search_by_awb(sample_env):
    conn = sample_env["conn"]
    res = smart_search(conn, query="dl883201", search_type="awb")
    assert res["total_customers"] == 1
    assert res["matched_order_id"] == "DB10232"
    assert res["results"][0]["customer"]["customer_phone"] == "9820112233"


# 4 & 5. Multiple orders belonging to one customer & latest order identification
def test_multiple_orders_and_latest_order_first(sample_env):
    conn = sample_env["conn"]
    res = smart_search(conn, query="9876543210", search_type="phone")
    bundle = res["results"][0]
    order_ids = [o["order_id"] for o in bundle["orders"]]
    assert order_ids == ["DB10231", "DB10230"]
    assert bundle["latest_order"]["order_id"] == "DB10231"
    # Open ticket TKT1001 should attach suggested reply for DB10231 (packed), not DB10230 (delivered)
    open_tickets = [t for t in bundle["tickets"] if t["status"] == "open"]
    assert len(open_tickets) == 1
    assert open_tickets[0]["suggested_reply"]["order_id"] == "DB10231"
    assert open_tickets[0]["suggested_reply"]["order_status"] == "packed"


# 6 & 7. Suggested reply generation & regeneration without auto-sending
def test_suggested_reply_all_statuses_and_regeneration(sample_env):
    now = sample_env["now"]

    packed = generate_suggested_reply(
        {"order_id": "DB10231", "customer_name": "Asha Patel", "status": "packed", "courier": "Delhivery", "awb": "DL1"}
    )
    assert "Asha" in packed["reply_text"]
    assert "DB10231" in packed["reply_text"]
    assert "packed" in packed["reply_text"].lower()
    assert packed["auto_send"] is False
    assert packed["requires_agent_review"] is True

    shipped = generate_suggested_reply(
        {
            "order_id": "DB10232",
            "customer_name": "Rohit Sharma",
            "status": "shipped",
            "courier": "Delhivery",
            "awb": "DL883201",
            "created_at": (now - timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S"),
        },
        reference_now=now,
    )
    assert "Rohit" in shipped["reply_text"]
    assert "Delhivery" in shipped["reply_text"]
    assert "DL883201" in shipped["reply_text"]
    assert shipped["is_delayed"] is False

    shipped_v2 = generate_suggested_reply(
        {
            "order_id": "DB10232",
            "customer_name": "Rohit Sharma",
            "status": "shipped",
            "courier": "Delhivery",
            "awb": "DL883201",
            "created_at": (now - timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S"),
        },
        variant=1,
        reference_now=now,
    )
    assert shipped_v2["reply_text"] != shipped["reply_text"]
    assert shipped_v2["auto_send"] is False

    delivered = generate_suggested_reply(
        {"order_id": "DB10233", "customer_name": "Meera Nair", "status": "delivered"}
    )
    assert "Meera" in delivered["reply_text"]
    assert "delivered" in delivered["reply_text"].lower()

    returned = generate_suggested_reply(
        {"order_id": "DB10235", "customer_name": "Ananya Iyer", "status": "returned"}
    )
    assert "returned" in returned["reply_text"].lower()

    no_order = generate_suggested_reply(None)
    assert "Order ID" in no_order["reply_text"]
    assert no_order["auto_send"] is False


# 8. Delayed shipment detection
def test_delayed_shipment_detection(sample_env):
    conn = sample_env["conn"]
    now = sample_env["now"]

    delayed = get_delayed_shipments(conn, reference_now=now)
    delayed_ids = [d["order_id"] for d in delayed]
    # Only DB10234 (shipped 10 days ago) should be flagged; DB10232 (3d) and DB10233 (delivered 12d) must NOT
    assert delayed_ids == ["DB10234"]
    assert delayed[0]["priority"] == "HIGH"
    assert is_order_delayed(
        {"status": "shipped", "created_at": (now - timedelta(days=7)).strftime("%Y-%m-%d %H:%M:%S")},
        reference_now=now,
    ) is False


# 9. Multiple open ticket detection
def test_multiple_open_tickets_detection(sample_env):
    conn = sample_env["conn"]
    flagged = get_multiple_open_ticket_customers(conn)
    assert len(flagged) == 1
    assert flagged[0]["customer_phone"] == "9811223344"
    assert flagged[0]["open_ticket_count"] == 2


# 10. Invalid search handling
def test_invalid_and_missing_search_handling(sample_env):
    conn = sample_env["conn"]

    empty_res = smart_search(conn, query="   ")
    assert empty_res["error"] is not None
    assert empty_res["results"] == []

    short_phone = smart_search(conn, query="12", search_type="phone")
    assert short_phone["error"] is not None
    assert short_phone["results"] == []

    not_found = smart_search(conn, query="DB999999", search_type="order_id")
    assert not_found["error"] is None
    assert not_found["total_customers"] == 0
    assert not_found["results"] == []


# 11. CSV parsing (valid + malformed + duplicate rows + missing columns)
def test_csv_parsing_handles_malformed_and_missing_columns(tmp_path: Path):
    bad_orders = tmp_path / "bad_orders.csv"
    bad_orders.write_text(
        "order_id,customer_phone,customer_name,created_at,status,courier,awb,pincode,items,total\n"
        "DB1,9876543210,Asha,2026-12-10 10:00:00,packed,Delhivery,DL1,380015,Item,500\n"
        "DB1,9876543210,Duplicate,2026-12-10 10:00:00,packed,Delhivery,DL1,380015,Item,500\n"
        "DB2,,MissingPhone,2026-12-10 10:00:00,packed,Delhivery,DL2,380015,Item,500\n"
        "DB3,9876543211,BadStatus,2026-12-10 10:00:00,cancelled,Delhivery,DL3,380015,Item,500\n",
        encoding="utf-8",
    )
    res = load_orders_csv(bad_orders)
    assert len(res.rows) == 1
    assert res.skipped_count == 3

    missing_cols = tmp_path / "missing_cols.csv"
    missing_cols.write_text("order_id,customer_phone\nDB1,9876543210\n", encoding="utf-8")
    res_missing = load_orders_csv(missing_cols)
    assert res_missing.rows == []
    assert len(res_missing.errors) == 1

    assert normalize_phone("+91 98765-43210") == "9876543210"
    assert normalize_phone("09876543210") == "9876543210"


# 12. Empty dataset handling
def test_empty_dataset_handling(tmp_path: Path):
    empty_orders = tmp_path / "orders.csv"
    empty_tickets = tmp_path / "tickets.csv"
    _write_csv(empty_orders, ORDER_COLS, [])
    _write_csv(empty_tickets, TICKET_COLS, [])

    conn = get_connection(tmp_path / "empty.db")
    sync_info = sync_csv_to_db(conn, orders_csv=empty_orders, tickets_csv=empty_tickets)
    assert sync_info["orders_loaded"] == 0
    assert sync_info["tickets_loaded"] == 0

    summary = get_dashboard_summary(conn)
    assert summary["stats"]["total_orders"] == 0
    assert summary["stats"]["total_tickets"] == 0
    assert summary["stats"]["delayed_shipments"] == 0
    assert summary["recent_orders"] == []
    assert summary["recent_tickets"] == []

    search_res = smart_search(conn, query="9876543210")
    assert search_res["total_customers"] == 0
    assert search_res["results"] == []
    conn.close()


# 13. FastAPI end-to-end API + SQLite index verification + editable/regenerable reply endpoint
def test_api_endpoints_and_indexes(sample_env):
    app = create_app(
        db_path=sample_env["db_path"],
        orders_csv=sample_env["orders_csv"],
        tickets_csv=sample_env["tickets_csv"],
    )
    with TestClient(app) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["orders_count"] == 6
        assert health.json()["tickets_count"] == 7

        dash = client.get("/api/dashboard")
        assert dash.status_code == 200
        stats = dash.json()["stats"]
        assert stats["total_orders"] == 6
        assert stats["open_tickets"] == 6
        assert stats["delayed_shipments"] == 1
        assert stats["multiple_open_customers"] == 1

        order_detail = client.get("/api/orders/DB10234")
        assert order_detail.status_code == 200
        assert order_detail.json()["order"]["is_delayed"] is True
        assert order_detail.json()["customer"]["has_multiple_open_tickets"] is True

        missing_order = client.get("/api/orders/DB00000")
        assert missing_order.status_code == 404

        regen = client.post("/api/tickets/TKT1003/suggest-reply", json={"variant": 1})
        assert regen.status_code == 200
        assert regen.json()["auto_send"] is False
        assert "DL883201" in regen.json()["reply_text"]

        idx = client.get("/api/db/indexes")
        assert idx.status_code == 200
        phone_plan = idx.json()["query_plans"]["phone_lookup"][0]["detail"]
        assert "INDEX" in phone_plan.upper()


# 14. Generated 1,000-order production CSV verification (including sample seed rows)
def test_generated_production_datasets():
    orders_res = load_orders_csv(ORDERS_CSV_PATH)
    tickets_res = load_tickets_csv(TICKETS_CSV_PATH)
    assert len(orders_res.rows) == 1000
    assert orders_res.skipped_count == 0
    assert len(tickets_res.rows) >= 350
    assert tickets_res.skipped_count == 0

    first_four = {r["order_id"]: r for r in orders_res.rows[:4]}
    assert first_four["DB10231"]["customer_phone"] == "9876500011"
    assert first_four["DB10231"]["awb"] == "DL883201"
    assert first_four["DB10233"]["status"] == "packed"
    assert first_four["DB10233"]["awb"] == ""
    assert first_four["DB10234"]["status"] == "returned"

    first_two_tickets = {r["ticket_id"]: r for r in tickets_res.rows[:2]}
    assert first_two_tickets["T501"]["customer_phone"] == "9876500011"
    assert first_two_tickets["T501"]["channel"] == "WhatsApp"
    assert first_two_tickets["T502"]["customer_phone"] == "9876500033"


# 15. Ticket creation, draft saving, resolve/reopen, CSV export, and 1-lakh benchmark
def test_new_workflow_export_and_benchmark_endpoints(sample_env):
    app = create_app(
        db_path=sample_env["db_path"],
        orders_csv=sample_env["orders_csv"],
        tickets_csv=sample_env["tickets_csv"],
    )
    with TestClient(app) as client:
        # Create a new ticket
        created = client.post(
            "/api/tickets",
            json={
                "customer_phone": "9876543210",
                "channel": "Phone",
                "message": "Calling to check dispatch ETA for DB10231",
            },
        )
        assert created.status_code == 200
        created_data = created.json()
        new_tid = created_data["ticket_id"]
        assert created_data["status"] == "open"
        assert created_data["suggested_reply"]["order_id"] == "DB10231"

        # Save draft & resolve ticket
        patched = client.patch(
            f"/api/tickets/{new_tid}",
            json={
                "status": "closed",
                "saved_reply": "Custom edited reply for Asha",
                "agent_note": "Verified dispatch ETA with warehouse",
            },
        )
        assert patched.status_code == 200
        assert patched.json()["status"] == "closed"
        assert patched.json()["saved_reply"] == "Custom edited reply for Asha"
        assert patched.json()["agent_note"] == "Verified dispatch ETA with warehouse"

        # Reopen ticket & confirm saved draft persists in suggested_reply
        reopened = client.patch(f"/api/tickets/{new_tid}", json={"status": "open"})
        assert reopened.status_code == 200
        assert reopened.json()["status"] == "open"
        assert reopened.json()["suggested_reply"]["reply_text"] == "Custom edited reply for Asha"
        assert reopened.json()["suggested_reply"]["is_saved_draft"] is True

        # CSV export endpoints
        exp_delayed = client.get("/api/export/delayed")
        assert exp_delayed.status_code == 200
        assert "text/csv" in exp_delayed.headers["content-type"]
        assert "DB10234" in exp_delayed.text

        exp_tickets = client.get("/api/export/tickets?status=open")
        assert exp_tickets.status_code == 200
        assert new_tid in exp_tickets.text

        # 1 Lakh (100,000) scale benchmark endpoint
        bench = client.post("/api/benchmark/100k")
        assert bench.status_code == 200
        bench_data = bench.json()
        assert bench_data["row_count"] == 100000
        assert bench_data["matches_found"] >= 1
        assert "INDEX" in bench_data["query_plans"]["indexed"][0].upper()

