"""Generate realistic Indian e-commerce orders and support tickets CSV datasets.

Starts directly from the provided sample rows in Part C:
- orders.csv: DB10231..DB10234 + 996 generated rows (~1,000 total)
- tickets.csv: T501..T502 + ~420 generated rows
"""

from __future__ import annotations

import csv
import random
from datetime import datetime, timedelta
from pathlib import Path

SEED = 42

FIRST_NAMES = [
    "Aarav", "Asha", "Aditya", "Ananya", "Arjun", "Bhavna", "Chirag", "Deepak",
    "Divya", "Farhan", "Gaurav", "Harsh", "Isha", "Jalp", "Karan", "Kavita",
    "Komal", "Lakshmi", "Manish", "Meera", "Mohit", "Neha", "Nikhil", "Nisha",
    "Pallavi", "Pooja", "Pranav", "Priya", "Rahul", "Rajesh", "Rhea", "Ritu",
    "Rohit", "Roshni", "Sagar", "Sakshi", "Sameer", "Sanjay", "Shruti", "Siddharth",
    "Simran", "Sneha", "Suresh", "Swati", "Tanvi", "Tarun", "Varun", "Vidya",
    "Vikram", "Yash",
]

LAST_NAMES = [
    "Agarwal", "Bhat", "Chauhan", "Desai", "Dubey", "Gandhi", "Gupta", "Iyer",
    "Jain", "Joshi", "Kapoor", "Kulkarni", "Malhotra", "Mehta", "Mishra", "Nair",
    "Patel", "Pillai", "Rao", "Reddy", "Saxena", "Shah", "Sharma", "Shetty",
    "Singh", "Sinha", "Subramanian", "Tiwari", "Trivedi", "Varma", "Verma", "Yadav",
]

PINCODES = [
    "110001", "110017", "110075", "122001", "201301",  # Delhi NCR
    "400001", "400050", "400076", "411001", "411038",  # Mumbai & Pune
    "560001", "560034", "560066", "560102", "500001",  # Bengaluru & Hyderabad
    "500081", "600001", "600042", "700001", "700091",  # Chennai & Kolkata
    "380001", "380015", "395007", "302001", "462001",  # Ahmedabad, Surat, Jaipur, Bhopal
    "226001", "160017", "682001", "440001", "800001",  # Lucknow, Chandigarh, Kochi, Nagpur, Patna
]

PRODUCTS = [
    ("Cold Brew 6-pack", 540),
    ("Beans 250g", 399),
    ("Instant Coffee", 249),
    ("Pour Over Filter Pack", 349),
    ("French Press 600ml", 1299),
    ("Wireless Earbuds Pro", 2499),
    ("Cotton Kurta Set", 1299),
    ("Stainless Steel Flask 1L", 799),
    ("Mechanical Keyboard RGB", 3899),
    ("Running Shoes Ultra", 2999),
    ("Smartwatch Fitness Band", 3499),
    ("Ceramic Coffee Mug Set", 649),
    ("Laptop Backpack 28L", 1599),
    ("Noise Cancelling Headphones", 5499),
    ("Organic Green Tea Tin", 499),
    ("USB-C Fast Charger 65W", 1499),
    ("Denim Jacket Classic", 2199),
    ("Yoga Mat Anti-Slip 6mm", 899),
    ("LED Desk Lamp Touch", 1199),
    ("Electric Kettle 1.5L", 1349),
]

COURIERS = [
    ("Delhivery", "DL"),
    ("BlueDart", "BD"),
    ("DTDC", "DT"),
    ("Ekart", "EK"),
]

OPEN_MESSAGES_PACKED = [
    "Where is my order? It still shows packed.",
    "When will my order be shipped? Waiting for dispatch.",
    "Order placed a few days ago, please share shipping update.",
    "Can you dispatch my order urgently? Still showing packed.",
]

OPEN_MESSAGES_SHIPPED = [
    "Where is my order? Tracking has not updated.",
    "When will my order arrive? It has been in transit for days.",
    "My order has not arrived yet. Please check with the courier.",
    "AWB tracking seems stuck, where is my parcel?",
    "Delivery is taking too long, please help expedite my shipment.",
]

OPEN_MESSAGES_DELIVERED = [
    "I received my order, thank you! Need an invoice copy.",
    "I received my order, but one item seems damaged.",
    "I want a refund or replacement for the item I received.",
    "Received the parcel today. How do I initiate a return?",
]

OPEN_MESSAGES_RETURNED = [
    "I never got my coffee, refund please",
    "I want a refund for my returned order.",
    "My order was returned to origin without a delivery attempt. Please help.",
    "When will my refund be processed for the returned item?",
]

CLOSED_MESSAGES = [
    "I received my order. Everything looks great, thanks!",
    "Where is my order? Update: got delivered just now, closing ticket.",
    "Thanks for sharing the AWB number, tracking works now.",
    "Refund confirmation received, thank you for the support.",
    "Issue resolved over call, appreciate the quick help.",
]


def _generate_phone(rng: random.Random, used: set[str]) -> str:
    while True:
        prefix = rng.choice(["9", "8", "7", "6"])
        number = prefix + "".join(str(rng.randint(0, 9)) for _ in range(9))
        if number not in used:
            used.add(number)
            return number


def _generate_awb(rng: random.Random, prefix: str, used: set[str]) -> str:
    while True:
        digits = "".join(str(rng.randint(0, 9)) for _ in range(6))
        awb = f"{prefix}{digits}"
        if awb not in used:
            used.add(awb)
            return awb


def generate_datasets(
    output_dir: Path,
    num_orders: int = 1000,
    reference_now: datetime | None = None,
) -> tuple[Path, Path]:
    """Generate orders.csv and tickets.csv inside output_dir starting from sample data."""
    rng = random.Random(SEED)
    now = reference_now or datetime.now().replace(microsecond=0)

    output_dir.mkdir(parents=True, exist_ok=True)
    orders_path = output_dir / "orders.csv"
    tickets_path = output_dir / "tickets.csv"

    # Seed customers matching the assignment sample data + deterministic test/demo accounts
    used_phones: set[str] = {
        "9876500011",
        "9876500022",
        "9876500033",
        "9811223344",
        "9876543210",
    }
    customers: list[tuple[str, str, str]] = [
        ("9876500011", "Asha R", "560034"),
        ("9876500022", "Rohit K", "400050"),
        ("9876500033", "Meera S", "110017"),
        ("9811223344", "Vikram Malhotra", "110016"),
        ("9876543210", "Ananya Iyer", "600042"),
    ]
    num_customers = 620
    for _ in range(num_customers - len(customers)):
        name = f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}"
        phone = _generate_phone(rng, used_phones)
        pincode = rng.choice(PINCODES)
        customers.append((phone, name, pincode))

    used_awbs: set[str] = {"DL883201", "BD772110", "DL883355"}
    orders: list[dict[str, str]] = []
    orders_by_phone: dict[str, list[dict[str, str]]] = {}

    # Exact sample rows from the Part C specification + deterministic showcase rows
    seed_orders = [
        {
            "order_id": "DB10231",
            "customer_phone": "9876500011",
            "customer_name": "Asha R",
            "created_at": "2026-11-20T10:12:00",
            "status": "shipped",
            "courier": "Delhivery",
            "awb": "DL883201",
            "pincode": "560034",
            "items": "Cold Brew 6-pack x1",
            "total": "540",
        },
        {
            "order_id": "DB10232",
            "customer_phone": "9876500022",
            "customer_name": "Rohit K",
            "created_at": "2026-11-21T14:40:00",
            "status": "delivered",
            "courier": "BlueDart",
            "awb": "BD772110",
            "pincode": "400050",
            "items": "Beans 250g x2",
            "total": "798",
        },
        {
            "order_id": "DB10233",
            "customer_phone": "9876500011",
            "customer_name": "Asha R",
            "created_at": "2026-11-25T09:05:00",
            "status": "packed",
            "courier": "",
            "awb": "",
            "pincode": "560034",
            "items": "Instant Coffee x3",
            "total": "747",
        },
        {
            "order_id": "DB10234",
            "customer_phone": "9876500033",
            "customer_name": "Meera S",
            "created_at": "2026-11-18T18:22:00",
            "status": "returned",
            "courier": "Delhivery",
            "awb": "DL883355",
            "pincode": "110017",
            "items": "Cold Brew 6-pack x1",
            "total": "540",
        },
        {
            "order_id": "DB10235",
            "customer_phone": "9811223344",
            "customer_name": "Vikram Malhotra",
            "created_at": (now - timedelta(days=11, hours=6)).strftime("%Y-%m-%dT%H:%M:%S"),
            "status": "shipped",
            "courier": "DTDC",
            "awb": _generate_awb(rng, "DT", used_awbs),
            "pincode": "110016",
            "items": "Mechanical Keyboard RGB x1, USB-C Fast Charger 65W x1",
            "total": "5398",
        },
        {
            "order_id": "DB10236",
            "customer_phone": "9876543210",
            "customer_name": "Ananya Iyer",
            "created_at": (now - timedelta(days=2, hours=3)).strftime("%Y-%m-%dT%H:%M:%S"),
            "status": "shipped",
            "courier": "Ekart",
            "awb": _generate_awb(rng, "EK", used_awbs),
            "pincode": "600042",
            "items": "French Press 600ml x1",
            "total": "1299",
        },
    ]

    for row in seed_orders:
        if row["awb"]:
            used_awbs.add(row["awb"])
        orders.append(row)
        orders_by_phone.setdefault(row["customer_phone"], []).append(row)

    # Grow to num_orders (DB10231..DB11230)
    for i in range(len(seed_orders), num_orders):
        order_id = f"DB{10231 + i}"
        if rng.random() < 0.55:
            phone, name, pincode = customers[rng.randint(0, min(220, num_customers - 1))]
        else:
            phone, name, pincode = rng.choice(customers)

        r = rng.random()
        if r < 0.14:
            status = "packed"
            age_days = rng.randint(0, 3)
        elif r < 0.42:
            status = "shipped"
            if rng.random() < 0.35:
                age_days = rng.randint(8, 22)
            else:
                age_days = rng.randint(1, 7)
        elif r < 0.90:
            status = "delivered"
            age_days = rng.randint(3, 60)
        else:
            status = "returned"
            age_days = rng.randint(7, 50)

        created_dt = now - timedelta(
            days=age_days,
            hours=rng.randint(0, 23),
            minutes=rng.randint(0, 59),
            seconds=rng.randint(0, 59),
        )

        # Packed orders often haven't been handed to a courier yet
        if status == "packed" and rng.random() < 0.5:
            courier, awb = "", ""
        else:
            courier, prefix = rng.choice(COURIERS)
            awb = _generate_awb(rng, prefix, used_awbs)

        item_count = rng.choices([1, 2, 3], weights=[0.62, 0.28, 0.10], k=1)[0]
        chosen_products = rng.sample(PRODUCTS, k=item_count)
        item_parts: list[str] = []
        total_amount = 0
        for prod_name, unit_price in chosen_products:
            qty = rng.choices([1, 2, 3], weights=[0.78, 0.16, 0.06], k=1)[0]
            item_parts.append(f"{prod_name} x{qty}")
            total_amount += unit_price * qty

        row = {
            "order_id": order_id,
            "customer_phone": phone,
            "customer_name": name,
            "created_at": created_dt.strftime("%Y-%m-%dT%H:%M:%S"),
            "status": status,
            "courier": courier,
            "awb": awb,
            "pincode": pincode,
            "items": ", ".join(item_parts),
            "total": str(total_amount),
        }
        orders.append(row)
        orders_by_phone.setdefault(phone, []).append(row)

    with orders_path.open("w", newline="", encoding="utf-8") as f:
        fieldnames = [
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
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(orders)

    # Generate tickets.csv starting with exact sample tickets T501 & T502
    tickets: list[dict[str, str]] = [
        {
            "ticket_id": "T501",
            "customer_phone": "9876500011",
            "created_at": "2026-11-26T11:00:00",
            "channel": "whatsapp",
            "message": "where is my order??",
            "status": "open",
        },
        {
            "ticket_id": "T502",
            "customer_phone": "9876500033",
            "created_at": "2026-11-26T12:30:00",
            "channel": "email",
            "message": "I never got my coffee, refund please",
            "status": "open",
        },
        # Multi-open + delayed showcase for Vikram Malhotra (9811223344)
        {
            "ticket_id": "T503",
            "customer_phone": "9811223344",
            "created_at": (now - timedelta(hours=10)).strftime("%Y-%m-%dT%H:%M:%S"),
            "channel": "phone",
            "message": "My order has not arrived yet! It was shipped over 10 days ago.",
            "status": "open",
        },
        {
            "ticket_id": "T504",
            "customer_phone": "9811223344",
            "created_at": (now - timedelta(hours=2)).strftime("%Y-%m-%dT%H:%M:%S"),
            "channel": "whatsapp",
            "message": "Still waiting for an update on my delayed shipment DB10235.",
            "status": "open",
        },
        {
            "ticket_id": "T505",
            "customer_phone": "9876500022",
            "created_at": (now - timedelta(days=5)).strftime("%Y-%m-%dT%H:%M:%S"),
            "channel": "email",
            "message": "Received my Beans 250g pack in good condition, thanks!",
            "status": "closed",
        },
    ]

    ticket_counter = 506
    channels = ["whatsapp", "email", "phone"]

    def latest_order_for(phone: str) -> dict[str, str]:
        return max(orders_by_phone[phone], key=lambda o: o["created_at"])

    seeded_phones = {"9876500011", "9876500022", "9876500033", "9811223344"}
    candidate_phones = [p for p in orders_by_phone if p not in seeded_phones]
    rng.shuffle(candidate_phones)
    selected_phones = candidate_phones[:340]

    for idx, phone in enumerate(selected_phones):
        latest = latest_order_for(phone)
        latest_status = latest["status"]
        if idx < 28:
            num_tickets = rng.choice([2, 3])
            statuses = ["open"] * num_tickets
        elif idx < 65:
            num_tickets = 2
            statuses = ["open", "closed"]
        else:
            num_tickets = 1
            statuses = [rng.choices(["open", "closed"], weights=[0.55, 0.45], k=1)[0]]

        for t_idx, t_status in enumerate(statuses):
            if t_status == "open":
                if latest_status == "packed":
                    msg = rng.choice(OPEN_MESSAGES_PACKED)
                elif latest_status == "shipped":
                    msg = rng.choice(OPEN_MESSAGES_SHIPPED)
                elif latest_status == "delivered":
                    msg = rng.choice(OPEN_MESSAGES_DELIVERED)
                else:
                    msg = rng.choice(OPEN_MESSAGES_RETURNED)
                created_dt = now - timedelta(
                    days=rng.randint(0, 5),
                    hours=rng.randint(0, 23),
                    minutes=rng.randint(0, 59),
                ) - timedelta(hours=t_idx * 4)
            else:
                msg = rng.choice(CLOSED_MESSAGES)
                created_dt = now - timedelta(
                    days=rng.randint(4, 30),
                    hours=rng.randint(0, 23),
                    minutes=rng.randint(0, 59),
                )

            tickets.append(
                {
                    "ticket_id": f"T{ticket_counter}",
                    "customer_phone": phone,
                    "created_at": created_dt.strftime("%Y-%m-%dT%H:%M:%S"),
                    "channel": rng.choice(channels),
                    "message": msg,
                    "status": t_status,
                }
            )
            ticket_counter += 1

    with tickets_path.open("w", newline="", encoding="utf-8") as f:
        fieldnames = [
            "ticket_id",
            "customer_phone",
            "created_at",
            "channel",
            "message",
            "status",
        ]
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(tickets)

    return orders_path, tickets_path


if __name__ == "__main__":
    project_root = Path(__file__).resolve().parent.parent
    orders_file, tickets_file = generate_datasets(project_root / "data")
    print(f"Generated {orders_file} and {tickets_file}")
