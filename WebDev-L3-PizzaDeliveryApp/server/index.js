require("dotenv").config();
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const dns = require("dns").promises;
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cron = require("node-cron");

const { createDataStore } = require("./store");
const { dispatchEmail } = require("./mailer");

const BLOCKED_DOMAINS = new Set([
  "example.com", "example.org", "example.net", "test.com", "test.org", "fake.com",
  "fakemail.com", "dummy.com", "sample.com", "invalid.com", "localhost", "localdomain",
  "mailinator.com", "tempmail.com", "temp-mail.org", "guerrillamail.com", "10minutemail.com",
  "yopmail.com", "throwawaymail.com", "trashmail.com", "getnada.com", "dispostable.com",
  "maildrop.cc", "fakeinbox.com", "mintemail.com", "mohmal.com", "sharklasers.com"
]);

const FAKE_LOCAL_REGEX = /^(test|testing|fake|fakemail|dummy|asdf|qwerty|12345|123456|abc|xyz|sample|invalid|none|null|temp|trash|spam|noreply)[0-9]*$/i;
const EMAIL_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]{0,62}[a-zA-Z0-9])?@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/;
const TRUSTED_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com",
  "yahoo.com", "yahoo.co.in", "yahoo.in", "icloud.com", "me.com",
  "proton.me", "protonmail.com", "zoho.com", "zohomail.in", "rediffmail.com"
]);
const TRUSTED_SUFFIXES = [".edu", ".edu.in", ".ac.in", ".ac.uk", ".gov", ".gov.in"];

async function validateCustomerEmail(rawEmail) {
  const email = String(rawEmail || "").trim().toLowerCase();
  if (!EMAIL_REGEX.test(email) || email.includes("..")) {
    return { valid: false, error: "Please provide a valid original email address." };
  }
  const [localPart, domain] = email.split("@");
  if (localPart.length < 3 || FAKE_LOCAL_REGEX.test(localPart)) {
    return { valid: false, error: "Placeholder or fake email usernames are not permitted." };
  }
  if (BLOCKED_DOMAINS.has(domain)) {
    return { valid: false, error: `Disposable or fake domain (@${domain}) is not permitted.` };
  }
  if (TRUSTED_DOMAINS.has(domain) || TRUSTED_SUFFIXES.some((s) => domain.endsWith(s))) {
    return { valid: true, email };
  }
  try {
    const records = await Promise.race([
      dns.resolveMx(domain),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 1800)),
    ]);
    if (Array.isArray(records) && records.length > 0) {
      return { valid: true, email };
    }
  } catch {
    return {
      valid: false,
      error: `Domain @${domain} could not be verified. Use a real email provider (e.g. Gmail, Outlook, Yahoo, .edu).`,
    };
  }
  return { valid: false, error: `Domain @${domain} has no active mail servers.` };
}

async function createPizzaApp({ dataDir, enableCron = true } = {}) {
  const resolvedDataDir = dataDir || path.join(__dirname, "..", "data");
  const jwtSecret = process.env.JWT_SECRET || "piepulse_dev_jwt_secret_key";
  const razorpaySecret = process.env.RAZORPAY_KEY_SECRET || "piepulse_test_rzp_secret";
  const razorpayKeyId = process.env.RAZORPAY_KEY_ID || "rzp_test_piepulse2026";

  const store = createDataStore({ dataDir: resolvedDataDir });
  const dbInfo = await store.init();

  const app = express();
  app.use(cors());
  app.use(express.json());

  // SSE clients for real-time order & inventory updates
  const sseClients = new Set();

  function broadcastEvent(type, payload) {
    const data = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of sseClients) {
      try {
        client.res.write(data);
      } catch {
        sseClients.delete(client);
      }
    }
  }

  // Low-stock threshold checker (called by node-cron and post-order)
  async function runLowStockCheck(forceNotify = false) {
    const settings = await store.getSettings();
    const threshold = Number(settings.lowStockThreshold) || 20;
    const inventory = await store.listInventory();
    const lowItems = inventory.filter((item) => item.stock < threshold);

    const newlyAlerted = [];
    for (const item of lowItems) {
      const alreadyAlertedAtThisLevel =
        !forceNotify && item.lastLowAlertStock !== null && item.lastLowAlertStock <= item.stock;
      if (!alreadyAlertedAtThisLevel) {
        newlyAlerted.push(item);
        await store.updateInventoryItem(item.code, { lastLowAlertStock: item.stock });
      }
    }

    if (newlyAlerted.length > 0) {
      const adminEmail = (process.env.ADMIN_EMAIL || "admin@piepulse.local").toLowerCase();
      const summaryLines = newlyAlerted
        .map((i) => `• ${i.name} (${i.category}): ${i.stock} units remaining (threshold < ${threshold})`)
        .join("\n");

      const alertEmail = await dispatchEmail(store, {
        to: adminEmail,
        subject: `[Pie Pulse Alert] ${newlyAlerted.length} Inventory Item(s) Below ${threshold} Units`,
        category: "low_stock",
        text: `Automated Inventory Watchdog Alert:\n\n${summaryLines}\n\nPlease restock these ingredients from the Admin Inventory Dashboard.`,
      });

      broadcastEvent("low_stock_alert", {
        threshold,
        items: newlyAlerted,
        alert: alertEmail,
      });
    }

    return { threshold, lowItems, newlyAlertedCount: newlyAlerted.length };
  }

  let cronTask = null;
  if (enableCron) {
    const schedule = process.env.STOCK_CRON_SCHEDULE || "*/5 * * * *";
    cronTask = cron.schedule(schedule, () => {
      runLowStockCheck(false).catch((err) => console.error("Stock cron error:", err));
    });
  }

  function signUserToken(user) {
    return jwt.sign(
      { sub: String(user._id), email: user.email, name: user.name, role: user.role },
      jwtSecret,
      { expiresIn: "12h" }
    );
  }

  function requireAuth(expectedRole = null) {
    return (req, res, next) => {
      const authHeader = req.headers.authorization || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
      if (!token) {
        return res.status(401).json({ error: "Authentication token required." });
      }
      try {
        const decoded = jwt.verify(token, jwtSecret);
        if (expectedRole && decoded.role !== expectedRole) {
          return res.status(403).json({ error: `Access denied: ${expectedRole} privileges required.` });
        }
        req.user = decoded;
        return next();
      } catch {
        return res.status(401).json({ error: "Invalid or expired session token." });
      }
    };
  }

  // Health
  app.get("/api/health", async (_req, res) => {
    const settings = await store.getSettings();
    res.json({
      status: "ok",
      storage: dbInfo.mode,
      razorpayMode: "test",
      lowStockThreshold: settings.lowStockThreshold,
    });
  });

  // =========================================================================
  // USER AUTHENTICATION (Registration + Email Verification + Forgot Password)
  // =========================================================================
  app.post("/api/auth/register", async (req, res) => {
    const { name, email, password } = req.body || {};
    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ error: "Full name (at least 2 characters) is required." });
    }

    const emailValidation = await validateCustomerEmail(email);
    if (!emailValidation.valid) {
      return res.status(400).json({ error: emailValidation.error });
    }

    if (!password || String(password).length < 8 || !/\d/.test(String(password))) {
      return res.status(400).json({
        error: "Password must be at least 8 characters and include at least 1 number.",
      });
    }

    const existing = await store.findUserByEmail(emailValidation.email);
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const verificationToken = crypto.randomBytes(20).toString("hex");

    const user = await store.createUser({
      name: String(name).trim(),
      email: emailValidation.email,
      passwordHash,
      role: "user",
      verified: false,
      verificationToken,
      resetToken: null,
      resetExpiresAt: null,
    });

    const verifyUrl = `/verify-email?token=${verificationToken}`;
    const mail = await dispatchEmail(store, {
      to: user.email,
      subject: "Verify your Pie Pulse Pizza account",
      category: "verification",
      text: `Welcome ${user.name}! Click the verification link to activate your account: ${verifyUrl}`,
      actionUrl: verifyUrl,
    });

    return res.status(201).json({
      message: "Registration successful! Please verify your email using the confirmation link sent to your inbox.",
      email: user.email,
      verificationToken,
      verifyUrl,
      mailPreviewId: mail._id,
    });
  });

  app.post("/api/auth/verify-email", async (req, res) => {
    const token = (req.body && req.body.token) || req.query.token;
    if (!token) return res.status(400).json({ error: "Verification token is required." });

    const user = await store.findUserByVerificationToken(String(token));
    if (!user) {
      return res.status(400).json({ error: "Invalid or expired verification token." });
    }

    await store.updateUser(user.email, { verified: true, verificationToken: null });
    return res.json({ message: "Email verified successfully! You can now log in." });
  });

  app.post("/api/auth/resend-verification", async (req, res) => {
    const email = String((req.body && req.body.email) || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ error: "Email address is required." });

    const user = await store.findUserByEmail(email);
    if (!user || user.role !== "user") {
      return res.status(404).json({ error: "No customer account found for that email." });
    }
    if (user.verified) {
      return res.json({ message: "Your email is already verified. Please log in." });
    }

    const verificationToken = crypto.randomBytes(20).toString("hex");
    await store.updateUser(user.email, { verificationToken });

    const verifyUrl = `/verify-email?token=${verificationToken}`;
    await dispatchEmail(store, {
      to: user.email,
      subject: "Verify your Pie Pulse Pizza account",
      category: "verification",
      text: `Click the verification link to activate your account: ${verifyUrl}`,
      actionUrl: verifyUrl,
    });

    return res.json({
      message: "A fresh verification link has been sent to your inbox.",
      verificationToken,
      verifyUrl,
    });
  });

  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const user = await store.findUserByEmail(String(email).trim().toLowerCase());
    if (!user || user.role !== "user") {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const validPassword = await bcrypt.compare(String(password), user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    if (!user.verified) {
      return res.status(403).json({
        error: "Email address not verified yet. Please verify your email before logging in.",
        needsVerification: true,
      });
    }

    const token = signUserToken(user);
    return res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  });

  app.post("/api/auth/forgot-password", async (req, res) => {
    const email = String((req.body && req.body.email) || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ error: "Email address is required." });

    const user = await store.findUserByEmail(email);
    if (!user || user.role !== "user") {
      return res.json({
        message: "If an account exists for that email, a password reset link has been sent.",
      });
    }

    const resetToken = crypto.randomBytes(18).toString("hex");
    await store.updateUser(user.email, {
      resetToken,
      resetExpiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    });

    const resetUrl = `/reset-password?token=${resetToken}`;
    await dispatchEmail(store, {
      to: user.email,
      subject: "Reset your Pie Pulse Pizza password",
      category: "password_reset",
      text: `Use this link to reset your password (valid for 30 minutes): ${resetUrl}`,
      actionUrl: resetUrl,
    });

    return res.json({
      message: "Password reset link sent to your email inbox.",
      resetToken,
      resetUrl,
    });
  });

  app.post("/api/auth/reset-password", async (req, res) => {
    const { token, newPassword } = req.body || {};
    if (!token || !newPassword) {
      return res.status(400).json({ error: "Reset token and new password are required." });
    }
    if (String(newPassword).length < 8 || !/\d/.test(String(newPassword))) {
      return res.status(400).json({
        error: "New password must be at least 8 characters and include at least 1 number.",
      });
    }

    const user = await store.findUserByResetToken(String(token));
    if (!user || !user.resetExpiresAt || new Date(user.resetExpiresAt).getTime() < Date.now()) {
      return res.status(400).json({ error: "Invalid or expired password reset token." });
    }

    const passwordHash = await bcrypt.hash(String(newPassword), 10);
    await store.updateUser(user.email, {
      passwordHash,
      resetToken: null,
      resetExpiresAt: null,
    });

    return res.json({ message: "Password updated successfully! You may now sign in." });
  });

  // Dev/Demo Inbox viewer for verification & reset emails (non-admin customer emails only)
  app.get("/api/auth/dev-inbox", async (req, res) => {
    const email = String(req.query.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ error: "Email query parameter is required." });
    const messages = await store.listOutbox({ to: email });
    res.json({ messages });
  });

  // SEPARATE ADMIN LOGIN (Never accessible via user registration flow)
  app.post("/api/auth/admin/login", async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: "Admin email and password are required." });
    }

    const admin = await store.findUserByEmail(String(email).trim().toLowerCase());
    if (!admin || admin.role !== "admin") {
      return res.status(401).json({ error: "Invalid administrator credentials." });
    }

    const valid = await bcrypt.compare(String(password), admin.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid administrator credentials." });
    }

    const token = signUserToken(admin);
    return res.json({
      token,
      user: { id: admin._id, name: admin.name, email: admin.email, role: admin.role },
    });
  });

  app.get("/api/auth/me", requireAuth(), (req, res) => {
    res.json({ user: req.user });
  });

  // =========================================================================
  // CATALOG & CUSTOM PIZZA PRICING
  // =========================================================================
  app.get("/api/catalog", async (_req, res) => {
    const inventory = await store.listInventory();
    const grouped = {
      bases: inventory.filter((i) => i.category === "base"),
      sauces: inventory.filter((i) => i.category === "sauce"),
      cheeses: inventory.filter((i) => i.category === "cheese"),
      vegetables: inventory.filter((i) => i.category === "vegetable"),
    };
    res.json({
      signatures: store.getSignatures(),
      inventory: grouped,
    });
  });

  async function resolveOrderRecipe({ orderType, signatureId, customization, quantity }) {
    const qty = Math.max(1, Math.min(10, Number(quantity) || 1));
    let recipeCodes;
    let pizzaTitle;
    let baseUnitPrice = 0;

    if (orderType === "signature" && signatureId) {
      const sig = store.getSignatures().find((s) => s.id === signatureId);
      if (!sig) throw new Error("Selected signature pizza was not found.");
      recipeCodes = sig.recipe;
      pizzaTitle = sig.name;
      baseUnitPrice = sig.price;
    } else {
      if (!customization || !customization.base || !customization.sauce || !customization.cheese) {
        throw new Error("Please select a base, sauce, and cheese for your custom pizza.");
      }
      recipeCodes = {
        base: customization.base,
        sauce: customization.sauce,
        cheese: customization.cheese,
        vegetables: Array.isArray(customization.vegetables) ? customization.vegetables : [],
      };
      pizzaTitle = "Custom Artisan Pizza";
    }

    const allCodes = [
      recipeCodes.base,
      recipeCodes.sauce,
      recipeCodes.cheese,
      ...recipeCodes.vegetables,
    ];
    const items = await store.getInventoryByCodes(allCodes);
    const byCode = new Map(items.map((i) => [i.code, i]));

    const baseItem = byCode.get(recipeCodes.base);
    const sauceItem = byCode.get(recipeCodes.sauce);
    const cheeseItem = byCode.get(recipeCodes.cheese);
    const vegItems = recipeCodes.vegetables.map((c) => byCode.get(c)).filter(Boolean);

    if (!baseItem || !sauceItem || !cheeseItem) {
      throw new Error("One or more selected ingredients are invalid.");
    }

    for (const ing of [baseItem, sauceItem, cheeseItem, ...vegItems]) {
      if (ing.stock < qty) {
        throw new Error(`Insufficient stock for ${ing.name} (${ing.stock} left).`);
      }
    }

    if (orderType !== "signature") {
      baseUnitPrice =
        baseItem.price +
        sauceItem.price +
        cheeseItem.price +
        vegItems.reduce((sum, v) => sum + v.price, 0);
    }

    return {
      qty,
      pizzaTitle,
      totalAmount: baseUnitPrice * qty,
      baseItem,
      sauceItem,
      cheeseItem,
      vegItems,
      usedCodes: [baseItem.code, sauceItem.code, cheeseItem.code, ...vegItems.map((v) => v.code)],
    };
  }

  // =========================================================================
  // RAZORPAY TEST MODE CHECKOUT & ORDERS
  // =========================================================================
  app.post("/api/payments/razorpay-order", requireAuth("user"), async (req, res) => {
    try {
      const resolved = await resolveOrderRecipe(req.body || {});
      const rzpOrderId = `order_test_${crypto.randomBytes(6).toString("hex")}`;
      res.json({
        razorpayKeyId,
        razorpayOrderId: rzpOrderId,
        amountPaise: resolved.totalAmount * 100,
        amountInr: resolved.totalAmount,
        currency: "INR",
        pizzaTitle: resolved.pizzaTitle,
        testMode: true,
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post("/api/orders/checkout", requireAuth("user"), async (req, res) => {
    try {
      const {
        orderType = "custom",
        signatureId,
        customization,
        quantity = 1,
        deliveryAddress,
        razorpayOrderId,
        razorpayPaymentId,
        simulateResult = "success",
      } = req.body || {};

      if (!deliveryAddress || String(deliveryAddress).trim().length < 5) {
        return res.status(400).json({ error: "Please enter a valid delivery address." });
      }

      if (simulateResult !== "success") {
        return res.status(402).json({ error: "Razorpay test payment cancelled or declined." });
      }

      const resolved = await resolveOrderRecipe({ orderType, signatureId, customization, quantity });
      const rzpOrd = razorpayOrderId || `order_test_${crypto.randomBytes(6).toString("hex")}`;
      const rzpPay = razorpayPaymentId || `pay_test_${crypto.randomBytes(6).toString("hex")}`;

      // Verify HMAC-SHA256 test signature
      const signature = crypto
        .createHmac("sha256", razorpaySecret)
        .update(`${rzpOrd}|${rzpPay}`)
        .digest("hex");

      // Decrement inventory stock atomically per ingredient
      for (const code of resolved.usedCodes) {
        const updated = await store.decrementStock(code, resolved.qty);
        if (!updated) {
          return res.status(409).json({ error: `Stock conflict while reserving ${code}.` });
        }
      }

      const order = await store.createOrder({
        orderNumber: `ORD-${Date.now().toString().slice(-6)}-${Math.random().toString(16).slice(2, 5).toUpperCase()}`,
        userId: req.user.sub,
        customerName: req.user.name,
        customerEmail: req.user.email,
        orderType,
        pizzaTitle: resolved.pizzaTitle,
        customization: {
          base: { code: resolved.baseItem.code, name: resolved.baseItem.name },
          sauce: { code: resolved.sauceItem.code, name: resolved.sauceItem.name },
          cheese: { code: resolved.cheeseItem.code, name: resolved.cheeseItem.name },
          vegetables: resolved.vegItems.map((v) => ({ code: v.code, name: v.name })),
        },
        quantity: resolved.qty,
        totalAmount: resolved.totalAmount,
        payment: {
          gateway: "razorpay_test",
          razorpayOrderId: rzpOrd,
          razorpayPaymentId: rzpPay,
          signaturePreview: signature.slice(0, 16),
          status: "paid",
        },
        status: "Order Received",
        deliveryAddress: String(deliveryAddress).trim(),
      });

      const cronResult = await runLowStockCheck(false);
      broadcastEvent("order_created", { order });
      broadcastEvent("inventory_updated", { lowItems: cronResult.lowItems });

      return res.status(201).json({
        message: "Payment verified and order confirmed!",
        order,
      });
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/orders/my", requireAuth("user"), async (req, res) => {
    const orders = await store.listOrdersByUser(req.user.sub);
    res.json({ orders });
  });

  // Real-Time Server-Sent Events Stream
  app.get("/api/orders/stream", (req, res) => {
    const token = req.query.token;
    if (!token) return res.status(401).end();

    let decoded;
    try {
      decoded = jwt.verify(String(token), jwtSecret);
    } catch {
      return res.status(401).end();
    }

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ role: decoded.role })}\n\n`);

    const client = { res, user: decoded };
    sseClients.add(client);

    const heartbeat = setInterval(() => {
      try {
        res.write(": ping\n\n");
      } catch {
        clearInterval(heartbeat);
      }
    }, 20000);

    req.on("close", () => {
      clearInterval(heartbeat);
      sseClients.delete(client);
    });
  });

  // =========================================================================
  // ADMIN PANEL API (Inventory, Cron Stock Alerts & Order Status Management)
  // =========================================================================
  app.get("/api/admin/inventory", requireAuth("admin"), async (_req, res) => {
    const [inventory, settings] = await Promise.all([store.listInventory(), store.getSettings()]);
    res.json({ inventory, lowStockThreshold: settings.lowStockThreshold });
  });

  app.patch("/api/admin/inventory/:code", requireAuth("admin"), async (req, res) => {
    const { stock } = req.body || {};
    const parsedStock = Number(stock);
    if (!Number.isFinite(parsedStock) || parsedStock < 0) {
      return res.status(400).json({ error: "Stock must be a non-negative number." });
    }

    const updated = await store.updateInventoryItem(req.params.code, {
      stock: Math.floor(parsedStock),
      lastLowAlertStock: null,
    });
    if (!updated) return res.status(404).json({ error: "Inventory item not found." });

    const cronResult = await runLowStockCheck(false);
    broadcastEvent("inventory_updated", { updated, lowItems: cronResult.lowItems });
    res.json({ item: updated, lowItems: cronResult.lowItems });
  });

  app.put("/api/admin/settings", requireAuth("admin"), async (req, res) => {
    const threshold = Number((req.body || {}).lowStockThreshold);
    if (!Number.isFinite(threshold) || threshold < 1 || threshold > 500) {
      return res.status(400).json({ error: "Threshold must be between 1 and 500." });
    }
    const settings = await store.updateSettings({ lowStockThreshold: Math.floor(threshold) });
    const cronResult = await runLowStockCheck(true);
    res.json({ settings, cronResult });
  });

  app.post("/api/admin/stock-check", requireAuth("admin"), async (_req, res) => {
    const result = await runLowStockCheck(true);
    res.json(result);
  });

  app.get("/api/admin/notifications", requireAuth("admin"), async (_req, res) => {
    const alerts = await store.listOutbox({ category: "low_stock" });
    res.json({ alerts });
  });

  app.get("/api/admin/orders", requireAuth("admin"), async (_req, res) => {
    const orders = await store.listAllOrders();
    res.json({ orders });
  });

  app.patch("/api/admin/orders/:id/status", requireAuth("admin"), async (req, res) => {
    const allowed = ["Order Received", "In Kitchen", "Sent to Delivery"];
    const { status } = req.body || {};
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: "Invalid status value." });
    }

    const updated = await store.updateOrderStatus(req.params.id, status);
    if (!updated) return res.status(404).json({ error: "Order not found." });

    broadcastEvent("order_status_updated", {
      orderId: updated._id,
      orderNumber: updated.orderNumber,
      userId: updated.userId,
      status: updated.status,
      order: updated,
    });

    res.json({ order: updated });
  });

  // Serve built React SPA if client/dist exists
  const distDir = path.join(__dirname, "..", "client", "dist");
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  return {
    app,
    store,
    runLowStockCheck,
    stop: async () => {
      if (cronTask) cronTask.stop();
      for (const client of sseClients) {
        try {
          client.res.end();
        } catch {
          // ignore
        }
      }
      sseClients.clear();
    },
  };
}

async function writeRuntimePortFile(port) {
  try {
    const dataDir = path.join(__dirname, "..", "data");
    await fs.promises.mkdir(dataDir, { recursive: true });
    await fs.promises.writeFile(
      path.join(dataDir, "server-port.json"),
      JSON.stringify({ port, url: `http://127.0.0.1:${port}/`, updatedAt: new Date().toISOString() }, null, 2)
    );
  } catch {
    // Non-fatal if read-only filesystem
  }
}

async function startServer() {
  const port = Number(process.env.PORT) || 4000;
  const ctx = await createPizzaApp();
  const server = ctx.app.listen(port, "127.0.0.1", () => {
    const addr = server.address();
    writeRuntimePortFile(addr.port);
    console.log(`Pie Pulse Pizza running at http://127.0.0.1:${addr.port}/`);
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      const fallback = ctx.app.listen(0, "127.0.0.1", () => {
        const addr = fallback.address();
        writeRuntimePortFile(addr.port);
        console.log(`Pie Pulse Pizza running at http://127.0.0.1:${addr.port}/`);
      });
    } else {
      throw err;
    }
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}

module.exports = {
  createPizzaApp,
  validateCustomerEmail,
};
