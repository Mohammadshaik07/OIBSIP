const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    verified: { type: Boolean, default: false },
    verificationToken: { type: String, default: null },
    resetToken: { type: String, default: null },
    resetExpiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const inventoryItemSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    category: {
      type: String,
      enum: ["base", "sauce", "cheese", "vegetable"],
      required: true,
    },
    price: { type: Number, required: true },
    stock: { type: Number, required: true, min: 0 },
    unit: { type: String, default: "units" },
    description: { type: String, default: "" },
    lastLowAlertStock: { type: Number, default: null },
  },
  { timestamps: true }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    orderType: { type: String, enum: ["custom", "signature"], default: "custom" },
    pizzaTitle: { type: String, required: true },
    customization: {
      base: { code: String, name: String },
      sauce: { code: String, name: String },
      cheese: { code: String, name: String },
      vegetables: [{ code: String, name: String }],
    },
    quantity: { type: Number, default: 1 },
    totalAmount: { type: Number, required: true },
    payment: {
      gateway: { type: String, default: "razorpay_test" },
      razorpayOrderId: String,
      razorpayPaymentId: String,
      status: { type: String, default: "paid" },
    },
    status: {
      type: String,
      enum: ["Order Received", "In Kitchen", "Sent to Delivery"],
      default: "Order Received",
    },
    deliveryAddress: { type: String, required: true },
  },
  { timestamps: true }
);

const emailOutboxSchema = new mongoose.Schema(
  {
    to: { type: String, required: true },
    subject: { type: String, required: true },
    category: { type: String, default: "system" },
    previewText: { type: String, required: true },
    actionUrl: { type: String, default: "" },
  },
  { timestamps: true }
);

const UserModel = mongoose.models.User || mongoose.model("User", userSchema);
const InventoryModel =
  mongoose.models.InventoryItem || mongoose.model("InventoryItem", inventoryItemSchema);
const OrderModel = mongoose.models.Order || mongoose.model("Order", orderSchema);
const OutboxModel =
  mongoose.models.EmailOutbox || mongoose.model("EmailOutbox", emailOutboxSchema);

module.exports = {
  UserModel,
  InventoryModel,
  OrderModel,
  OutboxModel,
};
