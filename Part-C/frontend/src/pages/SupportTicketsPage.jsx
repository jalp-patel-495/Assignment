import React, { useCallback, useEffect, useState } from "react";
import { Clock, Download, MessageSquareText, Plus, RotateCcw, Search, X } from "lucide-react";
import { api } from "../api";
import {
  ChannelBadge,
  DelayedBadge,
  MultipleTicketsBadge,
  OrderStatusBadge,
  TicketStatusBadge,
} from "../components/StatusBadge";
import { SuggestedReplyBox } from "../components/SuggestedReplyBox";
import { formatDateTime, formatPhone } from "../utils/formatters";

export function SupportTicketsPage({
  initialStatus = "open",
  onOpenOrder,
  onQuickSearch,
  onDataChanged = null,
}) {
  const [status, setStatus] = useState(initialStatus);
  const [channel, setChannel] = useState("all");
  const [multipleOpenOnly, setMultipleOpenOnly] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ total: 0, items: [], page: 1, page_size: 15 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // New Ticket form state
  const [showNewForm, setShowNewForm] = useState(false);
  const [newPhone, setNewPhone] = useState("");
  const [newChannel, setNewChannel] = useState("WhatsApp");
  const [newMessage, setNewMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(null);

  useEffect(() => {
    setStatus(initialStatus);
    setPage(1);
  }, [initialStatus]);

  const loadTickets = useCallback(() => {
    setLoading(true);
    setError(null);
    return api
      .getTickets({
        status,
        channel,
        multiple_open_only: multipleOpenOnly,
        q: searchInput.trim(),
        page,
        page_size: 15,
      })
      .then((res) => setData(res))
      .catch((err) => setError(err.message || "Failed to load tickets."))
      .finally(() => setLoading(false));
  }, [status, channel, multipleOpenOnly, searchInput, page]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      await api.createTicket({
        customer_phone: newPhone,
        channel: newChannel,
        message: newMessage,
      });
      setNewPhone("");
      setNewMessage("");
      setShowNewForm(false);
      setStatus("open");
      setPage(1);
      await loadTickets();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setCreateError(err.message || "Could not create ticket.");
    } finally {
      setCreating(false);
    }
  };

  const handleReopen = async (ticketId) => {
    try {
      await api.updateTicket(ticketId, { status: "open" });
      await loadTickets();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setError(err.message || "Could not reopen ticket.");
    }
  };

  const handleTicketUpdated = () => {
    loadTickets();
    if (onDataChanged) onDataChanged();
  };

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / 15));

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-title">Support Tickets &amp; Suggested Replies</h2>
          <p className="page-subtitle">
            Every open ticket links the customer's latest order, generates an editable reply, and supports draft saving &amp; resolution.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a
            href={api.getTicketsExportUrl({ status, channel })}
            className="btn btn-secondary"
            download="support_tickets.csv"
            style={{ textDecoration: "none" }}
          >
            <Download size={15} />
            Export CSV
          </a>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowNewForm((prev) => !prev)}
          >
            {showNewForm ? <X size={15} /> : <Plus size={15} />}
            {showNewForm ? "Cancel" : "Log New Ticket"}
          </button>
        </div>
      </div>

      {showNewForm && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Log Inbound Support Ticket</h3>
          </div>
          <form className="card-body" onSubmit={handleCreateTicket} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <input
                className="input"
                style={{ flex: 1, minWidth: 200 }}
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Customer phone (e.g. 9876500011)"
                required
              />
              <select
                className="select"
                value={newChannel}
                onChange={(e) => setNewChannel(e.target.value)}
              >
                <option value="WhatsApp">WhatsApp</option>
                <option value="Email">Email</option>
                <option value="Phone">Phone</option>
              </select>
            </div>
            <textarea
              className="textarea"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Customer message (e.g. Where is my order?)"
              rows={2}
              required
            />
            {createError && <div style={{ color: "#DC2626", fontSize: 13 }}>{createError}</div>}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="submit" className="btn btn-primary" disabled={creating}>
                {creating ? "Creating..." : "Create Open Ticket"}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-body filter-bar">
          <div className="filter-group">
            <div className="tab-pills" role="tablist" aria-label="Ticket status filter">
              {[
                { id: "open", label: "Open" },
                { id: "closed", label: "Closed" },
                { id: "all", label: "All Tickets" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`tab-pill ${status === t.id ? "active" : ""}`}
                  onClick={() => {
                    setStatus(t.id);
                    setPage(1);
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <select
              className="select"
              value={channel}
              onChange={(e) => {
                setChannel(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by channel"
            >
              <option value="all">All Channels</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Email">Email</option>
              <option value="Phone">Phone</option>
            </select>

            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={multipleOpenOnly}
                onChange={(e) => {
                  setMultipleOpenOnly(e.target.checked);
                  setPage(1);
                }}
              />
              Multiple open tickets only
            </label>
          </div>

          <div style={{ position: "relative", minWidth: 240 }}>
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
              placeholder="Filter ticket ID, phone, message..."
              aria-label="Filter tickets"
            />
          </div>
        </div>
      </div>

      {error && <div className="alert-banner danger">{error}</div>}

      {loading ? (
        <div className="card loading-box">
          <Clock size={18} className="spin" /> Loading tickets...
        </div>
      ) : data.items.length === 0 ? (
        <div className="card empty-state">
          <MessageSquareText size={32} color="#94A3B8" />
          <div style={{ fontWeight: 600, color: "#0F172A" }}>No tickets match these filters</div>
          <div>Try switching ticket status or clearing your search filter.</div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {data.items.map((t) => (
            <div key={t.ticket_id} className="card">
              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className="mono" style={{ fontWeight: 700, fontSize: 14.5 }}>{t.ticket_id}</span>
                    <ChannelBadge channel={t.channel} />
                    <TicketStatusBadge status={t.status} />
                    <span style={{ fontWeight: 600 }}>{t.customer_name}</span>
                    <button
                      type="button"
                      className="link-btn"
                      style={{ fontSize: 13 }}
                      onClick={() => onQuickSearch(t.customer_phone)}
                    >
                      {formatPhone(t.customer_phone)}
                    </button>
                    {t.multiple_open_tickets && (
                      <MultipleTicketsBadge count={t.open_ticket_count} />
                    )}
                    {t.has_delayed_shipment && t.latest_order && (
                      <DelayedBadge days={t.latest_order.days_since_order} />
                    )}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    {t.latest_order && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => onOpenOrder(t.latest_order.order_id)}
                      >
                        Latest: <span className="mono">{t.latest_order.order_id}</span>
                        <OrderStatusBadge status={t.latest_order.status} />
                      </button>
                    )}
                    {t.status === "closed" && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleReopen(t.ticket_id)}
                      >
                        <RotateCcw size={13} />
                        Reopen
                      </button>
                    )}
                    <span style={{ fontSize: 12, color: "#64748B" }}>{formatDateTime(t.created_at)}</span>
                  </div>
                </div>

                <div
                  style={{
                    background: "#F8FAFC",
                    border: "1px solid #E2E8F0",
                    borderRadius: 8,
                    padding: "10px 14px",
                    fontSize: 13.5,
                  }}
                >
                  {t.message}
                  {t.agent_note && (
                    <div style={{ marginTop: 6, fontSize: 12, color: "#475569" }}>
                      <strong>Agent Note:</strong> {t.agent_note}
                    </div>
                  )}
                </div>

                {t.status === "open" && t.suggested_reply && (
                  <SuggestedReplyBox
                    initialSuggestion={t.suggested_reply}
                    initialNote={t.agent_note || ""}
                    ticketId={t.ticket_id}
                    orderId={t.latest_order?.order_id}
                    title={`Suggested Reply for ${t.ticket_id}`}
                    onTicketUpdated={handleTicketUpdated}
                  />
                )}
              </div>
            </div>
          ))}

          <div className="card">
            <div className="pagination">
              <span>
                Showing {(page - 1) * 15 + 1}–{Math.min(page * 15, data.total)} of {data.total} tickets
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
          </div>
        </div>
      )}
    </>
  );
}
