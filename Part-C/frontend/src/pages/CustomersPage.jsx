import React, { useEffect, useState } from "react";
import { AlertTriangle, Clock, Search, Users } from "lucide-react";
import { api } from "../api";
import { MultipleTicketsBadge, OrderStatusBadge } from "../components/StatusBadge";
import { formatINR, formatPhone } from "../utils/formatters";

export function CustomersPage({ initialMultipleOpenOnly = false, onOpenOrder, onQuickSearch }) {
  const [multipleOpenOnly, setMultipleOpenOnly] = useState(initialMultipleOpenOnly);
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ total: 0, items: [], page: 1, page_size: 25 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setMultipleOpenOnly(initialMultipleOpenOnly);
    setPage(1);
  }, [initialMultipleOpenOnly]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getCustomers({
        multiple_open_only: multipleOpenOnly,
        q: searchInput.trim(),
        page,
        page_size: 25,
      })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load customers.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [multipleOpenOnly, searchInput, page]);

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / 25));

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-title">Customers Directory</h2>
          <p className="page-subtitle">
            Customers with multiple open support tickets are automatically surfaced and prioritized at the top.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="card-body filter-bar">
          <div className="filter-group">
            <div className="tab-pills">
              <button
                type="button"
                className={`tab-pill ${!multipleOpenOnly ? "active" : ""}`}
                onClick={() => {
                  setMultipleOpenOnly(false);
                  setPage(1);
                }}
              >
                All Customers
              </button>
              <button
                type="button"
                className={`tab-pill ${multipleOpenOnly ? "active" : ""}`}
                onClick={() => {
                  setMultipleOpenOnly(true);
                  setPage(1);
                }}
              >
                Multiple Open Tickets (&gt;1)
              </button>
            </div>
          </div>

          <div style={{ position: "relative", minWidth: 250 }}>
            <Search
              size={15}
              style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "#64748B" }}
            />
            <input
              className="input"
              style={{ paddingLeft: 34, width: "100%" }}
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, phone, pincode..."
              aria-label="Search customers"
            />
          </div>
        </div>
      </div>

      {error && <div className="alert-banner danger">{error}</div>}

      <div className="card">
        {loading ? (
          <div className="loading-box">
            <Clock size={18} className="spin" /> Loading customer profiles...
          </div>
        ) : data.items.length === 0 ? (
          <div className="empty-state">
            <Users size={32} color="#94A3B8" />
            <div style={{ fontWeight: 600, color: "#0F172A" }}>No customers match this filter</div>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Pincode</th>
                    <th>Orders</th>
                    <th>Lifetime Spend</th>
                    <th>Latest Order</th>
                    <th>Support Flags</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((c) => (
                    <tr key={c.customer_phone}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{c.customer_name}</div>
                        <div style={{ fontSize: 12, color: "#64748B" }}>{formatPhone(c.customer_phone)}</div>
                      </td>
                      <td className="mono">{c.pincode}</td>
                      <td>{c.total_orders}</td>
                      <td style={{ fontWeight: 600 }}>{formatINR(c.total_spent)}</td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <button
                            type="button"
                            className="link-btn mono"
                            onClick={() => onOpenOrder(c.latest_order_id)}
                          >
                            {c.latest_order_id}
                          </button>
                          <OrderStatusBadge status={c.latest_order_status} />
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {c.has_multiple_open_tickets ? (
                            <MultipleTicketsBadge count={c.open_ticket_count} />
                          ) : (
                            <span className="badge badge-neutral">
                              {c.open_ticket_count} Open / {c.total_tickets} Total
                            </span>
                          )}
                          {c.has_delayed_shipment && (
                            <span className="badge badge-danger">
                              <AlertTriangle size={11} /> Delayed Order
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onQuickSearch(c.customer_phone)}
                        >
                          View Profile
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span>
                Showing {(page - 1) * 25 + 1}–{Math.min(page * 25, data.total)} of {data.total} customers
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <span style={{ alignSelf: "center", fontWeight: 600 }}>
                  Page {page} / {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
