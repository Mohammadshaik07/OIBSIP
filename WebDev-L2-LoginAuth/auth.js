/* ==========================================================================
   Level 2 Task 4 · VaultAuth Pro — Authorized Email, OTP, Salted SHA-256 & Session Guard
   ========================================================================== */

(() => {
  const USERS_KEY = "oibsip_l2_auth_users_v2";
  const SESSION_KEY = "oibsip_l2_auth_session_v2";
  const LOCKOUT_KEY = "oibsip_l2_auth_lockout_v2";
  const LOGS_PREFIX = "oibsip_l2_auth_logs_v2_";
  const NOTE_PREFIX = "oibsip_l2_auth_note_v2_";

  const EMAIL_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]{0,62}[a-zA-Z0-9])?@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/;

  const FAKE_LOCAL_REGEX = /^(test|testing|fake|fakemail|dummy|asdf|qwerty|zxcv|12345|123456|12345678|abc|abcd|xyz|sample|invalid|none|null|temp|tempmail|trash|spam|noreply|no-reply|user|admin|demo|aaa|bbb)[0-9]*$/i;

  const BLOCKED_DOMAINS = new Set([
    "example.com", "example.org", "example.net", "test.com", "test.org", "fake.com",
    "fakemail.com", "dummy.com", "sample.com", "invalid.com", "localhost", "localdomain",
    "abc.com", "xyz.com", "123.com", "email.com", "mail.test", "domain.com",
    "mailinator.com", "mailinator.net", "tempmail.com", "temp-mail.org", "temp-mail.io",
    "guerrillamail.com", "guerrillamailblock.com", "sharklasers.com", "10minutemail.com",
    "10minutemail.net", "yopmail.com", "yopmail.fr", "throwawaymail.com", "trashmail.com",
    "trashmail.net", "getnada.com", "dispostable.com", "maildrop.cc", "fakeinbox.com",
    "mintemail.com", "mohmal.com", "emailondeck.com", "burnermail.io", "mailnesia.com",
    "spamgourmet.com", "mytemp.email", "tempr.email", "discard.email", "inboxbear.com",
    "mailcatch.com", "spambox.us", "dropmail.me", "tmail.ws", "moakt.com"
  ]);

  const DOMAIN_TYPOS = {
    "gmal.com": "gmail.com",
    "gmial.com": "gmail.com",
    "gamil.com": "gmail.com",
    "gmaill.com": "gmail.com",
    "gnail.com": "gmail.com",
    "yaho.com": "yahoo.com",
    "yahooo.com": "yahoo.com",
    "yhoo.com": "yahoo.com",
    "hotmal.com": "hotmail.com",
    "hotmial.com": "hotmail.com",
    "outlok.com": "outlook.com",
    "outllok.com": "outlook.com",
    "iclod.com": "icloud.com",
    "protonmal.com": "protonmail.com",
  };

  const TRUSTED_DOMAINS = new Set([
    "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com",
    "yahoo.com", "yahoo.co.in", "yahoo.in", "ymail.com", "icloud.com", "me.com", "mac.com",
    "proton.me", "protonmail.com", "pm.me", "zoho.com", "zohomail.in", "aol.com",
    "gmx.com", "gmx.net", "fastmail.com", "tutanota.com", "tuta.io", "hey.com", "rediffmail.com"
  ]);

  const TRUSTED_SUFFIXES = [".edu", ".edu.in", ".ac.in", ".ac.uk", ".gov", ".gov.in", ".org.in"];

  const mxCache = new Map();

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function loadUsers() {
    const parsed = loadJSON(USERS_KEY, []);
    return Array.isArray(parsed) ? parsed : [];
  }

  function saveUsers(users) {
    saveJSON(USERS_KEY, users);
  }

  function getSession() {
    return loadJSON(SESSION_KEY, null);
  }

  function setSession(session) {
    saveJSON(SESSION_KEY, session);
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  function appendAuditLog(email, eventLabel) {
    const key = `${LOGS_PREFIX}${email.toLowerCase()}`;
    const logs = loadJSON(key, []);
    logs.unshift({
      event: eventLabel,
      time: new Date().toLocaleString(),
    });
    if (logs.length > 10) logs.pop();
    saveJSON(key, logs);
  }

  function getAuditLogs(email) {
    return loadJSON(`${LOGS_PREFIX}${email.toLowerCase()}`, []);
  }

  async function hashPassword(password, salt) {
    const input = `${salt}:vaultauth:${password}`;
    if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
      let bytes = new TextEncoder().encode(input);
      // Key-stretching rounds over SHA-256
      for (let round = 0; round < 50; round += 1) {
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        bytes = new Uint8Array(digest);
      }
      return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    }
    return fallbackHash(input);
  }

  function fallbackHash(str) {
    let h1 = 0x6a09e667;
    let h2 = 0xbb67ae85;
    let h3 = 0x3c6ef372;
    let h4 = 0xa54ff53a;
    for (let i = 0; i < str.length; i += 1) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761) >>> 0;
      h2 = Math.imul(h2 ^ (ch + i), 2246822519) >>> 0;
      h3 = Math.imul(h3 ^ (ch * 31), 3266489917) >>> 0;
      h4 = Math.imul(h4 ^ (h1 >>> 3), 668265263) >>> 0;
    }
    return [h1, h2, h3, h4].map((n) => n.toString(16).padStart(8, "0")).join("");
  }

  function generateSalt() {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const arr = new Uint8Array(12);
      crypto.getRandomValues(arr);
      return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
    }
    return Math.random().toString(16).slice(2, 16);
  }

  function generateOtpCode() {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      return String(100000 + (arr[0] % 900000));
    }
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  function isTrustedInstitutionalOrProvider(domain) {
    if (TRUSTED_DOMAINS.has(domain)) return true;
    return TRUSTED_SUFFIXES.some((suffix) => domain.endsWith(suffix));
  }

  /**
   * Verifies real MX mail records via DNS-over-HTTPS when online, falling back
   * gracefully to the trusted provider/institutional domain allowlist offline.
   */
  async function checkDomainMx(domain) {
    if (isTrustedInstitutionalOrProvider(domain)) {
      return { verified: true, method: "Authorized Mail Provider" };
    }
    if (mxCache.has(domain)) {
      return mxCache.get(domain);
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2200);
      const res = await fetch(
        `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`,
        { signal: controller.signal }
      );
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        const hasValidMx =
          data.Status === 0 &&
          Array.isArray(data.Answer) &&
          data.Answer.some((rec) => rec.type === 15 && rec.data && !rec.data.trim().endsWith(" ."));
        const result = hasValidMx
          ? { verified: true, method: "Live MX Record Verified" }
          : { verified: false, method: "No active mail server (MX) found" };
        mxCache.set(domain, result);
        return result;
      }
    } catch {
      // Offline or DNS blocked -> strict fallback rejects unverified custom domains
    }

    const fallback = {
      verified: false,
      method: "Unrecognized domain. Use an authorized mail provider (Gmail, Outlook, Yahoo, iCloud, Proton, Zoho, .edu, .gov) or a domain with active MX records.",
    };
    mxCache.set(domain, fallback);
    return fallback;
  }

  /**
   * Validates that an email is syntactically sound, non-fake, non-disposable,
   * free of common provider typos, and backed by an authorized domain / MX record.
   */
  async function validateAuthorizedEmail(rawEmail) {
    const email = rawEmail.trim().toLowerCase();

    if (!email) {
      return { valid: false, message: "Email address is required." };
    }

    if (!EMAIL_REGEX.test(email) || email.includes("..")) {
      return { valid: false, message: "Enter a valid original email address (e.g. name@gmail.com)." };
    }

    const [localPart, domain] = email.split("@");

    if (localPart.length < 3) {
      return { valid: false, message: "Email username is too short to be a valid original account." };
    }

    if (FAKE_LOCAL_REGEX.test(localPart)) {
      return {
        valid: false,
        message: "Placeholder or fake email prefixes (e.g. test, fake, dummy, 123456) are not allowed.",
      };
    }

    if (DOMAIN_TYPOS[domain]) {
      return {
        valid: false,
        message: `Possible domain typo detected. Did you mean @${DOMAIN_TYPOS[domain]}?`,
      };
    }

    if (BLOCKED_DOMAINS.has(domain)) {
      return {
        valid: false,
        message: `Disposable or fake email domain (@${domain}) is blocked. Use your original email ID.`,
      };
    }

    const mxCheck = await checkDomainMx(domain);
    if (!mxCheck.verified) {
      return {
        valid: false,
        message: `Domain @${domain} could not be verified as an authorized email server. ${mxCheck.method}`,
      };
    }

    return { valid: true, email, method: mxCheck.method };
  }

  function validatePasswordRules(password) {
    return {
      minLength: password.length >= 8,
      hasNumber: /\d/.test(password),
      hasUpperAndSpecial: /[A-Z]/.test(password) && /[^A-Za-z0-9]/.test(password),
    };
  }

  function bindPasswordToggles() {
    document.querySelectorAll(".toggle-pw").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.dataset.target);
        if (!target) return;
        const showing = target.type === "text";
        target.type = showing ? "password" : "text";
        btn.textContent = showing ? "Show" : "Hide";
      });
    });
  }

  bindPasswordToggles();

  const page = document.body.dataset.page;

  // =========================================================================
  // 1. PROTECTED DASHBOARD
  // =========================================================================
  if (page === "dashboard") {
    const session = getSession();
    if (!session || !session.email) {
      window.location.replace("index.html");
      return;
    }

    if (session.expiresAt && Date.now() > session.expiresAt) {
      clearSession();
      window.location.replace("index.html");
      return;
    }

    const root = document.getElementById("dashboard-root");
    if (root) root.hidden = false;

    const displayName = session.fullName || session.email;
    document.getElementById("dash-name").textContent = displayName;
    document.getElementById("dash-displayname").textContent = displayName;
    document.getElementById("dash-email").textContent = session.email;
    document.getElementById("dash-auth-method").textContent = session.authMethod || "Authorized Email + OTP";
    document.getElementById("dash-login-time").textContent = new Date(session.loggedInAt).toLocaleString();
    document.getElementById("dash-hash-preview").textContent = session.hashPreview || "Salted SHA-256 verified";

    const avatarCircle = document.getElementById("dash-avatar");
    if (avatarCircle) {
      const initials = displayName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join("");
      avatarCircle.textContent = initials || "VA";
    }

    function renderAuditLogs() {
      const logList = document.getElementById("audit-log-list");
      if (!logList) return;
      const logs = getAuditLogs(session.email);
      logList.innerHTML = "";
      if (logs.length === 0) {
        logList.innerHTML = '<li class="log-empty">No recent events recorded.</li>';
        return;
      }
      logs.forEach((entry) => {
        const li = document.createElement("li");
        li.className = "log-item";
        const ev = document.createElement("strong");
        ev.textContent = entry.event;
        const tm = document.createElement("span");
        tm.textContent = entry.time;
        li.append(ev, tm);
        logList.appendChild(li);
      });
    }

    renderAuditLogs();

    const clearLogsBtn = document.getElementById("clear-logs-btn");
    if (clearLogsBtn) {
      clearLogsBtn.addEventListener("click", () => {
        localStorage.removeItem(`${LOGS_PREFIX}${session.email.toLowerCase()}`);
        renderAuditLogs();
      });
    }

    const ttlEl = document.getElementById("dash-session-ttl");
    if (ttlEl && session.expiresAt) {
      const updateTtl = () => {
        const ms = Math.max(0, session.expiresAt - Date.now());
        const mins = Math.floor(ms / 60000);
        const hrs = Math.floor(mins / 60);
        const remMins = mins % 60;
        ttlEl.textContent = hrs > 0 ? `${hrs}h ${remMins}m active` : `${remMins}m active`;
      };
      updateTtl();
      setInterval(updateTtl, 30000);
    }

    // Logout
    document.getElementById("logout-btn").addEventListener("click", () => {
      appendAuditLog(session.email, "Signed out");
      clearSession();
      window.location.replace("index.html");
    });

    // Protected Notes
    const noteKey = `${NOTE_PREFIX}${session.email.toLowerCase()}`;
    const noteInput = document.getElementById("dash-note-input");
    const noteForm = document.getElementById("note-form");
    const noteStatus = document.getElementById("note-status");

    if (noteInput && noteForm) {
      noteInput.value = localStorage.getItem(noteKey) || "";
      noteForm.addEventListener("submit", (e) => {
        e.preventDefault();
        localStorage.setItem(noteKey, noteInput.value);
        appendAuditLog(session.email, "Updated workspace notes");
        renderAuditLogs();
        noteStatus.textContent = "Saved securely for " + session.email;
      });
    }

    // Change Password
    const cpForm = document.getElementById("change-pw-form");
    const cpStatus = document.getElementById("change-pw-status");
    if (cpForm) {
      cpForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        cpStatus.className = "feedback-msg";
        const curPw = document.getElementById("cp-current").value;
        const newPw = document.getElementById("cp-new").value;

        if (!curPw || !newPw) {
          cpStatus.classList.add("is-error");
          cpStatus.textContent = "Enter both current and new passwords.";
          return;
        }

        const rules = validatePasswordRules(newPw);
        if (!rules.minLength || !rules.hasNumber) {
          cpStatus.classList.add("is-error");
          cpStatus.textContent = "New password must be at least 8 characters and include a number.";
          return;
        }

        const users = loadUsers();
        const user = users.find((u) => u.email === session.email.toLowerCase());
        if (!user) return;

        const currentDigest = await hashPassword(curPw, user.salt);
        if (currentDigest !== user.passwordHash) {
          cpStatus.classList.add("is-error");
          cpStatus.textContent = "Current password is incorrect.";
          return;
        }

        const newSalt = generateSalt();
        user.salt = newSalt;
        user.passwordHash = await hashPassword(newPw, newSalt);
        saveUsers(users);

        session.hashPreview = `${newSalt}:${user.passwordHash.slice(0, 24)}...`;
        setSession(session);
        document.getElementById("dash-hash-preview").textContent = session.hashPreview;

        appendAuditLog(session.email, "Password rotated");
        renderAuditLogs();
        cpForm.reset();
        cpStatus.classList.add("is-success");
        cpStatus.textContent = "Password updated with fresh salted SHA-256 digest.";
      });
    }
    return;
  }

  // =========================================================================
  // 2. REGISTRATION PAGE (Strict Email Verification + 2-Step OTP)
  // =========================================================================
  if (page === "register") {
    const form = document.getElementById("register-form");
    const emailInput = document.getElementById("reg-email");
    const emailStatus = document.getElementById("email-live-status");
    const pwInput = document.getElementById("reg-password");
    const confirmInput = document.getElementById("reg-confirm");
    const ruleLength = document.getElementById("rule-length");
    const ruleNumber = document.getElementById("rule-number");
    const strengthBar = document.getElementById("strength-bar");
    const strengthLabel = document.getElementById("strength-label");
    const feedback = document.getElementById("register-feedback");

    const otpStep = document.getElementById("otp-step");
    const otpForm = document.getElementById("otp-form");
    const otpInput = document.getElementById("otp-code");
    const otpDemoCode = document.getElementById("otp-demo-code");
    const otpTargetEmail = document.getElementById("otp-target-email");
    const otpFeedback = document.getElementById("otp-feedback");
    const backToFormBtn = document.getElementById("back-to-register");
    const resendOtpBtn = document.getElementById("resend-otp-btn");

    let pendingRegistration = null;
    let emailDebounce = null;

    emailInput.addEventListener("input", () => {
      clearTimeout(emailDebounce);
      const val = emailInput.value.trim();
      if (!val) {
        emailStatus.className = "email-status";
        emailStatus.textContent = "";
        return;
      }
      emailStatus.className = "email-status";
      emailStatus.textContent = "Checking email authenticity...";
      emailDebounce = setTimeout(async () => {
        const res = await validateAuthorizedEmail(val);
        if (res.valid) {
          emailStatus.className = "email-status is-valid";
          emailStatus.textContent = `✓ Verified: ${res.method}`;
        } else {
          emailStatus.className = "email-status is-error";
          emailStatus.textContent = `✕ ${res.message}`;
        }
      }, 300);
    });

    pwInput.addEventListener("input", () => {
      const val = pwInput.value;
      const rules = validatePasswordRules(val);
      ruleLength.classList.toggle("is-valid", rules.minLength);
      ruleNumber.classList.toggle("is-valid", rules.hasNumber);

      if (strengthBar && strengthLabel) {
        let score = 0;
        if (rules.minLength) score += 1;
        if (rules.hasNumber) score += 1;
        if (rules.hasUpperAndSpecial) score += 1;

        if (!val) {
          strengthBar.style.width = "0%";
          strengthLabel.textContent = "Enter a password";
        } else if (score <= 1) {
          strengthBar.style.width = "35%";
          strengthBar.style.backgroundColor = "#f87171";
          strengthLabel.textContent = "Strength: Weak";
        } else if (score === 2) {
          strengthBar.style.width = "70%";
          strengthBar.style.backgroundColor = "#fbbf24";
          strengthLabel.textContent = "Strength: Medium";
        } else {
          strengthBar.style.width = "100%";
          strengthBar.style.backgroundColor = "#34d399";
          strengthLabel.textContent = "Strength: Strong";
        }
      }
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      feedback.className = "feedback-msg";
      feedback.textContent = "";

      const fullName = document.getElementById("reg-fullname").value.trim();
      const rawEmail = emailInput.value.trim();
      const password = pwInput.value;
      const confirmPw = confirmInput ? confirmInput.value : password;

      if (!rawEmail || !password || !confirmPw) {
        feedback.classList.add("is-error");
        feedback.textContent = "All required fields must be completed.";
        return;
      }

      const emailCheck = await validateAuthorizedEmail(rawEmail);
      if (!emailCheck.valid) {
        feedback.classList.add("is-error");
        feedback.textContent = emailCheck.message;
        emailStatus.className = "email-status is-error";
        emailStatus.textContent = `✕ ${emailCheck.message}`;
        return;
      }

      const rules = validatePasswordRules(password);
      if (!rules.minLength || !rules.hasNumber) {
        feedback.classList.add("is-error");
        feedback.textContent = "Password must be at least 8 characters and include at least 1 number.";
        return;
      }

      if (password !== confirmPw) {
        feedback.classList.add("is-error");
        feedback.textContent = "Passwords do not match.";
        return;
      }

      const users = loadUsers();
      if (users.some((u) => u.email === emailCheck.email)) {
        feedback.classList.add("is-error");
        feedback.textContent = "An account with this authorized email already exists.";
        return;
      }

      const otp = generateOtpCode();
      pendingRegistration = {
        email: emailCheck.email,
        fullName: fullName || emailCheck.email.split("@")[0],
        password,
        authMethod: emailCheck.method,
        otp,
      };

      form.hidden = true;
      otpStep.hidden = false;
      otpTargetEmail.textContent = emailCheck.email;
      otpDemoCode.textContent = otp;
      otpFeedback.className = "feedback-msg";
      otpFeedback.textContent = "";
      otpInput.value = "";
      otpInput.focus();
    });

    if (backToFormBtn) {
      backToFormBtn.addEventListener("click", () => {
        otpStep.hidden = true;
        form.hidden = false;
      });
    }

    if (resendOtpBtn) {
      resendOtpBtn.addEventListener("click", () => {
        if (!pendingRegistration) return;
        pendingRegistration.otp = generateOtpCode();
        otpDemoCode.textContent = pendingRegistration.otp;
        otpFeedback.className = "feedback-msg is-success";
        otpFeedback.textContent = "New 6-digit verification code generated.";
      });
    }

    if (otpForm) {
      otpForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        otpFeedback.className = "feedback-msg";

        if (!pendingRegistration) return;
        const entered = otpInput.value.trim();

        if (!/^\d{6}$/.test(entered)) {
          otpFeedback.classList.add("is-error");
          otpFeedback.textContent = "Enter the 6-digit verification code.";
          return;
        }

        if (entered !== pendingRegistration.otp) {
          otpFeedback.classList.add("is-error");
          otpFeedback.textContent = "Incorrect verification code. Please check and try again.";
          return;
        }

        const salt = generateSalt();
        const passwordHash = await hashPassword(pendingRegistration.password, salt);
        const users = loadUsers();

        users.push({
          email: pendingRegistration.email,
          fullName: pendingRegistration.fullName,
          authMethod: pendingRegistration.authMethod,
          verified: true,
          salt,
          passwordHash,
          createdAt: new Date().toISOString(),
        });
        saveUsers(users);
        appendAuditLog(pendingRegistration.email, "Account registered & email verified");

        otpFeedback.classList.add("is-success");
        otpFeedback.textContent = "Email verified & account created! Redirecting to login...";

        setTimeout(() => {
          window.location.href = "index.html";
        }, 900);
      });
    }
  }

  // =========================================================================
  // 3. LOGIN PAGE (Strict Email Check, Generic Failure, Lockout & Recovery)
  // =========================================================================
  if (page === "login") {
    const existingSession = getSession();
    if (existingSession && existingSession.email && (!existingSession.expiresAt || Date.now() < existingSession.expiresAt)) {
      window.location.replace("dashboard.html");
      return;
    }

    const form = document.getElementById("login-form");
    const emailInput = document.getElementById("login-email");
    const pwInput = document.getElementById("login-password");
    const rememberBox = document.getElementById("remember-me");
    const errorEl = document.getElementById("login-error");

    const forgotToggle = document.getElementById("forgot-toggle");
    const resetModal = document.getElementById("reset-modal");
    const resetClose = document.getElementById("reset-close");
    const resetForm = document.getElementById("reset-form");
    const resetFeedback = document.getElementById("reset-feedback");

    function getLockState() {
      return loadJSON(LOCKOUT_KEY, { attempts: 0, lockedUntil: 0 });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      errorEl.textContent = "";

      const lockState = getLockState();
      if (lockState.lockedUntil && Date.now() < lockState.lockedUntil) {
        const secs = Math.ceil((lockState.lockedUntil - Date.now()) / 1000);
        errorEl.textContent = `Too many failed attempts. Please wait ${secs}s before trying again.`;
        return;
      }

      const rawEmail = emailInput.value.trim();
      const password = pwInput.value;

      if (!rawEmail || !password) {
        errorEl.textContent = "Please enter both your authorized email address and password.";
        return;
      }

      const emailCheck = await validateAuthorizedEmail(rawEmail);
      if (!emailCheck.valid) {
        errorEl.textContent = emailCheck.message;
        return;
      }

      const users = loadUsers();
      const user = users.find((u) => u.email === emailCheck.email);

      let authenticated = false;
      if (user) {
        const candidateHash = await hashPassword(password, user.salt);
        authenticated = candidateHash === user.passwordHash;
      }

      if (!authenticated) {
        const nextAttempts = (lockState.attempts || 0) + 1;
        const lockedUntil = nextAttempts >= 5 ? Date.now() + 30000 : 0;
        saveJSON(LOCKOUT_KEY, {
          attempts: nextAttempts >= 5 ? 0 : nextAttempts,
          lockedUntil,
        });
        errorEl.textContent =
          lockedUntil > 0
            ? "Too many failed attempts. Login locked for 30 seconds."
            : "Invalid email or password.";
        return;
      }

      saveJSON(LOCKOUT_KEY, { attempts: 0, lockedUntil: 0 });

      const ttl = rememberBox && rememberBox.checked ? 7 * 24 * 60 * 60 * 1000 : 4 * 60 * 60 * 1000;
      setSession({
        email: user.email,
        fullName: user.fullName,
        authMethod: user.authMethod || "Authorized Email + OTP",
        hashPreview: `${user.salt}:${user.passwordHash.slice(0, 24)}...`,
        loggedInAt: new Date().toISOString(),
        expiresAt: Date.now() + ttl,
      });

      appendAuditLog(user.email, "Signed in");
      window.location.href = "dashboard.html";
    });

    if (forgotToggle && resetModal) {
      forgotToggle.addEventListener("click", () => {
        resetModal.hidden = false;
        resetFeedback.className = "feedback-msg";
        resetFeedback.textContent = "";
      });
    }

    if (resetClose && resetModal) {
      resetClose.addEventListener("click", () => {
        resetModal.hidden = true;
      });
      resetModal.addEventListener("click", (e) => {
        if (e.target === resetModal) resetModal.hidden = true;
      });
    }

    if (resetForm) {
      resetForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        resetFeedback.className = "feedback-msg";
        const email = document.getElementById("reset-email").value.trim().toLowerCase();
        const newPw = document.getElementById("reset-new-pw").value;

        const emailCheck = await validateAuthorizedEmail(email);
        if (!emailCheck.valid) {
          resetFeedback.classList.add("is-error");
          resetFeedback.textContent = emailCheck.message;
          return;
        }

        const rules = validatePasswordRules(newPw);
        if (!rules.minLength || !rules.hasNumber) {
          resetFeedback.classList.add("is-error");
          resetFeedback.textContent = "New password must be 8+ characters with at least 1 number.";
          return;
        }

        const users = loadUsers();
        const user = users.find((u) => u.email === emailCheck.email);
        if (!user) {
          resetFeedback.classList.add("is-error");
          resetFeedback.textContent = "No registered account found for that authorized email.";
          return;
        }

        const newSalt = generateSalt();
        user.salt = newSalt;
        user.passwordHash = await hashPassword(newPw, newSalt);
        saveUsers(users);
        appendAuditLog(user.email, "Password reset via recovery");

        resetFeedback.classList.add("is-success");
        resetFeedback.textContent = "Password updated! You can now sign in with your new password.";
        resetForm.reset();
      });
    }
  }
})();
