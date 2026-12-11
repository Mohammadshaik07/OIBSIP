const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { UserModel, InventoryModel, OrderModel, OutboxModel } = require("./models");

const SEED_INVENTORY = [
  // 5 Pizza Bases
  { code: "base-classic", name: "Classic Hand-Tossed", category: "base", price: 149, stock: 34, description: "48-hour cold-fermented sourdough crust" },
  { code: "base-neapolitan", name: "Thin Neapolitan", category: "base", price: 169, stock: 26, description: "Light blistered wood-fired edge" },
  { code: "base-wheat", name: "Whole Wheat Multigrain", category: "base", price: 179, stock: 23, description: "Stone-ground wheat with toasted seeds" },
  { code: "base-cheeseburst", name: "Cheese-Burst Stuffed Crust", category: "base", price: 219, stock: 21, description: "Molten cheddar-mozzarella rim" },
  { code: "base-glutenfree", name: "Gluten-Free Cauliflower", category: "base", price: 229, stock: 18, description: "Crisp artisanal gluten-free base" },

  // 5 Sauces
  { code: "sauce-marinara", name: "San Marzano Marinara", category: "sauce", price: 45, stock: 42, description: "Slow-simmered plum tomato & oregano" },
  { code: "sauce-bbq", name: "Smoky Chipotle BBQ", category: "sauce", price: 55, stock: 32, description: "Hickory-smoked sweet & tangy glaze" },
  { code: "sauce-alfredo", name: "Creamy Garlic Alfredo", category: "sauce", price: 65, stock: 29, description: "Roasted garlic parmesan cream" },
  { code: "sauce-pesto", name: "Fresh Basil Pesto", category: "sauce", price: 75, stock: 24, description: "Sweet basil, pine nuts & olive oil" },
  { code: "sauce-periperi", name: "Fiery Peri-Peri", category: "sauce", price: 60, stock: 27, description: "Spiced bird's-eye chili & citrus" },

  // Cheeses
  { code: "cheese-mozzarella", name: "Fresh Buffalo Mozzarella", category: "cheese", price: 85, stock: 46, description: "Creamy hand-stretched fior di latte" },
  { code: "cheese-cheddar", name: "Aged Sharp Cheddar", category: "cheese", price: 90, stock: 35, description: "Rich golden mature cheddar blend" },
  { code: "cheese-gouda", name: "Smoked Dutch Gouda", category: "cheese", price: 105, stock: 25, description: "Nutty beechwood-smoked cheese" },
  { code: "cheese-vegan", name: "Vegan Cashew Mozzarella", category: "cheese", price: 115, stock: 22, description: "100% plant-based smooth melt" },

  // Vegetables (multi-select)
  { code: "veg-peppers", name: "Tri-Colour Bell Peppers", category: "vegetable", price: 30, stock: 50, description: "Crisp roasted sweet peppers" },
  { code: "veg-onions", name: "Caramelised Red Onions", category: "vegetable", price: 25, stock: 48, description: "Sweet balsamic-glazed onion rings" },
  { code: "veg-olives", name: "Kalamata Black Olives", category: "vegetable", price: 40, stock: 39, description: "Brined Mediterranean sliced olives" },
  { code: "veg-spinach", name: "Baby Spinach", category: "vegetable", price: 30, stock: 36, description: "Tender organic garden leaves" },
  { code: "veg-corn", name: "Charred Sweet Corn", category: "vegetable", price: 30, stock: 44, description: "Fire-roasted golden kernels" },
  { code: "veg-jalapenos", name: "Pickled Jalapeños", category: "vegetable", price: 35, stock: 33, description: "Zesty crisp chili slices" },
  { code: "veg-mushrooms", name: "Herb Roasted Mushrooms", category: "vegetable", price: 45, stock: 38, description: "Thyme-seared cremini mushrooms" },
];

const SIGNATURE_PIZZAS = [
  {
    id: "sig-margherita",
    name: "Artisan Margherita Classico",
    tagline: "San Marzano tomatoes, buffalo mozzarella, sweet basil",
    price: 349,
    badge: "Bestseller",
    recipe: {
      base: "base-neapolitan",
      sauce: "sauce-marinara",
      cheese: "cheese-mozzarella",
      vegetables: ["veg-spinach"],
    },
  },
  {
    id: "sig-farmhouse",
    name: "Garden Farmhouse Feast",
    tagline: "Crisp bell peppers, roasted mushrooms, sweet corn & red onions",
    price: 429,
    badge: "Chef's Pick",
    recipe: {
      base: "base-classic",
      sauce: "sauce-marinara",
      cheese: "cheese-mozzarella",
      vegetables: ["veg-peppers", "veg-mushrooms", "veg-corn", "veg-onions"],
    },
  },
  {
    id: "sig-periperi",
    name: "Smoky Peri-Peri Blaze",
    tagline: "Fiery peri-peri glaze, jalapeños, olives & aged cheddar",
    price: 459,
    badge: "Spicy",
    recipe: {
      base: "base-cheeseburst",
      sauce: "sauce-periperi",
      cheese: "cheese-cheddar",
      vegetables: ["veg-jalapenos", "veg-olives", "veg-onions"],
    },
  },
  {
    id: "sig-pesto",
    name: "Mediterranean Pesto Verde",
    tagline: "Basil pesto, Kalamata olives, baby spinach & smoked gouda",
    price: 469,
    badge: "Gourmet",
    recipe: {
      base: "base-wheat",
      sauce: "sauce-pesto",
      cheese: "cheese-gouda",
      vegetables: ["veg-olives", "veg-spinach", "veg-peppers"],
    },
  },
];

function createDataStore({ dataDir }) {
  let usingMongo = false;
  const dbPath = path.join(dataDir, "db.json");
  let localState = null;

  function ensureLocalDb() {
    fs.mkdirSync(dataDir, { recursive: true });
    if (fs.existsSync(dbPath)) {
      localState = JSON.parse(fs.readFileSync(dbPath, "utf8"));
    } else {
      localState = {
        settings: { lowStockThreshold: Number(process.env.LOW_STOCK_THRESHOLD) || 20 },
        users: [],
        inventory: [],
        orders: [],
        outbox: [],
      };
      saveLocalDb();
    }
  }

  function saveLocalDb() {
    fs.writeFileSync(dbPath, JSON.stringify(localState, null, 2), "utf8");
  }

  async function init() {
    const uri = (process.env.MONGODB_URI || "").trim();
    if (uri) {
      try {
        await mongoose.connect(uri, { serverSelectionTimeoutMS: 3500 });
        usingMongo = true;
      } catch (err) {
        console.warn("MongoDB connection failed, falling back to local JSON store:", err.message);
        usingMongo = false;
      }
    }

    if (!usingMongo) {
      ensureLocalDb();
    }

    await seedAdminAndInventory();
    return { mode: usingMongo ? "mongodb" : "local-json" };
  }

  async function seedAdminAndInventory() {
    const adminEmail = (process.env.ADMIN_EMAIL || "admin@crustcraft.local").toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || "AdminPizza#2026";
    const adminName = process.env.ADMIN_NAME || "CrustCraft Manager";

    if (usingMongo) {
      const existingAdmin = await UserModel.findOne({ email: adminEmail });
      if (!existingAdmin) {
        const passwordHash = await bcrypt.hash(adminPassword, 10);
        await UserModel.create({
          name: adminName,
          email: adminEmail,
          passwordHash,
          role: "admin",
          verified: true,
        });
      }
      const invCount = await InventoryModel.countDocuments();
      if (invCount === 0) {
        await InventoryModel.insertMany(SEED_INVENTORY);
      }
      return;
    }

    if (!localState.users.some((u) => u.email === adminEmail)) {
      const passwordHash = await bcrypt.hash(adminPassword, 10);
      localState.users.push({
        _id: crypto.randomUUID(),
        name: adminName,
        email: adminEmail,
        passwordHash,
        role: "admin",
        verified: true,
        verificationToken: null,
        resetToken: null,
        resetExpiresAt: null,
        createdAt: new Date().toISOString(),
      });
    }

    if (localState.inventory.length === 0) {
      localState.inventory = SEED_INVENTORY.map((item) => ({
        _id: crypto.randomUUID(),
        ...item,
        lastLowAlertStock: null,
        updatedAt: new Date().toISOString(),
      }));
    }
    saveLocalDb();
  }

  async function getSettings() {
    if (usingMongo) {
      return { lowStockThreshold: Number(process.env.LOW_STOCK_THRESHOLD) || 20 };
    }
    return localState.settings;
  }

  async function updateSettings(patch) {
    if (usingMongo) {
      if (typeof patch.lowStockThreshold === "number") {
        process.env.LOW_STOCK_THRESHOLD = String(patch.lowStockThreshold);
      }
      return getSettings();
    }
    localState.settings = { ...localState.settings, ...patch };
    saveLocalDb();
    return localState.settings;
  }

  async function findUserByEmail(email) {
    const norm = email.toLowerCase();
    if (usingMongo) return UserModel.findOne({ email: norm }).lean();
    return localState.users.find((u) => u.email === norm) || null;
  }

  async function findUserByVerificationToken(token) {
    if (usingMongo) return UserModel.findOne({ verificationToken: token }).lean();
    return localState.users.find((u) => u.verificationToken === token) || null;
  }

  async function findUserByResetToken(token) {
    if (usingMongo) return UserModel.findOne({ resetToken: token }).lean();
    return localState.users.find((u) => u.resetToken === token) || null;
  }

  async function createUser(data) {
    if (usingMongo) {
      const created = await UserModel.create(data);
      return created.toObject();
    }
    const user = {
      _id: crypto.randomUUID(),
      ...data,
      createdAt: new Date().toISOString(),
    };
    localState.users.push(user);
    saveLocalDb();
    return user;
  }

  async function updateUser(email, patch) {
    const norm = email.toLowerCase();
    if (usingMongo) {
      return UserModel.findOneAndUpdate({ email: norm }, { $set: patch }, { new: true }).lean();
    }
    const idx = localState.users.findIndex((u) => u.email === norm);
    if (idx === -1) return null;
    localState.users[idx] = { ...localState.users[idx], ...patch };
    saveLocalDb();
    return localState.users[idx];
  }

  async function listInventory() {
    if (usingMongo) return InventoryModel.find({}).sort({ category: 1, name: 1 }).lean();
    return [...localState.inventory].sort((a, b) =>
      a.category === b.category ? a.name.localeCompare(b.name) : a.category.localeCompare(b.category)
    );
  }

  async function getInventoryByCodes(codes) {
    if (usingMongo) return InventoryModel.find({ code: { $in: codes } }).lean();
    return localState.inventory.filter((item) => codes.includes(item.code));
  }

  async function updateInventoryItem(code, patch) {
    if (usingMongo) {
      return InventoryModel.findOneAndUpdate({ code }, { $set: patch }, { new: true }).lean();
    }
    const idx = localState.inventory.findIndex((item) => item.code === code);
    if (idx === -1) return null;
    localState.inventory[idx] = {
      ...localState.inventory[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    saveLocalDb();
    return localState.inventory[idx];
  }

  async function decrementStock(code, amount) {
    if (usingMongo) {
      return InventoryModel.findOneAndUpdate(
        { code, stock: { $gte: amount } },
        { $inc: { stock: -amount } },
        { new: true }
      ).lean();
    }
    const idx = localState.inventory.findIndex((item) => item.code === code);
    if (idx === -1 || localState.inventory[idx].stock < amount) return null;
    localState.inventory[idx].stock -= amount;
    localState.inventory[idx].updatedAt = new Date().toISOString();
    saveLocalDb();
    return localState.inventory[idx];
  }

  async function createOrder(orderData) {
    if (usingMongo) {
      const created = await OrderModel.create(orderData);
      return created.toObject();
    }
    const order = {
      _id: crypto.randomUUID(),
      ...orderData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    localState.orders.unshift(order);
    saveLocalDb();
    return order;
  }

  async function listOrdersByUser(userId) {
    if (usingMongo) return OrderModel.find({ userId }).sort({ createdAt: -1 }).lean();
    return localState.orders.filter((o) => o.userId === userId);
  }

  async function listAllOrders() {
    if (usingMongo) return OrderModel.find({}).sort({ createdAt: -1 }).lean();
    return [...localState.orders];
  }

  async function updateOrderStatus(orderId, status) {
    if (usingMongo) {
      return OrderModel.findOneAndUpdate(
        { _id: orderId },
        { $set: { status } },
        { new: true }
      ).lean();
    }
    const idx = localState.orders.findIndex((o) => o._id === orderId || o.orderNumber === orderId);
    if (idx === -1) return null;
    localState.orders[idx] = {
      ...localState.orders[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    saveLocalDb();
    return localState.orders[idx];
  }

  async function recordEmail(entry) {
    if (usingMongo) {
      const doc = await OutboxModel.create(entry);
      return doc.toObject();
    }
    const msg = {
      _id: crypto.randomUUID(),
      ...entry,
      createdAt: new Date().toISOString(),
    };
    localState.outbox.unshift(msg);
    if (localState.outbox.length > 40) localState.outbox.pop();
    saveLocalDb();
    return msg;
  }

  async function listOutbox({ category = null, to = null } = {}) {
    if (usingMongo) {
      const query = {};
      if (category) query.category = category;
      if (to) query.to = to.toLowerCase();
      return OutboxModel.find(query).sort({ createdAt: -1 }).limit(30).lean();
    }
    return localState.outbox.filter((item) => {
      if (category && item.category !== category) return false;
      if (to && item.to.toLowerCase() !== to.toLowerCase()) return false;
      return true;
    });
  }

  return {
    init,
    isMongo: () => usingMongo,
    getSignatures: () => SIGNATURE_PIZZAS,
    getSettings,
    updateSettings,
    findUserByEmail,
    findUserByVerificationToken,
    findUserByResetToken,
    createUser,
    updateUser,
    listInventory,
    getInventoryByCodes,
    updateInventoryItem,
    decrementStock,
    createOrder,
    listOrdersByUser,
    listAllOrders,
    updateOrderStatus,
    recordEmail,
    listOutbox,
  };
}

module.exports = {
  createDataStore,
  SIGNATURE_PIZZAS,
  SEED_INVENTORY,
};
