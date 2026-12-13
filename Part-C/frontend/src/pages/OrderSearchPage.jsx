import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Clock,
  MapPin,
  Package,
  Phone,
  Search,
  User,
  Zap,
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

const SAMPLE_QUERIES = [
  { label: "Phone: 9876500011 (Asha R)", query: "9876500011", type: "phone" },
  { label: "Order ID: DB10232 (Delivered)", query: "DB10232", type: "order_id" },
  { label: "AWB: DL883201 (Delhivery)", query: "DL883201", type: "awb" },
  { label: "Delayed + Multi-Open: 9811223344", query: "9811223344", type: "phone" },
  { label: "Returned: DB10234", query: "DB10234", type: "order_id" },
];

export function OrderSearchPage({ initialQuery = "", onOpenOrder, onDataChanged = null }) {
  const [query, setQuery] = useState(initialQuery);
  const [searchType, setSearchType] = useState("auto");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const runSearch = async (qValue, typeValue = searchType) => {
    const trimmed = qValue.trim();
    if (!trimmed) {
      setResult(null);
      setError("Enter a customer phone number, Order ID, or AWB number.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.search(trimmed, typeValue);
      setResult(data);
      if (data.error) {
        setError(data.error);
      }
    } catch (err) {
      setError(err.message || "Search failed.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      runSearch(initialQuery, "auto");
    }
  }, [initialQuery]);

  const handleSubmit = (e) => {
    e.preventDefault();
    runSearch(query, searchType);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-title">Smart Order Search</h2>
          <p className="page-subtitle">
            Instantly look up customers by phone number, Order ID, or courier AWB using indexed SQLite queries.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <form onSubmit={handleSubmit} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <select
              className="select"
              value={searchType}
              onChange={(e) => setSearchType(e.target.value)}
              aria-label="Search mode"
            >
              <option value="auto">Auto-detect</option>
              <option value="phone">Phone Number</option>
              <option value="order_id">Order ID</option>
              <option value="awb">AWB Number</option>
            </select>

            <div style={{ flex: 1, minWidth: 260, position: "relative" }}>
              <Search
                size={16}
                style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#64748B" }}
              />
              <input
                className="input"
                style={{ width: "100%", paddingLeft: 38 }}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. 9876543210, +91 9820112233, DB10232, or DL883201"
                aria-label="Search query input"
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Search size={15} />
              {loading ? "Searching..." : "Search Orders"}
            </button>
          </form>

          <div className="chip-row">
            <span style={{ fontSize: 12, color: "#64748B", alignSelf: "center" }}>Quick examples:</span>
            {SAMPLE_QUERIES.map((s) => (
              <button
                key={s.query}
                type="button"
                className="chip"
                onClick={() => {
                  setQuery(s.query);
                  setSearchType(s.type);
                  runSearch(s.query, s.type);
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="alert-banner warning">
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <AlertTriangle size={16} />
            {error}
          </span>
        </div>
      )}

      {loading && (
        <div className="card loading-box">
          <Clock size={18} className="spin" /> Running indexed search...
        </div>
      )}

      {!loading && result && !error && result.results.length === 0 && (
        <div className="card empty-state">
          <Package size={32} color="#94A3B8" />
          <div style={{ fontWeight: 600, color: "#0F172A" }}>No matching orders or customers found</div>
          <div style={{ maxWidth: 420 }}>
            No records matched <span className="mono">"{result.query}"</span> ({result.detected_type}). Check for typos in the Order ID, AWB, or 10-digit mobile number.
          </div>
        </div>
      )}

      {!loading && result && result.results.length > 0 && (
        <>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
            <div style={{ fontSize: 13.5, color: "#475569" }}>
              Found <strong>{result.total_customers}</strong> customer{result.total_customers === 1 ? "" : "s"} and{" "}
              <strong>{result.total_orders}</strong> order{result.total_orders === 1 ? "" : "s"} (newest first)
            </div>
            <span className="badge badge-neutral">
              <Zap size={12} color="#16A34A" />
              Indexed lookup ({result.detected_type}) • {result.query_time_ms} ms
            </span>
          </div>

          {result.results.map(({ customer, latest_order, orders, tickets }) => (
            <div key={customer.customer_phone} className="card" style={{ overflow: "hidden" }}>
              {/* Customer Header */}
              <div
                className="card-header"
                style={{ background: "#F8FAFC", flexWrap: "wrap", gap: 12 }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      background: "#EFF6FF",
                      color: "#2563EB",
                      display: "grid",
                      placeItems: "center",
                    }}
                  >
                    <User size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 700 }}>{customer.customer_name}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 12.5, color: "#64748B", flexWrap: "wrap" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                        <Phone size={12} /> {formatPhone(customer.customer_phone)}
                      </span>
                      {customer.pincode && (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <MapPin size={12} /> PIN {customer.pincode}
                        </span>
                      )}
                      <span>{customer.total_orders} orders • {formatINR(customer.total_spent)} lifetime</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  {customer.has_delayed_shipment && (
                    <span className="badge badge-danger">
                      <AlertTriangle size={12} />
                      Delayed Shipment Alert
                    </span>
                  )}
                  {customer.has_multiple_open_tickets && (
                    <MultipleTicketsBadge count={customer.open_ticket_count} />
                  )}
                  {latest_order && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onOpenOrder(latest_order.order_id)}
                    >
                      Open Latest Order ({latest_order.order_id})
                    </button>
                  )}
                </div>
              </div>

              {/* Orders List (Newest First) */}
              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div>
                  <h4 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 600 }}>
                    Orders ({orders.length}) — Newest First
                  </h4>
                  <div className="table-wrap" style={{ border: "1px solid #E2E8F0", borderRadius: 8 }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Order ID</th>
                          <th>Items</th>
                          <th>Courier & AWB</th>
                          <th>Created</th>
                          <th>Total</th>
                          <th>Status & Alerts</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orders.map((o, idx) => (
                          <tr key={o.order_id} style={idx === 0 ? { background: "#F8FAFF" } : undefined}>
                            <td>
                              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <button
                                  type="button"
                                  className="link-btn mono"
                                  onClick={() => onOpenOrder(o.order_id)}
                                >
                                  {o.order_id}
                                </button>
                                {idx === 0 && (
                                  <span className="badge badge-shipped" style={{ fontSize: 10 }}>
                                    Latest
                                  </span>
                                )}
                              </div>
                            </td>
                            <td style={{ maxWidth: 280 }}>{o.items}</td>
                            <td>
                              <div>{o.courier || "Unassigned"}</div>
                              <div className="mono" style={{ fontSize: 11.5, color: "#64748B" }}>{o.awb || "Awaiting dispatch"}</div>
                            </td>
                            <td>{formatDateTime(o.created_at)}</td>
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

                {/* Related Support Tickets & Suggested Replies */}
                <div>
                  <h4 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 600 }}>
                    Related Support Tickets ({tickets.length})
                  </h4>
                  {tickets.length === 0 ? (
                    <div style={{ fontSize: 13, color: "#64748B", padding: "10px 0" }}>
                      No support tickets filed for this customer.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                      {tickets.map((t) => (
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
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              <span className="mono" style={{ fontWeight: 700 }}>{t.ticket_id}</span>
                              <ChannelBadge channel={t.channel} />
                              <TicketStatusBadge status={t.status} />
                              {t.multiple_open_tickets && t.status === "open" && (
                                <MultipleTicketsBadge count={t.open_ticket_count} />
                              )}
                            </div>
                            <span style={{ fontSize: 12, color: "#64748B" }}>
                              {formatDateTime(t.created_at)}
                            </span>
                          </div>
                          <div style={{ fontSize: 13.5, color: "#0F172A" }}>{t.message}</div>
                          {t.status === "open" && t.suggested_reply && (
                            <SuggestedReplyBox
                              initialSuggestion={t.suggested_reply}
                              initialNote={t.agent_note || ""}
                              ticketId={t.ticket_id}
                              orderId={latest_order?.order_id}
                              title="Suggested Reply (Auto-generated from latest order)"
                              onTicketUpdated={() => {
                                runSearch(query, searchType);
                                if (onDataChanged) onDataChanged();
                              }}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </>
      )}
    </>
  );
}
