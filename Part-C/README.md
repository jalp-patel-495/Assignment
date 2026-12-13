# Order Support Dashboard — Internal Support Tool

## 1. Project Overview

**Order Support Dashboard** is a full-stack internal operations web application built for customer-support teams. It centralizes customer order lookups, courier tracking details, support ticket triage, automated priority alerting, and human-reviewed suggested reply generation using realistic CSV datasets backed by an indexed SQLite engine.

---

## 2. Problem Statement

Customer support teams regularly handle high volumes of repetitive inbound inquiries across WhatsApp, Email, and Phone:

- *"Where is my order?"*
- *"When will my order arrive?"*
- *"My order has not arrived yet."*
- *"I received my order."*
- *"I want a refund."*

Without unified tooling, support agents waste time cross-referencing order spreadsheets, checking courier AWBs manually, identifying delayed shipments, and spotting customers who opened duplicate tickets. This dashboard solves that by surfacing complete customer context, automated SLA flags, and review-ready reply drafts in milliseconds.

---

## 3. Features

- **Smart Search**: Search instantly by **Customer Phone Number** (supports `+91`, leading `0`, spaces, or 10 digits), **Order ID** (`DB10231`), or **AWB Number** (`DL883201`). Returns matching customers, all orders sorted newest first, latest order highlight, related tickets, and live query latency.
- **Suggested Reply Generator**: For every **open** support ticket, automatically identifies the customer's phone number, resolves their latest order and current status (`packed`, `shipped`, `delivered`, `returned`), and drafts an appropriate reply inside an **editable text area** with **Copy Reply** and **Regenerate Reply** actions. Replies are **never auto-sent**; agents must always review before sending.
- **Important Flags & Alerts**:
  - **Alert 1 — Delayed Shipment (`HIGH PRIORITY`)**: Flags orders with `status = shipped` whose order/dispatch timestamp is older than 7 days and not yet delivered.
  - **Alert 2 — Multiple Open Tickets**: Flags customers with more than 1 `open` support ticket and displays their total open ticket count.
- **Support Dashboard**: Live KPI cards (Total Orders, Total Support Tickets, Open Tickets, Delivered Orders, Shipped Orders, Delayed Shipments), Order & Ticket status distributions, high-priority alert tables, recent tickets with inline reply generation, recent orders, and quick search.
- **Dedicated Order Details Page**: Full customer info, order items & total, courier & AWB info, SLA delay status, related tickets, customer order history, and contextual suggested reply section.
- **Dedicated Operational Views**: Support Tickets queue (with **Save Draft**, **Internal Notes**, **Copy & Resolve**, **Reopen**, **Log New Ticket**, and **Export CSV**), Delayed Orders monitor (with **Export Delayed CSV** and one-click AWB copy), Customers directory (highlighting multi-ticket customers), and Operations Analytics with a live **1 Lakh (1,00,000) Orders Benchmark** and SQLite query plan inspection.
- **Command-Line Interface (`scripts/cli.py`)**: Full CLI support for instant terminal lookups, ticket queue inspection, SLA alerts, and running the 1-lakh scale benchmark.

---

## 4. Technology Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite 6, Lucide React Icons, Custom CSS Design System (`#F8FAFC`, `#2563EB`, `#16A34A`, `#F59E0B`, `#DC2626`, `#0F172A`) |
| **Backend** | Python 3.12, FastAPI, Uvicorn, Pydantic |
| **Data & Storage** | CSV (`orders.csv`, `tickets.csv`) + SQLite (WAL mode with B-tree indexes) |
| **Testing** | Pytest, FastAPI `TestClient` |

---

## 5. Project Structure

```text
Part-C/
├── backend/
│   ├── __init__.py
│   ├── config.py                  # Paths, SLA threshold (7 days), valid statuses
│   ├── csv_loader.py              # Robust CSV parsing, phone normalization, validation
│   ├── database.py                # SQLite schema, indexes, and CSV-to-SQLite sync
│   ├── main.py                    # FastAPI app, REST endpoints, SPA static serving
│   └── services/
│       ├── __init__.py
│       ├── alert_service.py       # Delayed shipment & multiple open tickets detection
│       ├── dashboard_service.py   # Dashboard KPIs, order details, tickets, analytics
│       ├── reply_service.py       # Template-based suggested reply generator
│       └── search_service.py      # Smart Search across phone, order ID, and AWB
├── data/
│   ├── orders.csv                 # 1,000 generated order records (DB10231..DB11230)
│   ├── tickets.csv                # 424 generated support tickets (WhatsApp/Email/Phone)
│   └── support_dashboard.db       # Auto-synced indexed SQLite database
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── api.js                 # Backend API client
│       ├── App.jsx                # Root app state & view routing
│       ├── main.jsx
│       ├── components/
│       │   ├── Navbar.jsx         # Global search, priority alert bell, agent profile
│       │   ├── Sidebar.jsx        # Navigation sidebar with live alert badges
│       │   ├── StatusBadge.jsx    # Order, ticket, channel, and alert badges
│       │   └── SuggestedReplyBox.jsx # Editable draft, Copy Reply, Regenerate Reply
│       ├── pages/
│       │   ├── AnalyticsPage.jsx
│       │   ├── CustomersPage.jsx
│       │   ├── DashboardPage.jsx
│       │   ├── DelayedOrdersPage.jsx
│       │   ├── OrderDetailsPage.jsx
│       │   ├── OrderSearchPage.jsx
│       │   └── SupportTicketsPage.jsx
│       ├── styles/
│       │   └── index.css
│       └── utils/
│           └── formatters.js
├── scripts/
│   └── generate_data.py           # Deterministic Python generator for CSV datasets
├── tests/
│   └── test_support_dashboard.py  # 12 automated unit & integration tests
├── requirements.txt
└── README.md
```

---

## 6. Dataset Generation Instructions

Datasets are generated programmatically (never manually) using `scripts/generate_data.py`:

```powershell
python scripts/generate_data.py
```

This creates:
- `data/orders.csv`: **1,000 unique orders** (`DB10231`–`DB11230`), seeded with the exact Part C sample rows (`DB10231`–`DB10234`) and grown with Indian customer names, 10-digit mobile numbers, pincodes, realistic products, totals, statuses (`packed`, `shipped`, `delivered`, `returned`), couriers (`Delhivery`, `BlueDart`, `DTDC`, `Ekart`), realistic AWBs (`DL...`, `BD...`, `DT...`, `EK...`), and ISO timestamps.
- `data/tickets.csv`: **425 support tickets** (`T501` onward), seeded with the exact sample tickets (`T501`, `T502`) across `WhatsApp`, `Email`, and `Phone` with `open` and `closed` statuses, including customers with multiple open tickets.

---

## 7. Installation Instructions

### Backend Dependencies

```powershell
pip install -r requirements.txt
```

### Frontend Dependencies & Build

```powershell
cd frontend
npm install
npm run build
cd ..
```

---

## 8. How to Run the Application

### Option A: Single-Server Mode (FastAPI serves API + built React UI)

```powershell
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000` in your browser.

### Option B: Development Mode (Hot-reloading Vite + FastAPI)

Terminal 1 (Backend):
```powershell
python -m uvicorn backend.main:app --reload --port 8000
```

Terminal 2 (Frontend):
```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser (Vite proxies `/api/*` to `http://127.0.0.1:8000`).

### Option C: Command-Line Interface (CLI)

```powershell
python scripts/cli.py search 9876500011
python scripts/cli.py search DB10231
python scripts/cli.py tickets --open
python scripts/cli.py alerts
python scripts/cli.py benchmark
```

### Run Automated Tests

```powershell
python -m pytest -v tests/test_support_dashboard.py
```

---

## 9. Sample Search Examples

| Search Type | Sample Input | Expected Result |
| --- | --- | --- |
| **Customer Phone** | `9876500011` or `+91 98765 00011` | **Asha R** — 2 orders (`DB10233` packed newest first, `DB10231` delayed shipped) + open ticket `T501` |
| **Order ID** | `DB10232` | **Rohit K** — `DB10232` (`delivered`, BlueDart, AWB `BD772110`) |
| **AWB Number** | `DL883201` | Resolves directly to Asha R and order `DB10231` |
| **Delayed + Multi-Open** | `9811223344` or `DB10235` | **Vikram Malhotra** — `HIGH PRIORITY` delayed shipment (`>7 days` shipped) + `2 Open Tickets` warning badge |
| **Returned Order** | `DB10234` | **Meera S** — `returned` status + open ticket `T502` refund reply |
| **Invalid / Missing** | `DB999999` or `12` | Clean empty state or validation message without crashing |

---

## 10. Suggested Reply Logic

Implemented in `backend/services/reply_service.py`:

1. Triggered for **every open ticket** (and previewable on any Order Details page).
2. Normalizes the ticket's `customer_phone` and fetches the customer's **latest order** (`ORDER BY created_at DESC LIMIT 1`).
3. Evaluates the order `status` (and delayed flag if `shipped` > 7 days):
   - **`packed`**: Confirms packing and upcoming dispatch (`"Hello Asha! Your order DB10231 has been packed..."`).
   - **`shipped`**: Shares courier and AWB tracking details (`"Hello Rohit! Your order DB10232 has been shipped through Delhivery..."`). If delayed (`>7 days`), shifts to a proactive escalation message.
   - **`delivered`**: Confirms delivery and offers further assistance (`"Hello Meera! Your order DB10233 has been successfully delivered..."`).
   - **`returned`**: Acknowledges return and offers next steps (`"Hello! We noticed that your order has been returned..."`).
   - **No order found**: Gracefully asks the customer to share their Order ID.
4. Supports **Regenerate Reply** (`variant` rotation across curated templates) and **Edit + Copy Reply** in the UI.
5. **Safety Guarantee**: `auto_send` is permanently `False` and no outbound messaging integration exists—agents must review and copy replies manually.

---

## 11. Delayed Shipment Detection Logic

Implemented in `backend/services/alert_service.py` (`is_order_delayed` / `get_delayed_shipments`):

```python
status == "shipped" and (now - created_at) > timedelta(days=7)
```

- Only orders currently in `shipped` status (i.e., not yet `delivered`, `returned`, or `packed`) and older than 7 days trigger the **HIGH PRIORITY** Delayed Shipment flag.
- Surfaced in Dashboard KPIs, the Navbar notification bell, the dedicated **Delayed Orders** page, Smart Search results, and the Order Details page.

---

## 12. Multiple Open Tickets Detection

Implemented in `backend/services/alert_service.py` (`get_multiple_open_ticket_customers`):

```sql
SELECT customer_phone, COUNT(*) AS open_ticket_count
FROM tickets
WHERE status = 'open'
GROUP BY customer_phone
HAVING COUNT(*) > 1;
```

- Only counts tickets where `status = 'open'` (closed historical tickets do not trigger false positives).
- Displays a warning badge (`2 Open Tickets`, `3 Open Tickets`, etc.) across Search results, Support Tickets, Customers directory, Order Details, and Dashboard Alerts.

---

## 13. Performance Explanation for 1 Lakh (100,000) Orders

> **Question:** *If we had 1 lakh orders, would our search still be fast?*

**Yes — because searches run against indexed SQLite tables rather than scanning CSV files.**

### Why Repeatedly Searching a CSV File Becomes Inefficient
- A CSV file is an unindexed flat text file. Every search requires reading and parsing lines sequentially from top to bottom — **$O(N)$ linear time** (full-file scan).
- At 1,00,000 rows (~15–20 MB of text), parsing CSV rows on every HTTP request consumes CPU, disk I/O, and memory, driving search latency to hundreds of milliseconds or seconds under concurrent support-agent load.

### Why SQLite or PostgreSQL Is Better at Scale
- Relational databases parse the data **once** during ingestion and persist binary pages on disk with B-tree indexes.
- For single-node internal tools up to millions of rows, **SQLite (in WAL mode)** provides sub-millisecond reads with zero external database setup.
- For multi-server horizontal scaling and high concurrent writes, **PostgreSQL** provides the same B-tree indexing plus connection pooling and MVCC concurrency.

---

## 14. Database Indexing Explanation

In `backend/database.py`, B-tree indexes are explicitly created on the three primary lookup columns:

```sql
CREATE INDEX IF NOT EXISTS idx_orders_customer_phone ON orders (customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_order_id       ON orders (order_id);
CREATE INDEX IF NOT EXISTS idx_orders_awb            ON orders (awb);
CREATE INDEX IF NOT EXISTS idx_tickets_customer_phone ON tickets (customer_phone);
```

### How Indexes Eliminate Full-Table Scans
- Without an index, `WHERE customer_phone = '9876543210'` performs a `SCAN orders` across all 1,00,000 rows ($O(N)$).
- With a B-tree index, SQLite traverses a balanced tree of ~3–4 levels (**$O(\log N)$**, roughly 17 comparisons for 1,00,000 rows) to jump directly to matching row pointers.
- Verified via `GET /api/db/indexes` (`EXPLAIN QUERY PLAN`):
  - `SEARCH orders USING INDEX idx_orders_customer_phone (customer_phone=?)`
  - `SEARCH orders USING INDEX sqlite_autoindex_orders_1 (order_id=?)`
  - `SEARCH orders USING INDEX idx_orders_awb (awb=?)`

---

## 15. Screenshots

Run the application and inspect the live views at `http://127.0.0.1:8000`:

- **Support Dashboard**: 6 real-time KPI cards, Order & Ticket status distributions, High-Priority Delayed Shipments, Multiple Open Tickets alerts, and Recent Tickets/Orders.
- **Smart Order Search**: Instant search by Phone (`9876543210`), Order ID (`DB10232`), or AWB (`DL883201`) with newest-first order history and editable suggested replies.
- **Order Details Page**: Customer profile, order breakdown, courier tracking, alert banners, related tickets, and reply composer.
- **Support Tickets Queue**: Filterable by status/channel/multiple-open flag with inline Regenerate & Copy Reply controls.
- **Delayed Orders & Customers & Analytics**: Dedicated SLA monitoring, customer escalation flags, courier breakdown, and live SQLite `EXPLAIN QUERY PLAN` diagnostics.
