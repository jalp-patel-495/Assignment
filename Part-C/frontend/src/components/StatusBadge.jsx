import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Mail,
  MessageSquare,
  Package,
  Phone,
  RotateCcw,
  Truck,
} from "lucide-react";

export function OrderStatusBadge({ status }) {
  const normalized = (status || "").toLowerCase();
  const config = {
    packed: { label: "Packed", cls: "badge badge-packed", Icon: Package },
    shipped: { label: "Shipped", cls: "badge badge-shipped", Icon: Truck },
    delivered: { label: "Delivered", cls: "badge badge-delivered", Icon: CheckCircle2 },
    returned: { label: "Returned", cls: "badge badge-returned", Icon: RotateCcw },
  }[normalized] || { label: status || "Unknown", cls: "badge badge-neutral", Icon: Package };

  const { label, cls, Icon } = config;
  return (
    <span className={cls}>
      <Icon size={12} />
      {label}
    </span>
  );
}

export function TicketStatusBadge({ status }) {
  const normalized = (status || "").toLowerCase();
  const isOpen = normalized === "open";
  return (
    <span className={`badge ${isOpen ? "badge-open" : "badge-closed"}`}>
      {isOpen ? <Clock size={12} /> : <CheckCircle2 size={12} />}
      {isOpen ? "Open" : "Closed"}
    </span>
  );
}

export function ChannelBadge({ channel }) {
  const c = (channel || "").toLowerCase();
  const Icon = c === "whatsapp" ? MessageSquare : c === "phone" ? Phone : Mail;
  return (
    <span className="badge badge-neutral">
      <Icon size={12} />
      {channel}
    </span>
  );
}

export function DelayedBadge({ days }) {
  return (
    <span className="badge badge-danger" title="Shipped more than 7 days ago and not yet delivered">
      <AlertTriangle size={12} />
      HIGH PRIORITY • Delayed ({days}d)
    </span>
  );
}

export function MultipleTicketsBadge({ count }) {
  return (
    <span className="badge badge-warning" title="Customer has more than 1 open support ticket">
      <AlertTriangle size={12} />
      {count} Open Tickets
    </span>
  );
}
