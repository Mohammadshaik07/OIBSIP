const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createPizzaApp } = require("./index");

async function runTests() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "piepulse-test-"));
  const ctx = await createPizzaApp({ dataDir: tempDir, enableCron: false });

  const server = ctx.app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.strictEqual(healthRes.status, 200);
    const health = await healthRes.json();
    assert.strictEqual(health.status, "ok");

    // 2. Reject fake/disposable email on user registration
    const fakeRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Test User", email: "user@mailinator.com", password: "Password123" }),
    });
    assert.strictEqual(fakeRes.status, 400);

    // 3. Register valid user + verify email token
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Shaik Customer",
        email: "customer.shaik@gmail.com",
        password: "Password123",
      }),
    });
    assert.strictEqual(regRes.status, 201);
    const regData = await regRes.json();
    assert(regData.verificationToken);

    // Login before verification should fail with 403
    const unverifiedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "customer.shaik@gmail.com", password: "Password123" }),
    });
    assert.strictEqual(unverifiedLogin.status, 403);

    // Verify email
    const verifyRes = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: regData.verificationToken }),
    });
    assert.strictEqual(verifyRes.status, 200);

    // Login as verified user
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "customer.shaik@gmail.com", password: "Password123" }),
    });
    assert.strictEqual(loginRes.status, 200);
    const { token: userToken } = await loginRes.json();
    assert(userToken);

    // 4. Forgot password & reset password flow
    const forgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "customer.shaik@gmail.com" }),
    });
    assert.strictEqual(forgotRes.status, 200);
    const forgotData = await forgotRes.json();

    const resetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: forgotData.resetToken, newPassword: "NewPassword456" }),
    });
    assert.strictEqual(resetRes.status, 200);

    const reloginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "customer.shaik@gmail.com", password: "NewPassword456" }),
    });
    assert.strictEqual(reloginRes.status, 200);

    // 5. Catalog + Custom Pizza Builder + Razorpay Order + Stock Decrement
    const catalogRes = await fetch(`${baseUrl}/api/catalog`);
    const catalog = await catalogRes.json();
    assert.strictEqual(catalog.inventory.bases.length, 5);
    assert.strictEqual(catalog.inventory.sauces.length, 5);

    const cheeseBurstBefore = catalog.inventory.bases.find((b) => b.code === "base-cheeseburst").stock;

    const rzpRes = await fetch(`${baseUrl}/api/payments/razorpay-order`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({
        orderType: "custom",
        quantity: 2,
        customization: {
          base: "base-cheeseburst",
          sauce: "sauce-marinara",
          cheese: "cheese-mozzarella",
          vegetables: ["veg-peppers", "veg-olives"],
        },
      }),
    });
    assert.strictEqual(rzpRes.status, 200);
    const rzpOrder = await rzpRes.json();
    assert(rzpOrder.razorpayOrderId.startsWith("order_test_"));

    const checkoutRes = await fetch(`${baseUrl}/api/orders/checkout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({
        orderType: "custom",
        quantity: 2,
        customization: {
          base: "base-cheeseburst",
          sauce: "sauce-marinara",
          cheese: "cheese-mozzarella",
          vegetables: ["veg-peppers", "veg-olives"],
        },
        deliveryAddress: "42 Indiranagar 100ft Road, Bengaluru",
        razorpayOrderId: rzpOrder.razorpayOrderId,
        simulateResult: "success",
      }),
    });
    assert.strictEqual(checkoutRes.status, 201);
    const { order } = await checkoutRes.json();
    assert.strictEqual(order.status, "Order Received");

    // Verify stock decremented & triggered low-stock notification (< 20)
    const catalogAfterRes = await fetch(`${baseUrl}/api/catalog`);
    const catalogAfter = await catalogAfterRes.json();
    const cheeseBurstAfter = catalogAfter.inventory.bases.find((b) => b.code === "base-cheeseburst").stock;
    assert.strictEqual(cheeseBurstAfter, cheeseBurstBefore - 2);

    // 6. Admin Separate Login & Order Status + Inventory Management
    // Normal user cannot access admin inventory
    const forbiddenAdmin = await fetch(`${baseUrl}/api/admin/inventory`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.strictEqual(forbiddenAdmin.status, 403);

    const adminLoginRes = await fetch(`${baseUrl}/api/auth/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL || "admin@piepulse.local",
        password: process.env.ADMIN_PASSWORD || "AdminPizza#2026",
      }),
    });
    assert.strictEqual(adminLoginRes.status, 200);
    const { token: adminToken } = await adminLoginRes.json();

    // Update order status -> In Kitchen -> Sent to Delivery
    const kitchenRes = await fetch(`${baseUrl}/api/admin/orders/${order._id}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: "In Kitchen" }),
    });
    assert.strictEqual(kitchenRes.status, 200);
    assert.strictEqual((await kitchenRes.json()).order.status, "In Kitchen");

    // Check low-stock alerts were generated
    const alertsRes = await fetch(`${baseUrl}/api/admin/notifications`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const { alerts } = await alertsRes.json();
    assert(alerts.length >= 1, "Expected automated low-stock email alert");

    // Manual restock
    const restockRes = await fetch(`${baseUrl}/api/admin/inventory/base-cheeseburst`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ stock: 45 }),
    });
    assert.strictEqual(restockRes.status, 200);
    assert.strictEqual((await restockRes.json()).item.stock, 45);

    console.log("All Pie Pulse Pizza Level 3 backend API & workflow tests passed!");
  } finally {
    await ctx.stop();
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
