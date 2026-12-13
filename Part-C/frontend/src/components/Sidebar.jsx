import React from "react";
import {
  AlertTriangle,
  BarChart3,
  Headphones,
  LayoutDashboard,
  MessageSquareText,
  Search,
  Users,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { id: "search", label: "Order Search", Icon: Search },
  { id: "tickets", label: "Support Tickets", Icon: MessageSquareText, badgeKey: "open_tickets", badgeTone: "warning" },
  { id: "delayed", label: "Delayed Orders", Icon: AlertTriangle, badgeKey: "delayed_shipments", badgeTone: "danger" },
  { id: "customers", label: "Customers", Icon: Users, badgeKey: "multiple_open_customers", badgeTone: "warning" },
  { id: "analytics", label: "Analytics", Icon: BarChart3 },
];

export function Sidebar({ activePage, onNavigate, stats, mobileOpen, onCloseMobile }) {
  return (
    <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
      <div className="sidebar-brand">
        <div className="brand-icon">
          <Headphones size={18} />
        </div>
        <div>
          <span className="brand-title">Order Support</span>
          <span className="brand-sub">Internal Ops Console</span>
        </div>
      </div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        <div className="nav-section-label">Support Workspace</div>
        {NAV_ITEMS.map(({ id, label, Icon, badgeKey, badgeTone }) => {
          const badgeVal = badgeKey && stats ? stats[badgeKey] : null;
          return (
            <button
              key={id}
              type="button"
              className={`nav-item ${activePage === id ? "active" : ""}`}
              onClick={() => {
                onNavigate(id);
                onCloseMobile();
              }}
            >
              <span className="nav-item-left">
                <Icon size={17} />
                <span>{label}</span>
              </span>
              {badgeVal !== null && badgeVal !== undefined && badgeVal > 0 && (
                <span className={`nav-badge ${badgeTone || ""}`}>{badgeVal}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div style={{ fontWeight: 600, color: "#0F172A", marginBottom: 2 }}>
          Indexed SQLite Engine
        </div>
        <div>
          {stats ? `${stats.total_orders.toLocaleString("en-IN")} orders • ${stats.total_tickets.toLocaleString("en-IN")} tickets` : "Loading dataset..."}
        </div>
      </div>
    </aside>
  );
}
