"""FastAPI entry point for the Order Support Dashboard API."""

from __future__ import annotations

import sqlite3
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from backend.config import DB_PATH, FRONTEND_DIST_DIR, ORDERS_CSV_PATH, TICKETS_CSV_PATH
from backend.database import get_connection, sync_csv_to_db
from backend.services.alert_service import (
    enrich_order_flags,
    get_delayed_shipments,
    get_multiple_open_ticket_customers,
)
from backend.services.benchmark_service import run_100k_benchmark
from backend.services.dashboard_service import (
    get_analytics,
    get_dashboard_summary,
    get_order_details,
    list_customers,
    list_orders,
    list_tickets,
)
from backend.services.reply_service import generate_suggested_reply
from backend.services.search_service import smart_search
from backend.services.ticket_service import create_ticket, export_rows_to_csv, update_ticket


class SuggestReplyRequest(BaseModel):
    variant: int = 0
    order_id: str | None = None


class CreateTicketRequest(BaseModel):
    customer_phone: str
    channel: str = "WhatsApp"
    message: str


class UpdateTicketRequest(BaseModel):
    status: str | None = None
    saved_reply: str | None = None
    agent_note: str | None = None


def create_app(
    db_path: Path = DB_PATH,
    orders_csv: Path = ORDERS_CSV_PATH,
    tickets_csv: Path = TICKETS_CSV_PATH,
) -> FastAPI:
    """Application factory enabling isolated test databases and CSV fixtures."""
    state: dict[str, Any] = {
        "db_path": db_path,
        "orders_csv": orders_csv,
        "tickets_csv": tickets_csv,
        "sync_info": None,
    }

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        conn = get_connection(state["db_path"])
        try:
            state["sync_info"] = sync_csv_to_db(
                conn,
                orders_csv=state["orders_csv"],
                tickets_csv=state["tickets_csv"],
            )
        finally:
            conn.close()
        yield

    app = FastAPI(
        title="Order Support Dashboard API",
        description="Internal customer-support operations API backed by CSV + indexed SQLite.",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    def get_db():
        conn = get_connection(state["db_path"])
        try:
            yield conn
        finally:
            conn.close()

    @app.get("/api/health")
    def health_check(conn: sqlite3.Connection = Depends(get_db)) -> dict[str, Any]:
        orders_cnt = conn.execute("SELECT COUNT(*) FROM orders;").fetchone()[0]
        tickets_cnt = conn.execute("SELECT COUNT(*) FROM tickets;").fetchone()[0]
        return {
            "status": "ok",
            "orders_count": orders_cnt,
            "tickets_count": tickets_cnt,
            "sync_info": state["sync_info"],
        }

    @app.get("/api/dashboard")
    def dashboard_summary(conn: sqlite3.Connection = Depends(get_db)) -> dict[str, Any]:
        return get_dashboard_summary(conn)

    @app.get("/api/search")
    def search_orders(
        q: str = Query("", description="Customer phone number, Order ID, or AWB number"),
        type: str = Query("auto", pattern="^(auto|phone|order_id|awb)$"),
        conn: sqlite3.Connection = Depends(get_db),
    ) -> dict[str, Any]:
        return smart_search(conn, query=q, search_type=type)

    @app.get("/api/orders")
    def get_orders(
        status: str | None = Query(None),
        courier: str | None = Query(None),
        delayed_only: bool = Query(False),
        q: str | None = Query(None),
        page: int = Query(1, ge=1),
        page_size: int = Query(25, ge=1, le=200),
        conn: sqlite3.Connection = Depends(get_db),
    ) -> dict[str, Any]:
        return list_orders(
            conn,
            status=status,
            courier=courier,
            delayed_only=delayed_only,
            q=q,
            page=page,
            page_size=page_size,
        )

    @app.get("/api/orders/{order_id}")
    def order_detail(order_id: str, conn: sqlite3.Connection = Depends(get_db)) -> dict[str, Any]:
        details = get_order_details(conn, order_id)
        if details is None:
            raise HTTPException(status_code=404, detail=f"Order '{order_id}' not found")
        return details

    @app.post("/api/orders/{order_id}/suggest-reply")
    def suggest_reply_for_order(
        order_id: str,
        payload: SuggestReplyRequest,
        conn: sqlite3.Connection = Depends(get_db),
    ) -> dict[str, Any]:
        row = conn.execute(
            "SELECT * FROM orders WHERE order_id = ?;",
            (order_id.strip().upper(),),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Order '{order_id}' not found")
        order = enrich_order_flags(dict(row))
        return generate_suggested_reply(order, variant=payload.variant)

    @app.get("/api/tickets")
    def get_tickets(
        status: str | None = Query(None),
        channel: str | None = Query(None),
        multiple_open_only: bool = Query(False),
        q: str | None = Query(None),
        page: int = Query(1, ge=1),
        page_size: int = Query(25, ge=1, le=200),
        conn: sqlite3.Connection = Depends(get_db),
    ) -> dict[str, Any]:
        return list_tickets(
            conn,
            status=status,
            channel=channel,
            multiple_open_only=multiple_open_only,
            q=q,
            page=page,
            page_size=page_size,
        )

    @app.post("/api/tickets/{ticket_id}/suggest-reply")
    def suggest_reply_for_ticket(
        ticket_id: str,
        payload: SuggestReplyRequest,
        conn: sqlite3.Connection = Depends(get_db),
    ) -> dict[str, Any]:
        ticket_row = conn.execute(
            "SELECT * FROM tickets WHERE ticket_id = ?;",
            (ticket_id.strip().upper(),),
        ).fetchone()
        if not ticket_row:
            raise HTTPException(status_code=404, detail=f"Ticket '{ticket_id}' not found")

        ticket = dict(ticket_row)
        order_row = None
        if payload.order_id:
            order_row = conn.execute(
                "SELECT * FROM orders WHERE order_id = ?;",
                (payload.order_id.strip().upper(),),
            ).fetchone()
        if order_row is None:
            order_row = conn.execute(
                "SELECT * FROM orders WHERE customer_phone = ? ORDER BY created_at DESC LIMIT 1;",
                (ticket["customer_phone"],),
            ).fetchone()

        order = enrich_order_flags(dict(order_row)) if order_row else None
        return generate_suggested_reply(order, ticket=ticket, variant=payload.variant)

    @app.post("/api/tickets")
    def create_support_ticket(
        payload: CreateTicketRequest,
        conn: sqlite3.Connection = Depends(get_db),
    ) -> dict[str, Any]:
        try:
            return create_ticket(
                conn,
                customer_phone=payload.customer_phone,
                channel=payload.channel,
                message=payload.message,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.patch("/api/tickets/{ticket_id}")
    def patch_support_ticket(
        ticket_id: str,
        payload: UpdateTicketRequest,
        conn: sqlite3.Connection = Depends(get_db),
    ) -> dict[str, Any]:
        try:
            updated = update_ticket(
                conn,
                ticket_id=ticket_id,
                status=payload.status,
                saved_reply=payload.saved_reply,
                agent_note=payload.agent_note,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        if updated is None:
            raise HTTPException(status_code=404, detail=f"Ticket '{ticket_id}' not found")
        return updated

    @app.get("/api/export/delayed")
    def export_delayed_csv(conn: sqlite3.Connection = Depends(get_db)) -> Response:
        items = get_delayed_shipments(conn)
        csv_text = export_rows_to_csv(
            [
                "order_id",
                "customer_name",
                "customer_phone",
                "courier",
                "awb",
                "created_at",
                "days_since_order",
                "pincode",
                "items",
                "total",
                "priority",
            ],
            items,
        )
        return Response(
            content=csv_text,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="delayed_shipments.csv"'},
        )

    @app.get("/api/export/tickets")
    def export_tickets_csv(
        status: str | None = Query(None),
        channel: str | None = Query(None),
        conn: sqlite3.Connection = Depends(get_db),
    ) -> Response:
        result = list_tickets(conn, status=status, channel=channel, page=1, page_size=5000)
        flat_rows = []
        for item in result["items"]:
            latest = item.get("latest_order") or {}
            flat_rows.append(
                {
                    "ticket_id": item["ticket_id"],
                    "customer_name": item.get("customer_name", ""),
                    "customer_phone": item["customer_phone"],
                    "channel": item["channel"],
                    "status": item["status"],
                    "created_at": item["created_at"],
                    "message": item["message"],
                    "latest_order_id": latest.get("order_id", ""),
                    "latest_order_status": latest.get("status", ""),
                    "open_ticket_count": item.get("open_ticket_count", 0),
                    "agent_note": item.get("agent_note", ""),
                }
            )
        csv_text = export_rows_to_csv(
            [
                "ticket_id",
                "customer_name",
                "customer_phone",
                "channel",
                "status",
                "created_at",
                "message",
                "latest_order_id",
                "latest_order_status",
                "open_ticket_count",
                "agent_note",
            ],
            flat_rows,
        )
        return Response(
            content=csv_text,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="support_tickets.csv"'},
        )

    @app.post("/api/benchmark/100k")
    def benchmark_100k() -> dict[str, Any]:
        return run_100k_benchmark(row_count=100_000)

    @app.get("/api/alerts/delayed")
    def delayed_alerts(conn: sqlite3.Connection = Depends(get_db)) -> dict[str, Any]:
        items = get_delayed_shipments(conn)
        return {"total": len(items), "items": items}

    @app.get("/api/alerts/multiple-open")
    def multiple_open_alerts(conn: sqlite3.Connection = Depends(get_db)) -> dict[str, Any]:
        items = get_multiple_open_ticket_customers(conn)
        return {"total": len(items), "items": items}

    @app.get("/api/customers")
    def get_customers(
        multiple_open_only: bool = Query(False),
        q: str | None = Query(None),
        page: int = Query(1, ge=1),
        page_size: int = Query(25, ge=1, le=200),
        conn: sqlite3.Connection = Depends(get_db),
    ) -> dict[str, Any]:
        return list_customers(
            conn,
            multiple_open_only=multiple_open_only,
            q=q,
            page=page,
            page_size=page_size,
        )

    @app.get("/api/analytics")
    def analytics(conn: sqlite3.Connection = Depends(get_db)) -> dict[str, Any]:
        return get_analytics(conn)

    @app.get("/api/db/indexes")
    def inspect_indexes(conn: sqlite3.Connection = Depends(get_db)) -> dict[str, Any]:
        indexes = conn.execute(
            "SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL;"
        ).fetchall()
        plans = {
            "phone_lookup": [
                dict(r)
                for r in conn.execute(
                    "EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_phone = '9876500011';"
                ).fetchall()
            ],
            "order_id_lookup": [
                dict(r)
                for r in conn.execute(
                    "EXPLAIN QUERY PLAN SELECT * FROM orders WHERE order_id = 'DB10231';"
                ).fetchall()
            ],
            "awb_lookup": [
                dict(r)
                for r in conn.execute(
                    "EXPLAIN QUERY PLAN SELECT * FROM orders WHERE awb = 'DL883201';"
                ).fetchall()
            ],
        }
        return {"indexes": [dict(i) for i in indexes], "query_plans": plans}

    @app.post("/api/admin/reload-csv")
    def reload_csv(conn: sqlite3.Connection = Depends(get_db)) -> dict[str, Any]:
        info = sync_csv_to_db(
            conn,
            orders_csv=state["orders_csv"],
            tickets_csv=state["tickets_csv"],
        )
        state["sync_info"] = info
        return {"status": "reloaded", "sync_info": info}

    # Serve built React frontend in production if present
    if FRONTEND_DIST_DIR.exists():
        assets_dir = FRONTEND_DIST_DIR / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_spa(full_path: str):
            if full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="API endpoint not found")
            candidate = FRONTEND_DIST_DIR / full_path
            if full_path and candidate.exists() and candidate.is_file():
                return FileResponse(str(candidate))
            return FileResponse(str(FRONTEND_DIST_DIR / "index.html"))

    return app


app = create_app()
