import React, { useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "../api";

const ORDER_STATUSES = ["Order Received", "In Kitchen", "Sent to Delivery"];
const INV_TABS = [
  { id: "all", label: "All Items" },
  { id: "low", label: "Low Stock Only" },
  { id: "base", label: "Bases" },
  { id: "sauce", label: "Sauces" },
  { id: "cheese", label: "Cheeses" },
  { id: "vegetable", label: "Vegetables" },
];

export default function AdminDashboard({ token, sseEvent }) {
  const [inventory, setInventory] = useState([]);
  const [invCategory, setInvCategory] = useState("all");
  const [threshold, setThreshold] = useState(20);
  const [orders, setOrders] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [stockDrafts, setStockDrafts] = useState({});
  const [toastMsg, setToastMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const toastTimerRef = useRef(null);

  function showToast(msg) {
    setToastMsg(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(""), 3500);
  }

  async function loadAdminData() {
    try {
      const [invData, ordData, alertData] = await Promise.all([
        apiRequest("/api/admin/inventory", { token }),
        apiRequest("/api/admin/orders", { token }),
        apiRequest("/api/admin/notifications", { token }),
      ]);
      setInventory(invData.inventory || []);
      setThreshold(invData.lowStockThreshold || 20);
      setOrders(ordData.orders || []);
      setAlerts(alertData.alerts || []);

      const drafts = {};
      (invData.inventory || []).forEach((item) => {
        drafts[item.code] = String(item.stock);
      });
      setStockDrafts(drafts);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  useEffect(() => {
    loadAdminData();
    return () => clearTimeout(toastTimerRef.current);
  }, [token]);

  useEffect(() => {
    if (!sseEvent) return;
    if (
      sseEvent.type === "order_created" ||
      sseEvent.type === "inventory_updated" ||
      sseEvent.type === "low_stock_alert"
    ) {
      loadAdminData();
    }
  }, [sseEvent]);

  const kpis = useMemo(() => {
    const revenue = orders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
    const activeKitchen = orders.filter((o) => o.status !== "Sent to Delivery").length;
    const lowStockCount = inventory.filter((i) => i.stock < threshold).length;
    return {
      totalOrders: orders.length,
      revenue,
      activeKitchen,
      lowStockCount,
    };
  }, [orders, inventory, threshold]);

  const filteredInventory = useMemo(() => {
    if (invCategory === "all") return inventory;
    if (invCategory === "low") return inventory.filter((item) => item.stock < threshold);
    return inventory.filter((item) => item.category === invCategory);
  }, [inventory, invCategory, threshold]);

  async function handleStockUpdate(code, nextStock) {
    setErrorMsg("");
    try {
      await apiRequest(`/api/admin/inventory/${code}`, {
        method: "PATCH",
        token,
        body: { stock: Number(nextStock) },
      });
      showToast(`Updated stock for ${code} to ${nextStock} units.`);
      await loadAdminData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleSaveThreshold(e) {
    e.preventDefault();
    try {
      await apiRequest("/api/admin/settings", {
        method: "PUT",
        token,
        body: { lowStockThreshold: Number(threshold) },
      });
      showToast(`Low-stock threshold saved (< ${threshold} units).`);
      await loadAdminData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleManualCronRun() {
    try {
      const res = await apiRequest("/api/admin/stock-check", { method: "POST", token });
      showToast(`Cron check complete: ${res.lowItems.length} item(s) below ${res.threshold} units.`);
      await loadAdminData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleStatusChange(orderId, status) {
    try {
      await apiRequest(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        token,
        body: { status },
      });
      showToast(`Order moved to "${status}" (live update sent to customer).`);
      await loadAdminData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  return (
    <div className="container main-workspace">
      {toastMsg && (
        <div className="floating-toast" role="status" aria-live="polite">
          &#10003; {toastMsg}
        </div>
      )}
      {errorMsg && <p className="feedback is-error">{errorMsg}</p>}

      {/* KPI Metrics Row */}
      <section className="kpi-grid" aria-label="Kitchen Performance Overview">
        <article className="kpi-card">
          <span className="muted">Total Orders</span>
          <strong>{kpis.totalOrders}</strong>
        </article>
        <article className="kpi-card">
          <span className="muted">Total Revenue</span>
          <strong style={{ color: "#f59e0b" }}>&#8377;{kpis.revenue.toLocaleString("en-IN")}</strong>
        </article>
        <article className="kpi-card">
          <span className="muted">Active Kitchen Queue</span>
          <strong style={{ color: "#38bdf8" }}>{kpis.activeKitchen}</strong>
        </article>
        <article className="kpi-card">
          <span className="muted">Low-Stock Ingredients</span>
          <strong style={{ color: kpis.lowStockCount > 0 ? "#f87171" : "#34d399" }}>
            {kpis.lowStockCount}
          </strong>
        </article>
      </section>

      {/* Order Management Panel */}
      <section className="section-card">
        <div className="section-top">
          <div>
            <span className="eyebrow">Kitchen Operations</span>
            <h2>Incoming Orders Management ({orders.length})</h2>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadAdminData}>
            Refresh Orders
          </button>
        </div>

        {orders.length === 0 ? (
          <p className="muted">No customer orders received yet.</p>
        ) : (
          <div className="orders-list">
            {orders.map((ord) => (
              <article key={ord._id} className="order-card">
                <div className="order-head">
                  <div>
                    <span className="order-code">{ord.orderNumber}</span> &middot; {ord.customerName} ({ord.customerEmail})
                    <div className="muted" style={{ fontSize: "0.84rem", marginTop: "0.2rem" }}>
                      <strong>{ord.pizzaTitle}</strong> (&times;{ord.quantity}) &middot; &#8377;{ord.totalAmount}
                    </div>
                    {ord.customization && (
                      <div className="muted" style={{ fontSize: "0.8rem" }}>
                        {ord.customization.base?.name} · {ord.customization.sauce?.name} ·{" "}
                        {ord.customization.cheese?.name}
                        {ord.customization.vegetables?.length
                          ? ` · ${ord.customization.vegetables.map((v) => v.name).join(", ")}`
                          : ""}
                      </div>
                    )}
                    <div className="muted" style={{ fontSize: "0.78rem" }}>
                      Deliver to: {ord.deliveryAddress}
                    </div>
                  </div>
                  <div className="tabs-row">
                    {ORDER_STATUSES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`btn btn-sm ${ord.status === st ? "btn-primary" : "btn-secondary"}`}
                        onClick={() => handleStatusChange(ord._id, st)}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Inventory Dashboard */}
      <section className="section-card">
        <div className="section-top">
          <div>
            <span className="eyebrow">Automated Stock Tracking</span>
            <h2>Inventory Dashboard ({filteredInventory.length})</h2>
          </div>
          <form
            onSubmit={handleSaveThreshold}
            style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}
          >
            <label htmlFor="threshold-input" className="muted" style={{ fontSize: "0.84rem" }}>
              Alert Threshold &lt;
            </label>
            <input
              id="threshold-input"
              type="number"
              min="1"
              max="500"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              style={{
                width: "72px",
                padding: "0.42rem 0.6rem",
                borderRadius: "8px",
                border: "1px solid var(--border)",
                background: "var(--bg-input)",
                color: "var(--text-main)",
              }}
            />
            <button type="submit" className="btn btn-secondary btn-sm">
              Save Threshold
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleManualCronRun}>
              Run Cron Check
            </button>
          </form>
        </div>

        <div className="tabs-row" role="group" aria-label="Filter inventory by category">
          {INV_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`tab-pill ${invCategory === t.id ? "is-active" : ""}`}
              onClick={() => setInvCategory(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="inv-grid">
          {filteredInventory.map((item) => {
            const isLow = item.stock < threshold;
            const healthPct = Math.min(100, Math.round((item.stock / Math.max(40, threshold * 2.5)) * 100));
            return (
              <article key={item.code} className={`inv-card ${isLow ? "is-low" : ""}`}>
                <div className="option-top">
                  <span>{item.name}</span>
                  <span className="pizza-badge">{item.category}</span>
                </div>
                <div className={`stock-tag ${isLow ? "is-low" : ""}`}>
                  {item.stock} units remaining {isLow ? "(LOW STOCK)" : ""}
                </div>
                <div className="stock-bar-track" aria-hidden="true">
                  <span
                    className={`stock-bar-fill ${isLow ? "is-low" : ""}`}
                    style={{ width: `${healthPct}%` }}
                  />
                </div>
                <div className="inv-controls">
                  <input
                    type="number"
                    min="0"
                    value={stockDrafts[item.code] ?? item.stock}
                    onChange={(e) =>
                      setStockDrafts((prev) => ({ ...prev, [item.code]: e.target.value }))
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleStockUpdate(item.code, stockDrafts[item.code])}
                  >
                    Update
                  </button>
                  <button
                    type="button"
                    className="btn btn-basil btn-sm"
                    onClick={() => handleStockUpdate(item.code, item.stock + 15)}
                  >
                    +15
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Automated Cron Email Notifications */}
      <section className="section-card">
        <div>
          <span className="eyebrow">node-cron + Nodemailer</span>
          <h2>Automated Low-Stock Email Alerts ({alerts.length})</h2>
        </div>

        {alerts.length === 0 ? (
          <p className="muted">All inventory items are comfortably above the threshold.</p>
        ) : (
          <div className="orders-list">
            {alerts.map((alert) => (
              <article key={alert._id} className="order-card">
                <div className="order-head">
                  <strong>{alert.subject}</strong>
                  <span className="muted" style={{ fontSize: "0.78rem" }}>
                    To: {alert.to}
                  </span>
                </div>
                <pre
                  className="muted"
                  style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: "0.86rem" }}
                >
                  {alert.previewText}
                </pre>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
