import React, { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { Navbar } from "./components/Navbar";
import { Sidebar } from "./components/Sidebar";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { CustomersPage } from "./pages/CustomersPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DelayedOrdersPage } from "./pages/DelayedOrdersPage";
import { OrderDetailsPage } from "./pages/OrderDetailsPage";
import { OrderSearchPage } from "./pages/OrderSearchPage";
import { SupportTicketsPage } from "./pages/SupportTicketsPage";

export function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [previousPage, setPreviousPage] = useState("dashboard");
  const [searchQuery, setSearchQuery] = useState("");
  const [ticketInitialStatus, setTicketInitialStatus] = useState("open");
  const [customersMultipleOpenOnly, setCustomersMultipleOpenOnly] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboardData, setDashboardData] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState(null);

  const fetchDashboard = useCallback(async () => {
    setDashboardLoading(true);
    setDashboardError(null);
    try {
      const data = await api.getDashboard();
      setDashboardData(data);
    } catch (err) {
      setDashboardError(err.message || "Failed to connect to backend API.");
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleNavigate = (page, options = {}) => {
    if (page === "tickets" && options.status) {
      setTicketInitialStatus(options.status);
    }
    if (page === "customers") {
      setCustomersMultipleOpenOnly(Boolean(options.multipleOpenOnly));
    }
    setActivePage(page);
  };

  const handleOpenOrder = (orderId) => {
    if (!orderId) return;
    if (activePage !== "order-details") {
      setPreviousPage(activePage);
    }
    setSelectedOrderId(orderId);
    setActivePage("order-details");
  };

  const handleGlobalSearch = (query) => {
    setSearchQuery(query);
    setActivePage("search");
  };

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage === "order-details" ? previousPage : activePage}
        onNavigate={handleNavigate}
        stats={dashboardData?.stats}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="main-area">
        <Navbar
          activePage={activePage}
          stats={dashboardData?.stats}
          onGlobalSearch={handleGlobalSearch}
          onNavigate={handleNavigate}
          onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
        />

        <main className="content">
          {activePage === "dashboard" && (
            <DashboardPage
              data={dashboardData}
              loading={dashboardLoading}
              error={dashboardError}
              onNavigate={handleNavigate}
              onOpenOrder={handleOpenOrder}
              onQuickSearch={handleGlobalSearch}
            />
          )}

          {activePage === "search" && (
            <OrderSearchPage
              initialQuery={searchQuery}
              onOpenOrder={handleOpenOrder}
              onDataChanged={fetchDashboard}
            />
          )}

          {activePage === "order-details" && selectedOrderId && (
            <OrderDetailsPage
              orderId={selectedOrderId}
              onBack={() => setActivePage(previousPage || "dashboard")}
              onOpenOrder={handleOpenOrder}
              onQuickSearch={handleGlobalSearch}
            />
          )}

          {activePage === "tickets" && (
            <SupportTicketsPage
              initialStatus={ticketInitialStatus}
              onOpenOrder={handleOpenOrder}
              onQuickSearch={handleGlobalSearch}
              onDataChanged={fetchDashboard}
            />
          )}

          {activePage === "delayed" && (
            <DelayedOrdersPage
              onOpenOrder={handleOpenOrder}
              onQuickSearch={handleGlobalSearch}
            />
          )}

          {activePage === "customers" && (
            <CustomersPage
              initialMultipleOpenOnly={customersMultipleOpenOnly}
              onOpenOrder={handleOpenOrder}
              onQuickSearch={handleGlobalSearch}
            />
          )}

          {activePage === "analytics" && <AnalyticsPage />}
        </main>
      </div>
    </div>
  );
}

export default App;
