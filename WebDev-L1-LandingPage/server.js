const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PUBLIC_DIR = __dirname;
const DEFAULT_DATA_FILE = path.join(__dirname, "data", "store.json");
const MAX_BODY_BYTES = 1024 * 1024;
const BATCH_TOTAL_SLOTS = 50;

const CATALOG = {
  editions: [
    {
      id: "desk-hood",
      name: "Kairo Desk Hood",
      tag: "Compact",
      basePrice: 29900,
      leadTimeDays: 7,
      summary: "Clamps onto any existing 120-160 cm desk for instant acoustic framing."
    },
    {
      id: "kairo-one",
      name: "Kairo One Studio",
      tag: "Most Popular",
      basePrice: 48500,
      leadTimeDays: 10,
      summary: "Complete standalone acoustic desk sanctuary with full power hub."
    },
    {
      id: "studio-pro",
      name: "Kairo Studio Pro",
      tag: "Dual Team",
      basePrice: 74000,
      leadTimeDays: 14,
      summary: "Extended 165 cm studio bay with dual acoustic wings and monitor arm."
    }
  ],
  finishes: [
    { id: "pine", name: "Walnut Veneer · Pine Acoustic Felt", surcharge: 0 },
    { id: "slate", name: "Smoked Ash · Midnight Slate Felt", surcharge: 2500 },
    { id: "terracotta", name: "Natural Oak · Warm Clay Felt", surcharge: 1500 }
  ],
  addons: [
    { id: "monitor-riser", name: "Walnut Monitor Riser", price: 3400 },
    { id: "privacy-wings", name: "Dual Acoustic Wings", price: 6500 },
    { id: "headphone-dock", name: "Magnetic Headphone Dock", price: 1800 },
    { id: "cable-tray", name: "Concealed Cable Tray", price: 2200 }
  ]
};

const SEED_REVIEWS = [
  {
    id: "rev-1",
    name: "Ananya Rao",
    role: "Staff Product Designer, Bengaluru",
    rating: 5,
    comment:
      "My desk sits three metres from a busy street. Inside Kairo One, client calls sound like I am in a soundproof booth and my afternoon focus doubled.",
    createdAt: "2026-11-12T09:30:00.000Z"
  },
  {
    id: "rev-2",
    name: "Daniel Mercer",
    role: "Software Architect, Manchester",
    rating: 5,
    comment:
      "Assembly took twelve minutes by myself. The hidden power channel cured my cable mess instantly, and the overhead circadian light makes evening reading effortless.",
    createdAt: "2026-11-24T14:15:00.000Z"
  },
  {
    id: "rev-3",
    name: "Meera Krishnan",
    role: "Studio Director, Studio Neev",
    rating: 5,
    comment:
      "We outfitted six corners of our architecture office with Kairo pods. Clients always ask where they came from — they look and feel like bespoke joinery.",
    createdAt: "2026-12-03T11:00:00.000Z"
  }
];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function createDefaultStore() {
  return {
    reservations: [
      {
        id: "KRO-84219A",
        firstName: "Aarav",
        city: "Bengaluru",
        editionId: "kairo-one",
        editionName: "Kairo One Studio",
        finishId: "pine",
        finishName: "Walnut Veneer · Pine Acoustic Felt",
        addons: ["Walnut Monitor Riser"],
        totalPrice: 51900,
        createdAt: "2026-12-08T10:15:00.000Z"
      },
      {
        id: "KRO-73104B",
        firstName: "Priya",
        city: "Hyderabad",
        editionId: "studio-pro",
        editionName: "Kairo Studio Pro",
        finishId: "slate",
        finishName: "Smoked Ash · Midnight Slate Felt",
        addons: ["Dual Acoustic Wings", "Concealed Cable Tray"],
        totalPrice: 85200,
        createdAt: "2026-12-09T16:40:00.000Z"
      }
    ],
    reviews: [...SEED_REVIEWS],
    contacts: [],
    subscribers: []
  };
}

function ensureStore(dataFile) {
  const dir = path.dirname(dataFile);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify(createDefaultStore(), null, 2), "utf8");
  }
}

function readStore(dataFile) {
  ensureStore(dataFile);
  try {
    const raw = fs.readFileSync(dataFile, "utf8");
    const parsed = JSON.parse(raw);
    return {
      reservations: Array.isArray(parsed.reservations) ? parsed.reservations : [],
      reviews: Array.isArray(parsed.reviews) && parsed.reviews.length ? parsed.reviews : [...SEED_REVIEWS],
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
      subscribers: Array.isArray(parsed.subscribers) ? parsed.subscribers : []
    };
  } catch {
    return createDefaultStore();
  }
}

function writeStore(dataFile, store) {
  ensureStore(dataFile);
  fs.writeFileSync(dataFile, JSON.stringify(store, null, 2), "utf8");
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];

    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Payload too large"), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8").trim();
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(Object.assign(new Error("Invalid JSON request body"), { statusCode: 400 }));
      }
    });

    req.on("error", (err) => reject(err));
  });
}

function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function cleanText(value, maxLen = 400) {
  return typeof value === "string" ? value.trim().slice(0, maxLen) : "";
}

function formatPublicReservation(item) {
  return {
    id: item.id,
    firstName: item.firstName,
    city: item.city,
    editionId: item.editionId,
    editionName: item.editionName,
    finishId: item.finishId,
    finishName: item.finishName,
    addons: item.addons,
    totalPrice: item.totalPrice,
    createdAt: item.createdAt
  };
}

function serveStaticFile(reqPath, res) {
  const safePath = reqPath === "/" ? "/index.html" : reqPath;
  const resolved = path.resolve(PUBLIC_DIR, "." + safePath);

  if (resolved !== PUBLIC_DIR && !resolved.startsWith(PUBLIC_DIR + path.sep)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  // Block direct static access to server/store/test internals
  const rel = path.relative(PUBLIC_DIR, resolved).replace(/\\/g, "/");
  if (
    rel.startsWith("data/") ||
    rel === "server.js" ||
    rel === "test-api.js" ||
    rel === "package.json" ||
    rel.startsWith(".")
  ) {
    sendJson(res, 404, { error: "Not found" });
    return;
  }

  fs.stat(resolved, (err, stats) => {
    if (err || !stats.isFile()) {
      sendJson(res, 404, { error: "File not found" });
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin"
    });
    fs.createReadStream(resolved).pipe(res);
  });
}

function createAppServer(options = {}) {
  const dataFile = options.dataFile || DEFAULT_DATA_FILE;
  ensureStore(dataFile);

  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (req.method === "GET" && pathname === "/api/health") {
      sendJson(res, 200, {
        status: "ok",
        service: "kairo-backend",
        timestamp: new Date().toISOString()
      });
      return;
    }

    if (req.method === "GET" && pathname === "/api/editions") {
      const store = readStore(dataFile);
      const bookedCount = store.reservations.length;
      const remainingSlots = Math.max(0, BATCH_TOTAL_SLOTS - bookedCount);
      sendJson(res, 200, {
        catalog: CATALOG,
        batch: {
          name: "Batch 04 · Spring 2027",
          totalSlots: BATCH_TOTAL_SLOTS,
          bookedSlots: bookedCount,
          remainingSlots
        }
      });
      return;
    }

    if (req.method === "GET" && pathname === "/api/reservations") {
      const store = readStore(dataFile);
      const recent = store.reservations.slice(-6).reverse().map(formatPublicReservation);
      sendJson(res, 200, {
        totalBooked: store.reservations.length,
        remainingSlots: Math.max(0, BATCH_TOTAL_SLOTS - store.reservations.length),
        recent
      });
      return;
    }

    if (req.method === "POST" && pathname === "/api/reservations") {
      try {
        const body = await readJsonBody(req);
        const fullName = cleanText(body.name, 80);
        const email = cleanText(body.email, 120);
        const phone = cleanText(body.phone, 24);
        const city = cleanText(body.city, 60);
        const notes = cleanText(body.notes, 300);

        const edition = CATALOG.editions.find((e) => e.id === body.editionId);
        const finish = CATALOG.finishes.find((f) => f.id === body.finishId);
        const addonIds = Array.isArray(body.addonIds) ? body.addonIds : [];
        const selectedAddons = CATALOG.addons.filter((a) => addonIds.includes(a.id));

        if (!fullName || fullName.length < 2) {
          sendJson(res, 400, { error: "Please enter your full name (at least 2 characters)." });
          return;
        }
        if (!isValidEmail(email)) {
          sendJson(res, 400, { error: "Please provide a valid email address." });
          return;
        }
        if (!phone || phone.replace(/\D/g, "").length < 7) {
          sendJson(res, 400, { error: "Please provide a valid contact phone number." });
          return;
        }
        if (!city || city.length < 2) {
          sendJson(res, 400, { error: "Please enter your delivery city." });
          return;
        }
        if (!edition || !finish) {
          sendJson(res, 400, { error: "Please select a valid Kairo edition and finish." });
          return;
        }

        const store = readStore(dataFile);
        if (store.reservations.length >= BATCH_TOTAL_SLOTS) {
          sendJson(res, 409, { error: "Batch 04 allocation is currently full." });
          return;
        }

        const addonsTotal = selectedAddons.reduce((sum, item) => sum + item.price, 0);
        const totalPrice = edition.basePrice + finish.surcharge + addonsTotal;
        const referenceId = `KRO-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

        const newRecord = {
          id: referenceId,
          firstName: fullName.split(/\s+/)[0],
          fullName,
          email,
          phone,
          city,
          notes,
          editionId: edition.id,
          editionName: edition.name,
          finishId: finish.id,
          finishName: finish.name,
          addons: selectedAddons.map((a) => a.name),
          totalPrice,
          leadTimeDays: edition.leadTimeDays,
          createdAt: new Date().toISOString()
        };

        store.reservations.push(newRecord);
        writeStore(dataFile, store);

        sendJson(res, 201, {
          message: "Reservation confirmed",
          reservation: formatPublicReservation(newRecord),
          leadTimeDays: edition.leadTimeDays,
          remainingSlots: Math.max(0, BATCH_TOTAL_SLOTS - store.reservations.length)
        });
      } catch (err) {
        sendJson(res, err.statusCode || 500, { error: err.message || "Server error" });
      }
      return;
    }

    if (req.method === "GET" && pathname === "/api/reviews") {
      const store = readStore(dataFile);
      sendJson(res, 200, {
        reviews: [...store.reviews].reverse()
      });
      return;
    }

    if (req.method === "POST" && pathname === "/api/reviews") {
      try {
        const body = await readJsonBody(req);
        const name = cleanText(body.name, 60);
        const role = cleanText(body.role, 80);
        const comment = cleanText(body.comment, 360);
        const rating = Number(body.rating);

        if (!name || name.length < 2) {
          sendJson(res, 400, { error: "Please enter your name." });
          return;
        }
        if (!role || role.length < 2) {
          sendJson(res, 400, { error: "Please enter your role and city." });
          return;
        }
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
          sendJson(res, 400, { error: "Rating must be between 1 and 5 stars." });
          return;
        }
        if (!comment || comment.length < 10) {
          sendJson(res, 400, { error: "Review comment must be at least 10 characters." });
          return;
        }

        const store = readStore(dataFile);
        const review = {
          id: `rev-${crypto.randomBytes(3).toString("hex")}`,
          name,
          role,
          rating,
          comment,
          createdAt: new Date().toISOString()
        };

        store.reviews.push(review);
        writeStore(dataFile, store);

        sendJson(res, 201, { message: "Review published", review });
      } catch (err) {
        sendJson(res, err.statusCode || 500, { error: err.message || "Server error" });
      }
      return;
    }

    if (req.method === "POST" && pathname === "/api/contact") {
      try {
        const body = await readJsonBody(req);
        const name = cleanText(body.name, 80);
        const email = cleanText(body.email, 120);
        const topic = cleanText(body.topic, 80) || "General Inquiry";
        const message = cleanText(body.message, 600);

        if (!name || name.length < 2) {
          sendJson(res, 400, { error: "Please enter your name." });
          return;
        }
        if (!isValidEmail(email)) {
          sendJson(res, 400, { error: "Please enter a valid email address." });
          return;
        }
        if (!message || message.length < 8) {
          sendJson(res, 400, { error: "Please share a message of at least 8 characters." });
          return;
        }

        const store = readStore(dataFile);
        const ticketId = `INQ-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
        store.contacts.push({
          id: ticketId,
          name,
          email,
          topic,
          message,
          createdAt: new Date().toISOString()
        });
        writeStore(dataFile, store);

        sendJson(res, 201, {
          message: "Inquiry received by Shaik Mohammad & Kairo Studio.",
          ticketId
        });
      } catch (err) {
        sendJson(res, err.statusCode || 500, { error: err.message || "Server error" });
      }
      return;
    }

    if (req.method === "POST" && pathname === "/api/newsletter") {
      try {
        const body = await readJsonBody(req);
        const email = cleanText(body.email, 120).toLowerCase();

        if (!isValidEmail(email)) {
          sendJson(res, 400, { error: "Please enter a valid email address." });
          return;
        }

        const store = readStore(dataFile);
        const alreadySubscribed = store.subscribers.some((s) => s.email === email);
        if (!alreadySubscribed) {
          store.subscribers.push({ email, createdAt: new Date().toISOString() });
          writeStore(dataFile, store);
        }

        sendJson(res, 201, {
          message: alreadySubscribed
            ? "You are already subscribed — sizing guide link refreshed."
            : "Sizing guide & Batch 04 alerts sent to your email.",
          alreadySubscribed
        });
      } catch (err) {
        sendJson(res, err.statusCode || 500, { error: err.message || "Server error" });
      }
      return;
    }

    if (pathname.startsWith("/api/")) {
      sendJson(res, 404, { error: "API endpoint not found" });
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      sendJson(res, 405, { error: "Method not allowed" });
      return;
    }

    serveStaticFile(pathname, res);
  });
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  const server = createAppServer();
  server.listen(PORT, () => {
    console.log(`Kairo workspace app & backend running at http://localhost:${PORT}`);
  });
}

module.exports = { createAppServer, CATALOG };
