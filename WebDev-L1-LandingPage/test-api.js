const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createAppServer } = require("./server");

async function runTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kairo-test-"));
  const dataFile = path.join(tmpDir, "store.json");
  const server = createAppServer({ dataFile });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Static assets served properly
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.strictEqual(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert(html.includes("Shaik Mohammad"));
    assert(html.includes("mohammadshaik5810@gmail.com"));
    assert(html.includes("6302674184"));

    const imgRes = await fetch(`${baseUrl}/profile.jpg`);
    assert.strictEqual(imgRes.status, 200);

    // 2. Private files blocked from static serving
    const serverJsRes = await fetch(`${baseUrl}/server.js`);
    assert.strictEqual(serverJsRes.status, 404);

    // 3. Health & editions endpoints
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.strictEqual(healthRes.status, 200);
    const health = await healthRes.json();
    assert.strictEqual(health.status, "ok");

    const editionsRes = await fetch(`${baseUrl}/api/editions`);
    assert.strictEqual(editionsRes.status, 200);
    const editionsData = await editionsRes.json();
    assert.strictEqual(editionsData.catalog.editions.length, 3);

    // 4. Create reservation & verify server-side total calculation
    const badRes = await fetch(`${baseUrl}/api/reservations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "A", email: "bad", phone: "12", city: "" })
    });
    assert.strictEqual(badRes.status, 400);

    const createRes = await fetch(`${baseUrl}/api/reservations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Shaik Mohammad",
        email: "mohammadshaik5810@gmail.com",
        phone: "6302674184",
        city: "Hyderabad",
        editionId: "kairo-one",
        finishId: "slate",
        addonIds: ["monitor-riser", "cable-tray"],
        notes: "Ground floor delivery"
      })
    });
    assert.strictEqual(createRes.status, 201);
    const created = await createRes.json();
    // 48500 + 2500 (slate) + 3400 (riser) + 2200 (tray) = 56600
    assert.strictEqual(created.reservation.totalPrice, 56600);
    assert(created.reservation.id.startsWith("KRO-"));

    // 5. Reviews GET & POST
    const revCreate = await fetch(`${baseUrl}/api/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Rohan Verma",
        role: "Full-Stack Engineer, Pune",
        rating: 5,
        comment: "Whisper quiet fans and rock-solid timber build quality."
      })
    });
    assert.strictEqual(revCreate.status, 201);

    const revListRes = await fetch(`${baseUrl}/api/reviews`);
    const revList = await revListRes.json();
    assert(revList.reviews.some((r) => r.name === "Rohan Verma"));

    // 6. Contact inquiry POST
    const contactRes = await fetch(`${baseUrl}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Ayesha Khan",
        email: "ayesha@example.com",
        topic: "Custom Studio Order",
        message: "Looking for 4 Kairo One Studio pods for our design office."
      })
    });
    assert.strictEqual(contactRes.status, 201);
    const contactData = await contactRes.json();
    assert(contactData.ticketId.startsWith("INQ-"));

    // 7. Newsletter POST
    const subRes = await fetch(`${baseUrl}/api/newsletter`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "mohammadshaik5810@gmail.com" })
    });
    assert.strictEqual(subRes.status, 201);

    console.log("All Kairo backend & static serving tests passed!");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
