"""Application configuration and constants."""

from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
ORDERS_CSV_PATH = DATA_DIR / "orders.csv"
TICKETS_CSV_PATH = DATA_DIR / "tickets.csv"
DB_PATH = DATA_DIR / "support_dashboard.db"
FRONTEND_DIST_DIR = BASE_DIR / "frontend" / "dist"

DELAYED_SHIPMENT_DAYS = 7
VALID_ORDER_STATUSES = {"packed", "shipped", "delivered", "returned"}
VALID_TICKET_STATUSES = {"open", "closed"}
VALID_CHANNELS = {"WhatsApp", "Email", "Phone"}
