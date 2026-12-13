import React, { useEffect, useState } from "react";
import { BarChart3, Clock } from "lucide-react";
import { api } from "../api";
import { ChannelBadge, OrderStatusBadge, TicketStatusBadge } from "../components/StatusBadge";
import { formatINR } from "../utils/formatters";

export function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAnalytics()
      .then((analyticsRes) => {
        if (active) setData(analyticsRes);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="card loading-box">
        <Clock size={18} className="spin" /> Computing analytics from dataset...
      </div>
    );
  }

  if (error || !data) {
    return <div className="alert-banner danger">{error || "Analytics unavailable."}</div>;
  }

  const totalOrders = Math.max(data.stats.total_orders, 1);
  const totalTickets = Math.max(data.stats.total_tickets, 1);

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-title">Operations Analytics</h2>
          <p className="page-subtitle">
            Live courier, channel, and order/ticket distributions computed directly from the dataset.
          </p>
        </div>
      </div>

      {/* Courier Performance Table */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><BarChart3 size={17} color="#2563EB" /> Courier Performance Breakdown</h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Courier</th>
                <th>Total Orders</th>
                <th>Packed</th>
                <th>Shipped</th>
                <th>Delivered</th>
                <th>Returned</th>
                <th>Delayed (&gt;7d)</th>
                <th>Avg Order Value</th>
              </tr>
            </thead>
            <tbody>
              {data.courier_breakdown.map((c) => (
                <tr key={c.courier}>
                  <td style={{ fontWeight: 700 }}>{c.courier || "Unassigned"}</td>
                  <td>{c.total_orders}</td>
                  <td>{c.packed}</td>
                  <td>{c.shipped}</td>
                  <td style={{ color: "#16A34A", fontWeight: 600 }}>{c.delivered}</td>
                  <td style={{ color: "#DC2626" }}>{c.returned}</td>
                  <td>
                    <span className={`badge ${c.delayed > 0 ? "badge-danger" : "badge-delivered"}`}>
                      {c.delayed}
                    </span>
                  </td>
                  <td style={{ fontWeight: 600 }}>{formatINR(c.avg_order_value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid-2">
        {/* Channel Breakdown */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Support Channel Volume</h3>
          </div>
          <div className="card-body dist-list">
            {data.channel_breakdown.map((ch) => {
              const pct = Math.round((ch.total / totalTickets) * 100);
              return (
                <div key={ch.channel} className="dist-row">
                  <div className="dist-meta">
                    <ChannelBadge channel={ch.channel} />
                    <span>
                      <strong>{ch.total}</strong> ({pct}%) • {ch.open_count} open / {ch.closed_count} closed
                    </span>
                  </div>
                  <div className="dist-track">
                    <div className="dist-fill" style={{ width: `${pct}%`, background: "#2563EB" }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Status Mix */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Order &amp; Ticket Mix</h3>
          </div>
          <div className="card-body dist-list">
            {data.order_status_distribution.map((s) => {
              const pct = Math.round((s.count / totalOrders) * 100);
              return (
                <div key={s.status} className="dist-row">
                  <div className="dist-meta">
                    <OrderStatusBadge status={s.status} />
                    <span style={{ fontWeight: 600 }}>{s.count} ({pct}%)</span>
                  </div>
                  <div className="dist-track">
                    <div className="dist-fill" style={{ width: `${pct}%`, background: "#16A34A" }} />
                  </div>
                </div>
              );
            })}
            <hr style={{ border: "none", borderTop: "1px solid #E2E8F0", margin: "4px 0" }} />
            {data.ticket_status_distribution.map((s) => {
              const pct = Math.round((s.count / totalTickets) * 100);
              return (
                <div key={s.status} className="dist-row">
                  <div className="dist-meta">
                    <TicketStatusBadge status={s.status} />
                    <span style={{ fontWeight: 600 }}>{s.count} ({pct}%)</span>
                  </div>
                  <div className="dist-track">
                    <div className="dist-fill" style={{ width: `${pct}%`, background: "#F59E0B" }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
