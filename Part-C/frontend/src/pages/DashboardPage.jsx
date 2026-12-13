import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  MessageSquareText,
  Package,
  Search,
  Ticket,
  Truck,
  Users,
} from "lucide-react";
import {
  ChannelBadge,
  DelayedBadge,
  MultipleTicketsBadge,
  OrderStatusBadge,
  TicketStatusBadge,
} from "../components/StatusBadge";
import { SuggestedReplyBox } from "../components/SuggestedReplyBox";
import { formatDateShort, formatDateTime, formatINR, formatPhone } from "../utils/formatters";

const STATUS_COLORS = {
  packed: "#7E22CE",
  shipped: "#2563EB",
  delivered: "#16A34A",
  returned: "#DC2626",
  open: "#F59E0B",
  closed: "#64748B",
};

export function DashboardPage({ data, loading, error, onNavigate, onOpenOrder, onQuickSearch }) {
  const [quickQuery, setQuickQuery] = useState("");
  const [expandedTicketId, setExpandedTicketId] = useState(null);

  if (loading && !data) {
    return (
      <div className="card loading-box">
        <Clock size={18} className="spin" /> Loading live support operations data...
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert-banner danger">
        <span>Failed to load dashboard data: {error}</span>
      </div>
    );
  }

  if (!data) return null;

  const { stats, order_status_distribution, ticket_status_distribution, recent_orders, recent_tickets, alerts } = data;
  const totalOrders = Math.max(stats.total_orders, 1);
  const totalTickets = Math.max(stats.total_tickets, 1);

  const kpiCards = [
    {
      label: "Total Orders",
      value: stats.total_orders,
      sub: `${stats.packed_orders} packed • ${stats.returned_orders} returned`,
      Icon: Package,
      bg: "#EFF6FF",
      color: "#2563EB",
      onClick: () => onNavigate("search"),
    },
    {
      label: "Total Support Tickets",
      value: stats.total_tickets,
      sub: `${stats.closed_tickets} closed tickets`,
      Icon: Ticket,
      bg: "#F1F5F9",
      color: "#0F172A",
      onClick: () => onNavigate("tickets"),
    },
    {
      label: "Open Tickets",
      value: stats.open_tickets,
      sub: `${stats.multiple_open_customers} customers w/ >1 open`,
      Icon: MessageSquareText,
      bg: "#FFFBEB",
      color: "#D97706",
      onClick: () => onNavigate("tickets", { status: "open" }),
    },
    {
      label: "Delivered Orders",
      value: stats.delivered_orders,
      sub: `${Math.round((stats.delivered_orders / totalOrders) * 100)}% of total orders`,
      Icon: CheckCircle2,
      bg: "#F0FDF4",
      color: "#16A34A",
      onClick: () => onNavigate("analytics"),
    },
    {
      label: "Shipped Orders",
      value: stats.shipped_orders,
      sub: "Currently in courier transit",
      Icon: Truck,
      bg: "#EFF6FF",
      color: "#2563EB",
      onClick: () => onNavigate("search"),
    },
    {
      label: "Delayed Shipments",
      value: stats.delayed_shipments,
      sub: "Shipped > 7 days ago",
      Icon: AlertTriangle,
      bg: "#FEF2F2",
      color: "#DC2626",
      onClick: () => onNavigate("delayed"),
    },
  ];

  const handleQuickSearchSubmit = (e) => {
    e.preventDefault();
    if (!quickQuery.trim()) return;
    onQuickSearch(quickQuery.trim());
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-title">Operations Overview</h2>
          <p className="page-subtitle">
            Real-time order tracking, support ticket triage, and automated SLA alerts.
          </p>
        </div>

        <form onSubmit={handleQuickSearchSubmit} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <div style={{ position: "relative", minWidth: 270 }}>
            <Search
              size={15}
              style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "#64748B" }}
            />
            <input
              className="input"
              style={{ width: "100%", paddingLeft: 34 }}
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Quick lookup: Phone, Order ID, AWB..."
              aria-label="Quick search"
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Find Order
          </button>
        </form>
      </div>

      {/* 6 KPI Cards */}
      <div className="kpi-grid">
        {kpiCards.map(({ label, value, sub, Icon, bg, color, onClick }) => (
          <div key={label} className="kpi-card" onClick={onClick} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onClick()}>
            <div className="kpi-top">
              <span>{label}</span>
              <div className="kpi-icon" style={{ background: bg, color }}>
                <Icon size={17} />
              </div>
            </div>
            <div className="kpi-value">{value.toLocaleString("en-IN")}</div>
            <div className="kpi-sub">{sub}</div>
          </div>
        ))}
      </div>

      {/* Priority Alerts Row */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <AlertTriangle size={17} color="#DC2626" />
              High-Priority Delayed Shipments
            </h3>
            <button type="button" className="link-btn" onClick={() => onNavigate("delayed")}>
              View all ({stats.delayed_shipments}) <ArrowRight size={13} style={{ verticalAlign: "middle" }} />
            </button>
          </div>
          <div className="table-wrap">
            {alerts.delayed_shipments.length === 0 ? (
              <div className="empty-state">
                <CheckCircle2 size={26} color="#16A34A" />
                <div>No delayed shipments detected.</div>
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Customer</th>
                    <th>Courier / AWB</th>
                    <th>Age</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts.delayed_shipments.slice(0, 5).map((o) => (
                    <tr key={o.order_id}>
                      <td>
                        <button type="button" className="link-btn mono" onClick={() => onOpenOrder(o.order_id)}>
                          {o.order_id}
                        </button>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{o.customer_name}</div>
                        <div style={{ fontSize: 12, color: "#64748B" }}>{formatPhone(o.customer_phone)}</div>
                      </td>
                      <td>
                        <div>{o.courier}</div>
                        <div className="mono" style={{ fontSize: 11.5, color: "#64748B" }}>{o.awb}</div>
                      </td>
                      <td>
                        <DelayedBadge days={o.days_since_order} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Users size={17} color="#D97706" />
              Multiple Open Tickets Alert
            </h3>
            <button
              type="button"
              className="link-btn"
              onClick={() => onNavigate("customers", { multipleOpenOnly: true })}
            >
              View all ({stats.multiple_open_customers}) <ArrowRight size={13} style={{ verticalAlign: "middle" }} />
            </button>
          </div>
          <div className="table-wrap">
            {alerts.multiple_open_customers.length === 0 ? (
              <div className="empty-state">
                <CheckCircle2 size={26} color="#16A34A" />
                <div>No customers have multiple open tickets.</div>
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Latest Order</th>
                    <th>Open Tickets</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts.multiple_open_customers.slice(0, 5).map((c) => (
                    <tr key={c.customer_phone}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{c.customer_name}</div>
                        <div style={{ fontSize: 12, color: "#64748B" }}>{formatPhone(c.customer_phone)}</div>
                      </td>
                      <td>
                        {c.latest_order_id ? (
                          <button
                            type="button"
                            className="link-btn mono"
                            onClick={() => onOpenOrder(c.latest_order_id)}
                          >
                            {c.latest_order_id}
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        <MultipleTicketsBadge count={c.open_ticket_count} />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onQuickSearch(c.customer_phone)}
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Distributions Row */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Order Status Distribution</h3>
            <span style={{ fontSize: 12.5, color: "#64748B" }}>
              {stats.total_orders.toLocaleString("en-IN")} total orders
            </span>
          </div>
          <div className="card-body dist-list">
            {order_status_distribution.map((item) => {
              const pct = Math.round((item.count / totalOrders) * 100);
              return (
                <div key={item.status} className="dist-row">
                  <div className="dist-meta">
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <OrderStatusBadge status={item.status} />
                    </span>
                    <span style={{ fontWeight: 600 }}>
                      {item.count.toLocaleString("en-IN")} ({pct}%)
                    </span>
                  </div>
                  <div className="dist-track">
                    <div
                      className="dist-fill"
                      style={{
                        width: `${pct}%`,
                        background: STATUS_COLORS[item.status] || "#2563EB",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Ticket Status Distribution</h3>
            <span style={{ fontSize: 12.5, color: "#64748B" }}>
              {stats.total_tickets.toLocaleString("en-IN")} total tickets
            </span>
          </div>
          <div className="card-body dist-list">
            {ticket_status_distribution.map((item) => {
              const pct = Math.round((item.count / totalTickets) * 100);
              return (
                <div key={item.status} className="dist-row">
                  <div className="dist-meta">
                    <TicketStatusBadge status={item.status} />
                    <span style={{ fontWeight: 600 }}>
                      {item.count.toLocaleString("en-IN")} ({pct}%)
                    </span>
                  </div>
                  <div className="dist-track">
                    <div
                      className="dist-fill"
                      style={{
                        width: `${pct}%`,
                        background: STATUS_COLORS[item.status] || "#64748B",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Support Tickets & Recent Orders */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Recent Support Tickets</h3>
          <button type="button" className="link-btn" onClick={() => onNavigate("tickets")}>
            Open Ticket Queue →
          </button>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Customer</th>
                <th>Channel</th>
                <th>Message</th>
                <th>Latest Order</th>
                <th>Status</th>
                <th>Reply</th>
              </tr>
            </thead>
            <tbody>
              {recent_tickets.map((t) => (
                <React.Fragment key={t.ticket_id}>
                  <tr>
                    <td className="mono" style={{ fontWeight: 600 }}>{t.ticket_id}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{t.customer_name}</div>
                      <button
                        type="button"
                        className="link-btn"
                        style={{ fontSize: 12 }}
                        onClick={() => onQuickSearch(t.customer_phone)}
                      >
                        {formatPhone(t.customer_phone)}
                      </button>
                      {t.multiple_open_tickets && (
                        <div style={{ marginTop: 4 }}>
                          <MultipleTicketsBadge count={t.open_ticket_count} />
                        </div>
                      )}
                    </td>
                    <td><ChannelBadge channel={t.channel} /></td>
                    <td style={{ maxWidth: 320 }}>
                      <div>{t.message}</div>
                      <div style={{ fontSize: 11.5, color: "#64748B", marginTop: 2 }}>
                        {formatDateTime(t.created_at)}
                      </div>
                    </td>
                    <td>
                      {t.latest_order ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
                          <button
                            type="button"
                            className="link-btn mono"
                            onClick={() => onOpenOrder(t.latest_order.order_id)}
                          >
                            {t.latest_order.order_id}
                          </button>
                          <OrderStatusBadge status={t.latest_order.status} />
                        </div>
                      ) : (
                        <span style={{ color: "#64748B" }}>No orders</span>
                      )}
                    </td>
                    <td><TicketStatusBadge status={t.status} /></td>
                    <td>
                      {t.status === "open" ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            setExpandedTicketId((prev) => (prev === t.ticket_id ? null : t.ticket_id))
                          }
                        >
                          {expandedTicketId === t.ticket_id ? "Hide Reply" : "Suggest Reply"}
                        </button>
                      ) : (
                        <span style={{ fontSize: 12, color: "#64748B" }}>Closed</span>
                      )}
                    </td>
                  </tr>
                  {expandedTicketId === t.ticket_id && t.suggested_reply && (
                    <tr>
                      <td colSpan={7} style={{ background: "#F8FAFC" }}>
                        <SuggestedReplyBox
                          initialSuggestion={t.suggested_reply}
                          ticketId={t.ticket_id}
                          orderId={t.latest_order?.order_id}
                          title={`Suggested Reply for ${t.ticket_id}`}
                        />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Recent Orders</h3>
          <span style={{ fontSize: 12.5, color: "#64748B" }}>Sorted newest first</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Courier & AWB</th>
                <th>Date</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recent_orders.map((o) => (
                <tr key={o.order_id}>
                  <td>
                    <button type="button" className="link-btn mono" onClick={() => onOpenOrder(o.order_id)}>
                      {o.order_id}
                    </button>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{o.customer_name}</div>
                    <div style={{ fontSize: 12, color: "#64748B" }}>{formatPhone(o.customer_phone)}</div>
                  </td>
                  <td style={{ maxWidth: 260 }}>{o.items}</td>
                  <td>
                    <div>{o.courier}</div>
                    <div className="mono" style={{ fontSize: 11.5, color: "#64748B" }}>{o.awb}</div>
                  </td>
                  <td>{formatDateShort(o.created_at)}</td>
                  <td style={{ fontWeight: 600 }}>{formatINR(o.total)}</td>
                  <td>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
                      <OrderStatusBadge status={o.status} />
                      {o.is_delayed && <DelayedBadge days={o.days_since_order} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
