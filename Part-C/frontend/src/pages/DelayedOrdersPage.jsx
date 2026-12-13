import React, { useEffect, useState } from "react";
import { AlertTriangle, Check, CheckCircle2, Clock, Copy, Download } from "lucide-react";
import { api } from "../api";
import { DelayedBadge, OrderStatusBadge } from "../components/StatusBadge";
import { formatDateTime, formatINR, formatPhone } from "../utils/formatters";

export function DelayedOrdersPage({ onOpenOrder, onQuickSearch }) {
  const [data, setData] = useState({ total: 0, items: [] });
  const [courierFilter, setCourierFilter] = useState("all");
  const [copiedAwb, setCopiedAwb] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getDelayedAlerts()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load delayed shipments.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered =
    courierFilter === "all"
      ? data.items
      : data.items.filter((item) => item.courier === courierFilter);

  const handleCopyAwb = async (awb) => {
    if (!awb) return;
    try {
      await navigator.clipboard?.writeText(awb);
      setCopiedAwb(awb);
      setTimeout(() => setCopiedAwb(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-title">Delayed Shipments Monitor</h2>
          <p className="page-subtitle">
            Orders with status <strong>shipped</strong> dispatched more than 7 days ago and not yet delivered.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a
            href={api.getDelayedExportUrl()}
            className="btn btn-secondary"
            download="delayed_shipments.csv"
            style={{ textDecoration: "none" }}
          >
            <Download size={15} />
            Export Delayed CSV
          </a>
          <select
            className="select"
            value={courierFilter}
            onChange={(e) => setCourierFilter(e.target.value)}
            aria-label="Filter delayed orders by courier"
          >
            <option value="all">All Couriers ({data.total})</option>
            <option value="Delhivery">Delhivery</option>
            <option value="BlueDart">BlueDart</option>
            <option value="DTDC">DTDC</option>
            <option value="Ekart">Ekart</option>
          </select>
        </div>
      </div>

      <div className="alert-banner danger">
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <AlertTriangle size={18} />
          <span>
            <strong>{filtered.length}</strong> High-Priority Delayed Shipments require proactive courier escalation.
          </span>
        </span>
      </div>

      {error && <div className="alert-banner danger">{error}</div>}

      <div className="card">
        {loading ? (
          <div className="loading-box">
            <Clock size={18} className="spin" /> Scanning shipments for SLA breaches...
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <CheckCircle2 size={32} color="#16A34A" />
            <div style={{ fontWeight: 600, color: "#0F172A" }}>No delayed shipments</div>
            <div>All shipped orders for the selected filter are within the 7-day SLA.</div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Courier &amp; AWB</th>
                  <th>Shipped Date</th>
                  <th>Total</th>
                  <th>Priority Flag</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr key={o.order_id}>
                    <td>
                      <button type="button" className="link-btn mono" onClick={() => onOpenOrder(o.order_id)}>
                        {o.order_id}
                      </button>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{o.customer_name}</div>
                      <button
                        type="button"
                        className="link-btn"
                        style={{ fontSize: 12 }}
                        onClick={() => onQuickSearch(o.customer_phone)}
                      >
                        {formatPhone(o.customer_phone)}
                      </button>
                    </td>
                    <td>
                      <div>{o.courier}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span className="mono" style={{ fontSize: 12, color: "#64748B" }}>{o.awb}</span>
                        {o.awb && (
                          <button
                            type="button"
                            className="link-btn"
                            style={{ fontSize: 11 }}
                            onClick={() => handleCopyAwb(o.awb)}
                            title="Copy AWB"
                          >
                            {copiedAwb === o.awb ? <Check size={12} color="#16A34A" /> : <Copy size={12} />}
                          </button>
                        )}
                      </div>
                    </td>
                    <td>{formatDateTime(o.created_at)}</td>
                    <td style={{ fontWeight: 600 }}>{formatINR(o.total)}</td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
                        <DelayedBadge days={o.days_since_order} />
                        <OrderStatusBadge status={o.status} />
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onOpenOrder(o.order_id)}
                      >
                        Draft Escalation Reply
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
