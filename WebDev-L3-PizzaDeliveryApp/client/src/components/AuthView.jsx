import React, { useState } from "react";
import { apiRequest } from "../api";

export default function AuthView({ portalMode, onAuthSuccess, onSwitchPortal }) {
  const [userTab, setUserTab] = useState("login"); // login | register | forgot | reset
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [feedback, setFeedback] = useState({ text: "", error: false, needsVerification: false });
  const [devInboxMsg, setDevInboxMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const isAdminPortal = portalMode === "admin";

  function clearFeedback() {
    setFeedback({ text: "", error: false, needsVerification: false });
  }

  function getStrength(pw) {
    if (!pw) return { pct: 0, label: "Enter a password", color: "#64748b" };
    let score = 0;
    if (pw.length >= 8) score += 1;
    if (/\d/.test(pw)) score += 1;
    if (/[A-Z]/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
    if (score <= 1) return { pct: 35, label: "Weak", color: "#f87171" };
    if (score === 2) return { pct: 70, label: "Medium", color: "#f59e0b" };
    return { pct: 100, label: "Strong", color: "#10b981" };
  }

  const pwStrength = getStrength(password);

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
      setFeedback({
        text: err.message,
        error: true,
        needsVerification: Boolean(err.data && err.data.needsVerification),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleResendVerification() {
    clearFeedback();
    setBusy(true);
    try {
      const data = await apiRequest("/api/auth/resend-verification", {
        method: "POST",
        body: { email },
      });
      setFeedback({ text: data.message, error: false, needsVerification: false });
      if (data.verificationToken) {
        setDevInboxMsg({
          subject: "Verify your Pie Pulse Pizza account",
          token: data.verificationToken,
          type: "verify",
        });
      }
    } catch (err) {
      setFeedback({ text: err.message, error: true, needsVerification: false });
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    clearFeedback();
    if (password !== confirmPassword) {
      setFeedback({ text: "Passwords do not match.", error: true, needsVerification: false });
      return;
    }
    setBusy(true);
    try {
      const data = await apiRequest("/api/auth/register", {
        method: "POST",
        body: { name, email, password },
      });
      setFeedback({ text: data.message, error: false, needsVerification: false });
      setDevInboxMsg({
        subject: "Verify your Pie Pulse Pizza account",
        token: data.verificationToken,
        type: "verify",
      });
    } catch (err) {
      setFeedback({ text: err.message, error: true, needsVerification: false });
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
      setFeedback({ text: data.message, error: false, needsVerification: false });
      setDevInboxMsg(null);
      setUserTab("login");
    } catch (err) {
      setFeedback({ text: err.message, error: true, needsVerification: false });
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
      setFeedback({ text: data.message, error: false, needsVerification: false });
      if (data.resetToken) {
        setTokenInput(data.resetToken);
        setDevInboxMsg({
          subject: "Reset your Pie Pulse Pizza password",
          token: data.resetToken,
          type: "reset",
        });
      }
    } catch (err) {
      setFeedback({ text: err.message, error: true, needsVerification: false });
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
      setFeedback({ text: data.message, error: false, needsVerification: false });
      setDevInboxMsg(null);
      setUserTab("login");
    } catch (err) {
      setFeedback({ text: err.message, error: true, needsVerification: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container auth-grid">
      <section className="panel hero-showcase-panel">
        <div className="hero-badge-row">
          <span className="eyebrow">
            {isAdminPortal ? "Restricted Admin Kitchen Portal" : "Customer Portal · JWT Authenticated"}
          </span>
        </div>

        <h1>
          {isAdminPortal ? (
            <>
              Pie Pulse <span className="display-italic">Kitchen</span> &amp; Inventory Control
            </>
          ) : (
            <>
              Wood-Fired <span className="display-italic">Artisan Pizza</span>, Crafted Your Way
            </>
          )}
        </h1>

        <p className="muted">
          {isAdminPortal
            ? "Separate administrator portal (isolated from customer signup). Monitor base, sauce, cheese, and vegetable inventory, review automated node-cron low-stock email alerts, and update live kitchen orders."
            : "Sign up with an authorized email ID, customize your 4-step artisan pizza with live SVG preview, complete Razorpay Test Mode checkout, and track your order live."}
        </p>

        <div className="feature-highlights">
          <div className="highlight-pill">
            <strong>4-Step Builder</strong>
            <span>5 Bases · 5 Sauces · 4 Cheeses · Multi Veggies</span>
          </div>
          <div className="highlight-pill">
            <strong>Razorpay Test Mode</strong>
            <span>Instant HMAC verification &amp; stock sync</span>
          </div>
          <div className="highlight-pill">
            <strong>Real-Time SSE</strong>
            <span>Order Received &rarr; Kitchen &rarr; Delivery</span>
          </div>
        </div>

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
            <div className="section-top">
              <div>
                <strong style={{ fontSize: "0.86rem" }}>Demo Admin Credentials</strong>
                <div className="muted" style={{ fontSize: "0.82rem", marginTop: "0.2rem" }}>
                  Email: <code>admin@piepulse.local</code> &middot; Password: <code>AdminPizza#2026</code>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setEmail("admin@piepulse.local");
                  setPassword("AdminPizza#2026");
                  clearFeedback();
                }}
              >
                Fill Admin Demo
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="panel auth-form-panel">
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
              <div className="pw-input-wrap">
                <input
                  id="auth-password"
                  type={showPw ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="pw-toggle-btn"
                  onClick={() => setShowPw((s) => !s)}
                >
                  {showPw ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            {feedback.text && (
              <p className={`feedback ${feedback.error ? "is-error" : "is-success"}`}>{feedback.text}</p>
            )}
            {feedback.needsVerification && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleResendVerification}
                disabled={busy}
              >
                Resend Verification Link
              </button>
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
            <div className="two-col-auth">
              <div className="field">
                <label htmlFor="reg-pw">Password (8+ chars, 1+ num)</label>
                <div className="pw-input-wrap">
                  <input
                    id="reg-pw"
                    type={showPw ? "text" : "password"}
                    placeholder="Create password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="pw-toggle-btn"
                    onClick={() => setShowPw((s) => !s)}
                  >
                    {showPw ? "Hide" : "Show"}
                  </button>
                </div>
              </div>
              <div className="field">
                <label htmlFor="reg-confirm">Confirm Password</label>
                <input
                  id="reg-confirm"
                  type={showPw ? "text" : "password"}
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="strength-row">
              <div className="strength-track">
                <span style={{ width: `${pwStrength.pct}%`, backgroundColor: pwStrength.color }} />
              </div>
              <span className="muted" style={{ fontSize: "0.76rem" }}>
                Strength: {pwStrength.label}
              </span>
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
                type={showPw ? "text" : "password"}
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
