import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  MapPin,
  Package,
  Phone,
  Truck,
  User,
} from "lucide-react";
import { api } from "../api";
import {
  ChannelBadge,
  DelayedBadge,
  MultipleTicketsBadge,
  OrderStatusBadge,
  TicketStatusBadge,
} from "../components/StatusBadge";
import { SuggestedReplyBox } from "../components/SuggestedReplyBox";
import { formatDateTime, formatINR, formatPhone } from "../utils/formatters";

export function OrderDetailsPage({ orderId, onBack, onOpenOrder, onQuickSearch }) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getOrderDetails(orderId)
      .then((data) => {
        if (active) setDetails(data);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load order details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  if (loading) {
    return (
      <div className="card loading-box">
        <Clock size={18} className="spin" /> Loading order {orderId}...
      </div>
    );
  }

  if (error || !details) {
    return (
      <div className="card card-body" style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
          <ArrowLeft size={14} /> Back
        </button>
        <div className="alert-banner danger" style={{ width: "100%" }}>
          <span>{error || `Order ${orderId} not found.`}</span>
        </div>
      </div>
    );
  }

  const { order, customer, customer_orders, related_tickets, suggested_reply } = details;

  return (
    <>
      <div className="page-header">
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h2 className="page-title mono">{order.order_id}</h2>
              <OrderStatusBadge status={order.status} />
              {order.is_delayed && <DelayedBadge days={order.days_since_order} />}
              {customer.has_multiple_open_tickets && (
                <MultipleTicketsBadge count={customer.open_ticket_count} />
              )}
            </div>
            <p className="page-subtitle">
              Placed on {formatDateTime(order.created_at)} • {order.days_since_order} day(s) ago
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onQuickSearch(customer.customer_phone)}
        >
          View All Customer Orders ({customer.total_orders})
        </button>
      </div>

      {order.is_delayed && (
        <div className="alert-banner danger">
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <AlertTriangle size={18} />
            <span>
              <strong>HIGH PRIORITY — Delayed Shipment:</strong> Order {order.order_id} was shipped via{" "}
              <strong>{order.courier}</strong> ({order.days_since_order} days ago) and is still not delivered.
            </span>
          </span>
        </div>
      )}

      {/* 3 Info Cards: Customer, Order, Courier */}
      <div className="grid-3">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><User size={16} color="#2563EB" /> Customer Information</h3>
          </div>
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div>
              <div style={{ fontSize: 12, color: "#64748B" }}>Full Name</div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{customer.customer_name}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "#64748B" }}>Mobile Number</div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                <Phone size={14} color="#64748B" /> {formatPhone(customer.customer_phone)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "#64748B" }}>Delivery Pincode</div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <MapPin size={14} color="#64748B" /> <span className="mono">{customer.pincode || "—"}</span>
              </div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "#64748B" }}>Support Activity</div>
              <div style={{ display: "flex", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
                <span className="badge badge-neutral">{customer.total_orders} Total Orders</span>
                {customer.has_multiple_open_tickets ? (
                  <MultipleTicketsBadge count={customer.open_ticket_count} />
                ) : (
                  <span className="badge badge-neutral">{customer.open_ticket_count} Open Ticket(s)</span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Package size={16} color="#2563EB" /> Order Information</h3>
          </div>
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div>
              <div style={{ fontSize: 12, color: "#64748B" }}>Order ID</div>
              <div className="mono" style={{ fontWeight: 700, fontSize: 15 }}>{order.order_id}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "#64748B" }}>Items Ordered</div>
              <div style={{ fontWeight: 500 }}>{order.items}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "#64748B" }}>Order Total</div>
              <div style={{ fontWeight: 700, fontSize: 18 }}>{formatINR(order.total)}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "#64748B" }}>Order Status</div>
              <div style={{ marginTop: 4 }}><OrderStatusBadge status={order.status} /></div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Truck size={16} color="#2563EB" /> Courier & Tracking</h3>
          </div>
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div>
              <div style={{ fontSize: 12, color: "#64748B" }}>Courier Partner</div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{order.courier}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "#64748B" }}>AWB / Tracking Number</div>
              <div className="mono" style={{ fontWeight: 700, fontSize: 15 }}>{order.awb || "Pending"}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "#64748B" }}>Elapsed Time</div>
              <div>{order.age_days} days since order creation</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "#64748B" }}>SLA Check (&gt;7 days shipped)</div>
              <div style={{ marginTop: 4 }}>
                {order.is_delayed ? (
                  <DelayedBadge days={order.days_since_order} />
                ) : (
                  <span className="badge badge-delivered">Within SLA</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Suggested Reply Section */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Suggested Reply Section</h3>
          <span style={{ fontSize: 12.5, color: "#64748B" }}>
            Drafted for order {order.order_id} ({order.status})
          </span>
        </div>
        <div className="card-body">
          <SuggestedReplyBox
            initialSuggestion={suggested_reply}
            orderId={order.order_id}
            title={`Suggested Customer Reply — ${order.order_id}`}
          />
        </div>
      </div>

      {/* Related Support Tickets */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Related Support Tickets ({related_tickets.length})</h3>
        </div>
        <div className="card-body">
          {related_tickets.length === 0 ? (
            <div className="empty-state" style={{ padding: "24px 12px" }}>
              <div>No support tickets linked to {formatPhone(customer.customer_phone)}.</div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {related_tickets.map((t) => (
                <div
                  key={t.ticket_id}
                  style={{
                    border: "1px solid #E2E8F0",
                    borderRadius: 10,
                    padding: 14,
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span className="mono" style={{ fontWeight: 700 }}>{t.ticket_id}</span>
                      <ChannelBadge channel={t.channel} />
                      <TicketStatusBadge status={t.status} />
                    </div>
                    <span style={{ fontSize: 12, color: "#64748B" }}>{formatDateTime(t.created_at)}</span>
                  </div>
                  <div>{t.message}</div>
                  {t.status === "open" && t.suggested_reply && (
                    <SuggestedReplyBox
                      initialSuggestion={t.suggested_reply}
                      ticketId={t.ticket_id}
                      orderId={order.order_id}
                      title={`Ticket ${t.ticket_id} Suggested Reply`}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Other Orders for Customer */}
      {customer_orders.length > 1 && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Customer Order History ({customer_orders.length})</h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Items</th>
                  <th>Courier / AWB</th>
                  <th>Date</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {customer_orders.map((co) => (
                  <tr key={co.order_id} style={co.order_id === order.order_id ? { background: "#EFF6FF" } : undefined}>
                    <td>
                      <button type="button" className="link-btn mono" onClick={() => onOpenOrder(co.order_id)}>
                        {co.order_id}
                      </button>
                    </td>
                    <td>{co.items}</td>
                    <td>
                      {co.courier} • <span className="mono">{co.awb}</span>
                    </td>
                    <td>{formatDateTime(co.created_at)}</td>
                    <td style={{ fontWeight: 600 }}>{formatINR(co.total)}</td>
                    <td><OrderStatusBadge status={co.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
