import React, { useEffect, useState } from "react";
import { apiRequest } from "./api";
import AuthView from "./components/AuthView.jsx";
import UserDashboard from "./components/UserDashboard.jsx";
import AdminDashboard from "./components/AdminDashboard.jsx";

const TOKEN_KEY = "piepulse_jwt_token_v1";

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [user, setUser] = useState(null);
  const [portalMode, setPortalMode] = useState("user");
  const [sseConnected, setSseConnected] = useState(false);
  const [sseEvent, setSseEvent] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  useEffect(() => {
    if (!token) {
      setLoadingAuth(false);
      return;
    }

    apiRequest("/api/auth/me", { token })
      .then((data) => {
        setUser(data.user);
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        setToken("");
        setUser(null);
      })
      .finally(() => setLoadingAuth(false));
  }, [token]);

  useEffect(() => {
    if (!token || !user) {
      setSseConnected(false);
      return undefined;
    }

    const es = new EventSource(`/api/orders/stream?token=${encodeURIComponent(token)}`);
    es.addEventListener("connected", () => setSseConnected(true));
    es.addEventListener("order_created", (e) => {
      setSseEvent({ type: "order_created", payload: JSON.parse(e.data), ts: Date.now() });
    });
    es.addEventListener("order_status_updated", (e) => {
      setSseEvent({ type: "order_status_updated", payload: JSON.parse(e.data), ts: Date.now() });
    });
    es.addEventListener("inventory_updated", (e) => {
      setSseEvent({ type: "inventory_updated", payload: JSON.parse(e.data), ts: Date.now() });
    });
    es.addEventListener("low_stock_alert", (e) => {
      setSseEvent({ type: "low_stock_alert", payload: JSON.parse(e.data), ts: Date.now() });
    });
    es.onerror = () => setSseConnected(false);

    return () => {
      es.close();
      setSseConnected(false);
    };
  }, [token, user]);

  function handleAuthSuccess(newToken, loggedInUser) {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(loggedInUser);
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken("");
    setUser(null);
  }

  return (
    <div>
      <header className="topbar">
        <div className="container topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">&#127829;</span>
            <span className="brand-text">
              Pie <span className="brand-pulse">Pulse</span> Pizza
            </span>
          </div>

          <div className="nav-right">
            {user && (
              <>
                <span className="status-pill">
                  <span className="dot" />
                  {sseConnected ? "Live SSE Connected" : "Syncing"}
                </span>
                <span className="muted" style={{ fontSize: "0.85rem" }}>
                  {user.name} ({user.role.toUpperCase()})
                </span>
                <button type="button" className="btn btn-danger btn-sm" onClick={handleLogout}>
                  Logout
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {loadingAuth ? (
        <div className="container" style={{ paddingBlock: "4rem", textAlign: "center" }}>
          <p className="muted">Restoring authenticated session...</p>
        </div>
      ) : !user ? (
        <AuthView
          portalMode={portalMode}
          onAuthSuccess={handleAuthSuccess}
          onSwitchPortal={setPortalMode}
        />
      ) : user.role === "admin" ? (
        <AdminDashboard token={token} sseEvent={sseEvent} />
      ) : (
        <UserDashboard token={token} user={user} sseEvent={sseEvent} />
      )}
    </div>
  );
}
