const API_BASE = "/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = await response.json();
      if (payload?.detail) {
        message = typeof payload.detail === "string" ? payload.detail : JSON.stringify(payload.detail);
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(message);
  }

  return response.json();
}

export const api = {
  getDashboard: () => request("/dashboard"),
  search: (q, type = "auto") =>
    request(`/search?q=${encodeURIComponent(q)}&type=${encodeURIComponent(type)}`),
  getOrders: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    return request(`/orders?${qs.toString()}`);
  },
  getOrderDetails: (orderId) => request(`/orders/${encodeURIComponent(orderId)}`),
  suggestOrderReply: (orderId, variant = 0) =>
    request(`/orders/${encodeURIComponent(orderId)}/suggest-reply`, {
      method: "POST",
      body: JSON.stringify({ variant }),
    }),
  getTickets: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    return request(`/tickets?${qs.toString()}`);
  },
  suggestTicketReply: (ticketId, variant = 0, orderId = null) =>
    request(`/tickets/${encodeURIComponent(ticketId)}/suggest-reply`, {
      method: "POST",
      body: JSON.stringify({ variant, order_id: orderId }),
    }),
  createTicket: (payload) =>
    request("/tickets", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTicket: (ticketId, payload) =>
    request(`/tickets/${encodeURIComponent(ticketId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  runBenchmark100k: () =>
    request("/benchmark/100k", {
      method: "POST",
    }),
  getDelayedExportUrl: () => `${API_BASE}/export/delayed`,
  getTicketsExportUrl: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "" && v !== "all") qs.set(k, String(v));
    });
    const str = qs.toString();
    return str ? `${API_BASE}/export/tickets?${str}` : `${API_BASE}/export/tickets`;
  },
  getDelayedAlerts: () => request("/alerts/delayed"),
  getMultipleOpenAlerts: () => request("/alerts/multiple-open"),
  getCustomers: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    return request(`/customers?${qs.toString()}`);
  },
  getAnalytics: () => request("/analytics"),
  getDbIndexes: () => request("/db/indexes"),
  reloadCsv: () => request("/admin/reload-csv", { method: "POST" }),
};
