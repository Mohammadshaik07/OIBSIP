import React, { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../api";

const ORDER_STAGES = ["Order Received", "In Kitchen", "Sent to Delivery"];

export default function UserDashboard({ token, user, sseEvent }) {
  const [signatures, setSignatures] = useState([]);
  const [inventory, setInventory] = useState({ bases: [], sauces: [], cheeses: [], vegetables: [] });
  const [orders, setOrders] = useState([]);

  const [builderStep, setBuilderStep] = useState(1);
  const [orderType, setOrderType] = useState("custom");
  const [selectedSignature, setSelectedSignature] = useState(null);
  const [custom, setCustom] = useState({
    base: "",
    sauce: "",
    cheese: "",
    vegetables: [],
  });
  const [quantity, setQuantity] = useState(1);
  const [deliveryAddress, setDeliveryAddress] = useState("42 Indiranagar 100ft Road, Bengaluru");
  const [errorMsg, setErrorMsg] = useState("");
  const [statusNotice, setStatusNotice] = useState("");

  const [rzpSession, setRzpSession] = useState(null);
  const [payMethod, setPayMethod] = useState("upi");
  const [paying, setPaying] = useState(false);

  async function loadCatalogAndOrders() {
    try {
      const [catData, myData] = await Promise.all([
        apiRequest("/api/catalog"),
        apiRequest("/api/orders/my", { token }),
      ]);
      setSignatures(catData.signatures || []);
      setInventory(catData.inventory);
      setOrders(myData.orders || []);

      setCustom((prev) => ({
        base: prev.base || (catData.inventory.bases[0] ? catData.inventory.bases[0].code : ""),
        sauce: prev.sauce || (catData.inventory.sauces[0] ? catData.inventory.sauces[0].code : ""),
        cheese: prev.cheese || (catData.inventory.cheeses[0] ? catData.inventory.cheeses[0].code : ""),
        vegetables: prev.vegetables,
      }));
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  useEffect(() => {
    loadCatalogAndOrders();
  }, [token]);

  useEffect(() => {
    if (!sseEvent) return;
    if (sseEvent.type === "order_status_updated") {
      setOrders((prev) =>
        prev.map((o) =>
          o._id === sseEvent.payload.orderId ? { ...o, status: sseEvent.payload.status } : o
        )
      );
      setStatusNotice(`Order ${sseEvent.payload.orderNumber} updated to "${sseEvent.payload.status}"!`);
    } else if (sseEvent.type === "inventory_updated") {
      loadCatalogAndOrders();
    }
  }, [sseEvent]);

  const byCode = useMemo(() => {
    const map = new Map();
    [...inventory.bases, ...inventory.sauces, ...inventory.cheeses, ...inventory.vegetables].forEach(
      (item) => map.set(item.code, item)
    );
    return map;
  }, [inventory]);

  const selectedBase = byCode.get(custom.base);
  const selectedSauce = byCode.get(custom.sauce);
  const selectedCheese = byCode.get(custom.cheese);
  const selectedVeggies = custom.vegetables.map((c) => byCode.get(c)).filter(Boolean);

  const unitPrice = useMemo(() => {
    if (orderType === "signature" && selectedSignature) return selectedSignature.price;
    return (
      (selectedBase ? selectedBase.price : 0) +
      (selectedSauce ? selectedSauce.price : 0) +
      (selectedCheese ? selectedCheese.price : 0) +
      selectedVeggies.reduce((sum, v) => sum + v.price, 0)
    );
  }, [orderType, selectedSignature, selectedBase, selectedSauce, selectedCheese, selectedVeggies]);

  const totalPrice = unitPrice * quantity;

  function toggleVegetable(code) {
    setOrderType("custom");
    setSelectedSignature(null);
    setCustom((prev) => {
      const exists = prev.vegetables.includes(code);
      return {
        ...prev,
        vegetables: exists ? prev.vegetables.filter((v) => v !== code) : [...prev.vegetables, code],
      };
    });
  }

  function pickSignature(sig) {
    setOrderType("signature");
    setSelectedSignature(sig);
    setCustom({
      base: sig.recipe.base,
      sauce: sig.recipe.sauce,
      cheese: sig.recipe.cheese,
      vegetables: [...sig.recipe.vegetables],
    });
    setStatusNotice(`Selected "${sig.name}". Review summary and proceed to Razorpay Test Checkout.`);
  }

  async function openRazorpayCheckout(e) {
    e.preventDefault();
    setErrorMsg("");
    setStatusNotice("");
    if (!deliveryAddress.trim() || deliveryAddress.trim().length < 5) {
      setErrorMsg("Please enter a valid delivery address.");
      return;
    }

    try {
      const data = await apiRequest("/api/payments/razorpay-order", {
        method: "POST",
        token,
        body: {
          orderType,
          signatureId: selectedSignature ? selectedSignature.id : undefined,
          customization: custom,
          quantity,
        },
      });
      setRzpSession(data);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function completeTestPayment(simulateResult) {
    if (!rzpSession) return;
    setPaying(true);
    setErrorMsg("");
    try {
      const data = await apiRequest("/api/orders/checkout", {
        method: "POST",
        token,
        body: {
          orderType,
          signatureId: selectedSignature ? selectedSignature.id : undefined,
          customization: custom,
          quantity,
          deliveryAddress,
          razorpayOrderId: rzpSession.razorpayOrderId,
          simulateResult,
        },
      });
      setRzpSession(null);
      setStatusNotice(`Payment confirmed! Order ${data.order.orderNumber} is now Order Received.`);
      await loadCatalogAndOrders();
    } catch (err) {
      setRzpSession(null);
      setErrorMsg(err.message);
    } finally {
      setPaying(false);
    }
  }

  const sauceFill =
    custom.sauce === "sauce-alfredo"
      ? "#f3e8d2"
      : custom.sauce === "sauce-pesto"
      ? "#3f7d3a"
      : custom.sauce === "sauce-bbq"
      ? "#7c2d12"
      : "#d9483b";

  return (
    <div className="container main-workspace">
      {statusNotice && <div className="status-pill">{statusNotice}</div>}
      {errorMsg && <p className="feedback is-error">{errorMsg}</p>}

      {/* Available Signature Pizza Varieties */}
      <section className="section-card">
        <div className="section-top">
          <div>
            <span className="eyebrow">Chef Curated Menu</span>
            <h2>Available Pizza Varieties</h2>
          </div>
          <span className="muted">Signed in as {user.name}</span>
        </div>

        <div className="pizzas-grid">
          {signatures.map((sig) => (
            <article key={sig.id} className="pizza-card">
              <span className="pizza-badge">{sig.badge}</span>
              <h3>{sig.name}</h3>
              <p className="muted">{sig.tagline}</p>
              <div className="pizza-price">&#8377;{sig.price}</div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ marginTop: "auto" }}
                onClick={() => pickSignature(sig)}
              >
                Load into Order Summary
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* 4-Step Custom Pizza Builder + Order Summary */}
      <section className="section-card">
        <div className="section-top">
          <div>
            <span className="eyebrow">Interactive 4-Step Configurator</span>
            <h2>Custom Pizza Builder</h2>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setOrderType("custom");
              setSelectedSignature(null);
            }}
          >
            Custom Mode ({orderType === "custom" ? "Active" : "Switch"})
          </button>
        </div>

        <div className="builder-layout">
          <div style={{ display: "grid", gap: "1rem" }}>
            <div className="steps-bar">
              {[
                { id: 1, label: "1. Base (5)" },
                { id: 2, label: "2. Sauce (5)" },
                { id: 3, label: "3. Cheese" },
                { id: 4, label: "4. Veggies" },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`step-chip ${builderStep === s.id ? "is-active" : ""}`}
                  onClick={() => setBuilderStep(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {builderStep === 1 && (
              <div className="options-grid">
                {inventory.bases.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    disabled={item.stock < quantity}
                    className={`option-card ${custom.base === item.code ? "is-selected" : ""}`}
                    onClick={() => {
                      setOrderType("custom");
                      setSelectedSignature(null);
                      setCustom((p) => ({ ...p, base: item.code }));
                    }}
                  >
                    <div className="option-top">
                      <span>{item.name}</span>
                      <span>&#8377;{item.price}</span>
                    </div>
                    <span className="muted" style={{ fontSize: "0.8rem" }}>{item.description}</span>
                    <span className={`stock-tag ${item.stock < 20 ? "is-low" : ""}`}>
                      {item.stock} in stock
                    </span>
                  </button>
                ))}
              </div>
            )}

            {builderStep === 2 && (
              <div className="options-grid">
                {inventory.sauces.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    disabled={item.stock < quantity}
                    className={`option-card ${custom.sauce === item.code ? "is-selected" : ""}`}
                    onClick={() => {
                      setOrderType("custom");
                      setSelectedSignature(null);
                      setCustom((p) => ({ ...p, sauce: item.code }));
                    }}
                  >
                    <div className="option-top">
                      <span>{item.name}</span>
                      <span>&#8377;{item.price}</span>
                    </div>
                    <span className="muted" style={{ fontSize: "0.8rem" }}>{item.description}</span>
                    <span className={`stock-tag ${item.stock < 20 ? "is-low" : ""}`}>
                      {item.stock} in stock
                    </span>
                  </button>
                ))}
              </div>
            )}

            {builderStep === 3 && (
              <div className="options-grid">
                {inventory.cheeses.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    disabled={item.stock < quantity}
                    className={`option-card ${custom.cheese === item.code ? "is-selected" : ""}`}
                    onClick={() => {
                      setOrderType("custom");
                      setSelectedSignature(null);
                      setCustom((p) => ({ ...p, cheese: item.code }));
                    }}
                  >
                    <div className="option-top">
                      <span>{item.name}</span>
                      <span>&#8377;{item.price}</span>
                    </div>
                    <span className="muted" style={{ fontSize: "0.8rem" }}>{item.description}</span>
                    <span className={`stock-tag ${item.stock < 20 ? "is-low" : ""}`}>
                      {item.stock} in stock
                    </span>
                  </button>
                ))}
              </div>
            )}

            {builderStep === 4 && (
              <div className="options-grid">
                {inventory.vegetables.map((item) => {
                  const chosen = custom.vegetables.includes(item.code);
                  return (
                    <button
                      key={item.code}
                      type="button"
                      disabled={item.stock < quantity}
                      className={`option-card ${chosen ? "is-selected" : ""}`}
                      onClick={() => toggleVegetable(item.code)}
                    >
                      <div className="option-top">
                        <span>{chosen ? "✓ " : ""}{item.name}</span>
                        <span>+&#8377;{item.price}</span>
                      </div>
                      <span className="muted" style={{ fontSize: "0.8rem" }}>{item.description}</span>
                      <span className={`stock-tag ${item.stock < 20 ? "is-low" : ""}`}>
                        {item.stock} in stock
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={builderStep === 1}
                onClick={() => setBuilderStep((s) => Math.max(1, s - 1))}
              >
                &larr; Previous Step
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={builderStep === 4}
                onClick={() => setBuilderStep((s) => Math.min(4, s + 1))}
              >
                Next Step &rarr;
              </button>
            </div>
          </div>

          {/* Order Summary Before Payment */}
          <form className="summary-box" onSubmit={openRazorpayCheckout}>
            <h3>Order Summary</h3>

            <svg viewBox="0 0 180 180" className="pizza-svg" aria-hidden="true">
              <circle cx="90" cy="90" r="82" fill="#d9a05b" stroke="#b97b38" strokeWidth="6" />
              <circle cx="90" cy="90" r="68" fill={sauceFill} />
              <circle cx="90" cy="90" r="60" fill="#fde68a" opacity="0.88" />
              {custom.vegetables.includes("veg-peppers") && (
                <g fill="#ef4444"><circle cx="65" cy="70" r="6" /><circle cx="118" cy="82" r="6" /><circle cx="84" cy="122" r="6" /></g>
              )}
              {custom.vegetables.includes("veg-olives") && (
                <g fill="#1e1b18"><circle cx="105" cy="60" r="5" /><circle cx="62" cy="108" r="5" /><circle cx="114" cy="116" r="5" /></g>
              )}
              {custom.vegetables.includes("veg-spinach") && (
                <g fill="#15803d"><ellipse cx="88" cy="66" rx="7" ry="4" /><ellipse cx="76" cy="92" rx="7" ry="4" /><ellipse cx="106" cy="98" rx="7" ry="4" /></g>
              )}
              {custom.vegetables.includes("veg-corn") && (
                <g fill="#f59e0b"><circle cx="92" cy="86" r="4" /><circle cx="72" cy="84" r="4" /><circle cx="98" cy="112" r="4" /></g>
              )}
              {custom.vegetables.includes("veg-jalapenos") && (
                <g fill="#22c55e"><circle cx="116" cy="68" r="4.5" /><circle cx="58" cy="90" r="4.5" /></g>
              )}
            </svg>

            <div className="summary-rows">
              <div className="summary-row">
                <span>Selection</span>
                <strong>{orderType === "signature" && selectedSignature ? selectedSignature.name : "Custom Pizza"}</strong>
              </div>
              <div className="summary-row">
                <span>Base</span>
                <span>{selectedBase ? selectedBase.name : "—"}</span>
              </div>
              <div className="summary-row">
                <span>Sauce</span>
                <span>{selectedSauce ? selectedSauce.name : "—"}</span>
              </div>
              <div className="summary-row">
                <span>Cheese</span>
                <span>{selectedCheese ? selectedCheese.name : "—"}</span>
              </div>
              <div className="summary-row">
                <span>Veggies</span>
                <span>{selectedVeggies.length > 0 ? selectedVeggies.map((v) => v.name).join(", ") : "None"}</span>
              </div>
            </div>

            <div className="field">
              <label htmlFor="qty-input">Quantity</label>
              <input
                id="qty-input"
                type="number"
                min="1"
                max="10"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
              />
            </div>

            <div className="field">
              <label htmlFor="delivery-address">Delivery Address</label>
              <input
                id="delivery-address"
                type="text"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                required
              />
            </div>

            <div className="summary-row" style={{ borderBottom: "none", fontSize: "1.05rem" }}>
              <strong>Total Payable</strong>
              <strong style={{ color: "#f59e0b" }}>&#8377;{totalPrice}</strong>
            </div>

            <button type="submit" className="btn btn-primary btn-full">
              Pay &#8377;{totalPrice} via Razorpay (Test Mode)
            </button>
          </form>
        </div>
      </section>

      {/* Real-Time Order Tracking */}
      <section className="section-card">
        <div className="section-top">
          <div>
            <span className="eyebrow">Live SSE Updates</span>
            <h2>Your Orders &amp; Kitchen Status</h2>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadCatalogAndOrders}>
            Refresh
          </button>
        </div>

        {orders.length === 0 ? (
          <p className="muted">No orders placed yet. Build a pizza above to track it live!</p>
        ) : (
          <div className="orders-list">
            {orders.map((ord) => {
              const stageIdx = ORDER_STAGES.indexOf(ord.status);
              return (
                <article key={ord._id} className="order-card">
                  <div className="order-head">
                    <div>
                      <strong>{ord.orderNumber}</strong> &middot; {ord.pizzaTitle} (&times;{ord.quantity})
                      <div className="muted" style={{ fontSize: "0.82rem" }}>
                        {ord.customization.base?.name} · {ord.customization.sauce?.name} · {ord.customization.cheese?.name}
                        {ord.customization.vegetables?.length
                          ? ` · ${ord.customization.vegetables.map((v) => v.name).join(", ")}`
                          : ""}
                      </div>
                    </div>
                    <strong style={{ color: "#f59e0b" }}>&#8377;{ord.totalAmount}</strong>
                  </div>

                  <div className="tracker-steps">
                    {ORDER_STAGES.map((stage, i) => (
                      <div key={stage} className={`tracker-step ${i <= stageIdx ? "is-done" : ""}`}>
                        {i <= stageIdx ? "✓ " : ""}{stage}
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Razorpay Test Mode Modal */}
      {rzpSession && (
        <div className="modal-backdrop">
          <div className="rzp-modal" role="dialog" aria-modal="true" aria-label="Razorpay Test Checkout">
            <div className="rzp-header">
              <div>
                <div style={{ fontSize: "0.75rem", opacity: 0.85 }}>RAZORPAY TEST MODE</div>
                <strong>CrustCraft Artisan Pizza</strong>
              </div>
              <span>{rzpSession.razorpayOrderId}</span>
            </div>
            <div className="rzp-body">
              <div>
                <div style={{ fontSize: "0.82rem", color: "#475569" }}>Amount Payable</div>
                <div className="rzp-amount">&#8377;{rzpSession.amountInr}.00</div>
              </div>

              <div className="tabs-row">
                {["upi", "card", "netbanking"].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`btn btn-sm ${payMethod === m ? "btn-primary" : "btn-secondary"}`}
                    onClick={() => setPayMethod(m)}
                  >
                    {m.toUpperCase()}
                  </button>
                ))}
              </div>

              <p style={{ fontSize: "0.82rem", color: "#475569" }}>
                Sandbox checkout simulation ({payMethod.toUpperCase()}). Click <strong>Success</strong> to confirm payment and notify the kitchen.
              </p>

              <div className="rzp-actions">
                <button
                  type="button"
                  className="btn btn-basil"
                  disabled={paying}
                  onClick={() => completeTestPayment("success")}
                >
                  {paying ? "Confirming..." : "Success"}
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={paying}
                  onClick={() => completeTestPayment("failed")}
                >
                  Cancel / Fail
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
