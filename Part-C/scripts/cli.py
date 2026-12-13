"""Command-line interface for Order Support Dashboard (reuses backend services).

Usage examples:
  python scripts/cli.py search 9876500011
  python scripts/cli.py search DB10231
  python scripts/cli.py search DL883201
  python scripts/cli.py tickets --open
  python scripts/cli.py alerts
  python scripts/cli.py benchmark
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.config import DB_PATH, ORDERS_CSV_PATH, TICKETS_CSV_PATH
from backend.database import get_connection, sync_csv_to_db
from backend.services.alert_service import (
    get_delayed_shipments,
    get_multiple_open_ticket_customers,
)
from backend.services.benchmark_service import run_100k_benchmark
from backend.services.dashboard_service import list_tickets
from backend.services.search_service import smart_search


def main() -> int:
    parser = argparse.ArgumentParser(description="Order Support Dashboard CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    p_search = sub.add_parser("search", help="Search by phone, Order ID, or AWB")
    p_search.add_argument("query", help="Phone number, Order ID, or AWB")
    p_search.add_argument("--type", default="auto", choices=["auto", "phone", "order_id", "awb"])

    p_tickets = sub.add_parser("tickets", help="List support tickets with suggested replies")
    p_tickets.add_argument("--open", action="store_true", help="Show only open tickets")
    p_tickets.add_argument("--limit", type=int, default=10)

    sub.add_parser("alerts", help="Show delayed shipments and multiple-open-ticket customers")
    sub.add_parser("benchmark", help="Run 100,000-order indexed vs unindexed benchmark")

    args = parser.parse_args()

    if args.command == "benchmark":
        res = run_100k_benchmark()
        print(f"=== 1 Lakh ({res['row_count']:,} rows) Search Benchmark ===")
        print(f"Python linear CSV scan : {res['timings_ms']['python_csv_linear_scan']} ms")
        print(f"SQLite unindexed scan  : {res['timings_ms']['sqlite_unindexed_scan']} ms")
        print(f"SQLite indexed phone   : {res['timings_ms']['sqlite_indexed_phone']} ms ({res['speedup_vs_unindexed']})")
        print(f"SQLite indexed order   : {res['timings_ms']['sqlite_indexed_order_id']} ms")
        print(f"SQLite indexed AWB     : {res['timings_ms']['sqlite_indexed_awb']} ms")
        print(f"Unindexed plan: {res['query_plans']['unindexed']}")
        print(f"Indexed plan  : {res['query_plans']['indexed']}")
        return 0

    conn = get_connection(DB_PATH)
    try:
        sync_csv_to_db(conn, orders_csv=ORDERS_CSV_PATH, tickets_csv=TICKETS_CSV_PATH)

        if args.command == "search":
            res = smart_search(conn, query=args.query, search_type=args.type)
            if res["error"]:
                print(f"Error: {res['error']}")
                return 1
            if not res["results"]:
                print(f"No matching records found for '{args.query}'.")
                return 0
            print(f"Found {res['total_customers']} customer(s), {res['total_orders']} order(s) in {res['query_time_ms']} ms")
            for bundle in res["results"]:
                cust = bundle["customer"]
                flags = []
                if cust["has_delayed_shipment"]:
                    flags.append("DELAYED SHIPMENT")
                if cust["has_multiple_open_tickets"]:
                    flags.append(f"{cust['open_ticket_count']} OPEN TICKETS")
                flag_str = f" [{' | '.join(flags)}]" if flags else ""
                print(f"\nCustomer: {cust['customer_name']} ({cust['customer_phone']}){flag_str}")
                print("Orders (newest first):")
                for o in bundle["orders"]:
                    delay_tag = " [HIGH PRIORITY: DELAYED >7d]" if o["is_delayed"] else ""
                    courier = o["courier"] or "Not assigned"
                    awb = o["awb"] or "-"
                    print(f"  - {o['order_id']} | {o['created_at']} | {o['status'].upper()} | {courier} ({awb}) | Rs.{o['total']}{delay_tag}")
                print("Tickets:")
                for t in bundle["tickets"]:
                    print(f"  - {t['ticket_id']} [{t['status'].upper()} / {t['channel']}] {t['message']}")
                    if t.get("suggested_reply"):
                        print(f"    Suggested Reply: {t['suggested_reply']['reply_text']}")

        elif args.command == "tickets":
            status = "open" if args.open else "all"
            res = list_tickets(conn, status=status, page=1, page_size=args.limit)
            print(f"Showing {len(res['items'])} of {res['total']} tickets (status={status}):")
            for t in res["items"]:
                latest = t.get("latest_order")
                latest_str = f"{latest['order_id']} ({latest['status']})" if latest else "None"
                print(f"\n{t['ticket_id']} | {t['customer_name']} ({t['customer_phone']}) | {t['channel']} | {t['status'].upper()}")
                print(f"  Message: {t['message']}")
                print(f"  Latest Order: {latest_str}")
                if t.get("suggested_reply"):
                    print(f"  Suggested Reply: {t['suggested_reply']['reply_text']}")

        elif args.command == "alerts":
            delayed = get_delayed_shipments(conn)
            multi = get_multiple_open_ticket_customers(conn)
            print(f"=== Delayed Shipments (>7 days shipped): {len(delayed)} ===")
            for o in delayed[:10]:
                print(f"  - {o['order_id']} | {o['customer_name']} ({o['customer_phone']}) | {o['courier']} {o['awb']} | {o['days_since_order']}d")
            print(f"\n=== Customers with Multiple Open Tickets: {len(multi)} ===")
            for c in multi[:10]:
                print(f"  - {c['customer_name']} ({c['customer_phone']}) | {c['open_ticket_count']} open tickets | Latest: {c['latest_order_id']}")
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
