import React, { useState } from "react";
import { apiRequest } from "../api";

export default function AuthView({ portalMode, onAuthSuccess, onSwitchPortal }) {
  const [userTab, setUserTab] = useState("login"); // login | register | forgot | reset
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [feedback, setFeedback] = useState({ text: "", error: false });
  const [devInboxMsg, setDevInboxMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const isAdminPortal = portalMode === "admin";

  function clearFeedback() {
    setFeedback({ text: "", error: false });
  }

  async function handleLogin(e) {
    e.preventDefault();
    clearFeedback();
    setBusy(true);
    try {
      const endpoint = isAdminPortal ? "/api/auth/admin/login" : "/api/auth/login";
      const data = await apiRequest(endpoint, {
        method: "POST",
        body: { email, password },
      });
      onAuthSuccess(data.token, data.user);
    } catch (err) {
      setFeedback({ text: err.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    clearFeedback();
    setBusy(true);
    try {
      const data = await apiRequest("/api/auth/register", {
        method: "POST",
        body: { name, email, password },
      });
      setFeedback({ text: data.message, error: false });
      setDevInboxMsg({
        subject: "Verify your Pie Pulse Pizza account",
        token: data.verificationToken,
        type: "verify",
      });
    } catch (err) {
      setFeedback({ text: err.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyEmail(token) {
    clearFeedback();
    setBusy(true);
    try {
      const data = await apiRequest("/api/auth/verify-email", {
        method: "POST",
        body: { token },
      });
      setFeedback({ text: data.message, error: false });
      setDevInboxMsg(null);
      setUserTab("login");
    } catch (err) {
      setFeedback({ text: err.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  async function handleForgot(e) {
    e.preventDefault();
    clearFeedback();
    setBusy(true);
    try {
      const data = await apiRequest("/api/auth/forgot-password", {
        method: "POST",
        body: { email },
      });
      setFeedback({ text: data.message, error: false });
      if (data.resetToken) {
        setTokenInput(data.resetToken);
        setDevInboxMsg({
          subject: "Reset your Pie Pulse Pizza password",
          token: data.resetToken,
          type: "reset",
        });
      }
    } catch (err) {
      setFeedback({ text: err.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    clearFeedback();
    setBusy(true);
    try {
      const data = await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: { token: tokenInput, newPassword },
      });
      setFeedback({ text: data.message, error: false });
      setDevInboxMsg(null);
      setUserTab("login");
    } catch (err) {
      setFeedback({ text: err.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container auth-grid">
      <section className="panel">
        <span className="eyebrow">
          {isAdminPortal ? "Restricted Admin Kitchen Portal" : "Customer Portal · JWT Authenticated"}
        </span>
        <h1>
          {isAdminPortal
            ? "Admin Inventory & Order Control"
            : "Hand-Tossed Artisan Pizza, Live to Your Door"}
        </h1>
        <p className="muted">
          {isAdminPortal
            ? "Separate administrator authentication (not accessible from customer signup). Manage base, sauce, cheese, and vegetable inventory, review node-cron low-stock alerts, and update live kitchen order statuses."
            : "Register with an authorized email ID, build your custom 4-step artisan pizza, pay via Razorpay Test Mode, and track kitchen status updates in real time."}
        </p>

        <div className="tabs-row">
          <button
            type="button"
            className={`tab-pill ${!isAdminPortal ? "is-active" : ""}`}
            onClick={() => {
              clearFeedback();
              onSwitchPortal("user");
            }}
          >
            Customer Portal
          </button>
          <button
            type="button"
            className={`tab-pill ${isAdminPortal ? "is-active" : ""}`}
            onClick={() => {
              clearFeedback();
              onSwitchPortal("admin");
            }}
          >
            Admin Login
          </button>
        </div>

        {isAdminPortal && (
          <div className="inbox-card">
            <strong style={{ fontSize: "0.86rem" }}>Demo Admin Credentials</strong>
            <span className="muted" style={{ fontSize: "0.82rem" }}>
              Email: <code>admin@piepulse.local</code> &middot; Password: <code>AdminPizza#2026</code>
            </span>
          </div>
        )}
      </section>

      <section className="panel">
        {!isAdminPortal && (
          <div className="tabs-row">
            <button
              type="button"
              className={`tab-pill ${userTab === "login" ? "is-active" : ""}`}
              onClick={() => {
                clearFeedback();
                setUserTab("login");
              }}
            >
              Login
            </button>
            <button
              type="button"
              className={`tab-pill ${userTab === "register" ? "is-active" : ""}`}
              onClick={() => {
                clearFeedback();
                setUserTab("register");
              }}
            >
              Register
            </button>
            <button
              type="button"
              className={`tab-pill ${userTab === "forgot" || userTab === "reset" ? "is-active" : ""}`}
              onClick={() => {
                clearFeedback();
                setUserTab("forgot");
              }}
            >
              Forgot Password
            </button>
          </div>
        )}

        {(isAdminPortal || userTab === "login") && (
          <form className="form-grid" onSubmit={handleLogin}>
            <h2>{isAdminPortal ? "Administrator Sign In" : "Customer Sign In"}</h2>
            <div className="field">
              <label htmlFor="auth-email">Email Address</label>
              <input
                id="auth-email"
                type="email"
                placeholder="Enter your email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {feedback.text && (
              <p className={`feedback ${feedback.error ? "is-error" : "is-success"}`}>{feedback.text}</p>
            )}
            <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
              {busy ? "Signing in..." : isAdminPortal ? "Sign In as Admin" : "Login"}
            </button>
          </form>
        )}

        {!isAdminPortal && userTab === "register" && (
          <form className="form-grid" onSubmit={handleRegister}>
            <h2>Create Customer Account</h2>
            <div className="field">
              <label htmlFor="reg-name">Full Name</label>
              <input
                id="reg-name"
                type="text"
                placeholder="Enter your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="reg-email">Original Email Address</label>
              <input
                id="reg-email"
                type="email"
                placeholder="e.g. yourname@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="reg-pw">Password (8+ chars, 1+ number)</label>
              <input
                id="reg-pw"
                type="password"
                placeholder="Create a strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {feedback.text && (
              <p className={`feedback ${feedback.error ? "is-error" : "is-success"}`}>{feedback.text}</p>
            )}
            <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
              {busy ? "Creating account..." : "Register & Send Verification"}
            </button>
          </form>
        )}

        {!isAdminPortal && userTab === "forgot" && (
          <form className="form-grid" onSubmit={handleForgot}>
            <h2>Forgot Password</h2>
            <div className="field">
              <label htmlFor="forgot-email">Registered Email</label>
              <input
                id="forgot-email"
                type="email"
                placeholder="Enter your registered email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            {feedback.text && (
              <p className={`feedback ${feedback.error ? "is-error" : "is-success"}`}>{feedback.text}</p>
            )}
            <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
              Send Password Reset Link
            </button>
          </form>
        )}

        {!isAdminPortal && userTab === "reset" && (
          <form className="form-grid" onSubmit={handleReset}>
            <h2>Set New Password</h2>
            <div className="field">
              <label htmlFor="reset-token">Reset Token</label>
              <input
                id="reset-token"
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="reset-newpw">New Password</label>
              <input
                id="reset-newpw"
                type="password"
                placeholder="8+ chars & 1+ number"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            {feedback.text && (
              <p className={`feedback ${feedback.error ? "is-error" : "is-success"}`}>{feedback.text}</p>
            )}
            <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
              Update Password
            </button>
          </form>
        )}

        {devInboxMsg && (
          <div className="inbox-card">
            <span className="eyebrow">Email Outbox Preview (Nodemailer)</span>
            <strong>{devInboxMsg.subject}</strong>
            {devInboxMsg.type === "verify" ? (
              <button
                type="button"
                className="btn btn-basil btn-sm"
                onClick={() => handleVerifyEmail(devInboxMsg.token)}
                disabled={busy}
              >
                Click to Verify Email Now
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setUserTab("reset")}
              >
                Open Reset Password Form
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
