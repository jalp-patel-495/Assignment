import React, { useState } from "react";
import { AlertTriangle, Bell, Menu, Search, Users } from "lucide-react";

const PAGE_TITLES = {
  dashboard: "Support Dashboard",
  search: "Smart Order Search",
  tickets: "Support Tickets",
  delayed: "Delayed Shipments",
  customers: "Customers",
  analytics: "Operations Analytics",
  "order-details": "Order Details",
};

export function Navbar({
  activePage,
  stats,
  onGlobalSearch,
  onNavigate,
  onToggleMobileMenu,
}) {
  const [query, setQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);

  const delayedCount = stats?.delayed_shipments || 0;
  const multiOpenCount = stats?.multiple_open_customers || 0;
  const totalAlerts = delayedCount + multiOpenCount;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    onGlobalSearch(query.trim());
  };

  return (
    <header className="navbar">
      <div className="navbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          aria-label="Toggle navigation menu"
          onClick={onToggleMobileMenu}
        >
          <Menu size={18} />
        </button>
        <h1 className="navbar-page-title">
          {PAGE_TITLES[activePage] || "Order Support Dashboard"}
        </h1>
      </div>

      <form className="navbar-search" onSubmit={handleSubmit}>
        <Search size={15} className="navbar-search-icon" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search phone, Order ID (DB10232), or AWB (DL883201)..."
          aria-label="Global order search"
        />
        <button type="submit" className="navbar-search-btn">
          Search
        </button>
      </form>

      <div className="navbar-right">
        <button
          type="button"
          className="icon-btn"
          aria-label="Priority alerts notifications"
          onClick={() => setNotifOpen((prev) => !prev)}
        >
          <Bell size={17} />
          {totalAlerts > 0 && (
            <span className="notif-dot">{totalAlerts > 99 ? "99+" : totalAlerts}</span>
          )}
        </button>

        {notifOpen && (
          <div className="notif-popover" role="dialog" aria-label="Priority alerts">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <strong style={{ fontSize: 13.5 }}>Active Priority Alerts</strong>
              <button
                type="button"
                className="link-btn"
                style={{ fontSize: 12 }}
                onClick={() => setNotifOpen(false)}
              >
                Close
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <button
                type="button"
                className="alert-banner danger"
                style={{ cursor: "pointer", width: "100%", textAlign: "left" }}
                onClick={() => {
                  setNotifOpen(false);
                  onNavigate("delayed");
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <AlertTriangle size={16} />
                  <span>
                    <strong>{delayedCount}</strong> Delayed Shipments (&gt;7 days)
                  </span>
                </span>
                <span style={{ fontWeight: 700, fontSize: 12 }}>View →</span>
              </button>
              <button
                type="button"
                className="alert-banner warning"
                style={{ cursor: "pointer", width: "100%", textAlign: "left" }}
                onClick={() => {
                  setNotifOpen(false);
                  onNavigate("customers", { multipleOpenOnly: true });
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Users size={16} />
                  <span>
                    <strong>{multiOpenCount}</strong> Customers w/ Multiple Open Tickets
                  </span>
                </span>
                <span style={{ fontWeight: 700, fontSize: 12 }}>View →</span>
              </button>
            </div>
          </div>
        )}

        <div className="agent-pill">
          <div className="agent-avatar">SA</div>
          <div className="agent-meta">
            <div className="agent-name">Support Desk</div>
            <div className="agent-role">Senior Agent</div>
          </div>
        </div>
      </div>
    </header>
  );
}
