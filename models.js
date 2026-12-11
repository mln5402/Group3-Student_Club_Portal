// Student Club Portal: MongoDB collections with Mongoose.
const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");
const { Schema } = mongoose;

const schemaOptions = {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true }
};

const lineItemSchema = new Schema({
    productId: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: String,
    unitOfMeasure: String,
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 99, validate: Number.isInteger }
}, { _id: false });

const productSchema = new Schema({
    productId: { type: String, required: true, unique: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    unitOfMeasure: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    additionalInfo: { type: String, default: "" }
}, { ...schemaOptions, collection: "products" });

const cartSchema = new Schema({
    cartId: { type: String, default: () => randomUUID, unique: true },
    items: { type: [lineItemSchema], default: [] },
    total: { type: Number, min: 0, default: 0 }
}, { ...schemaOptions, collection: "shoppingcart" });

const customerSchema = new Schema({
    fullName: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true }
}, { _id: false });

const shippingSchema = new Schema({
    orderId: { type: String, required: true, unique: true, trim: true },
    cartId: { type: String, required: true, trim: true },
    customer: { type: customerSchema, required: true },
    fulfillmentMethod: { type: String, required: true, trim: true },
    preferredLocation: { type: String, required: true, trim: true },
    deliverySpeed: { type: String, required: true, trim: true },
    notes: { type: String, default: "" },
    confirmed: { type: Boolean, default: false },
    items: { type: [lineItemSchema], default: [] },
    total: { type: Number, min: 0, default: 0 }
}, { ...schemaOptions, collection: "shipping" });

const addressSchema = new Schema({
    street: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    zip: { type: String, required: true, trim: true }
}, { _id: false });

const billingSchema = new Schema({
    billingId: { type: String, required: true, unique: true, trim: true },
    orderId: { type: String, required: true, unique: true, trim: true },
    cartId: { type: String, required: true, trim: true },
    customer: { type: customerSchema, required: true },
    billingAddress: { type: addressSchema, required: true },
    fulfillment: {
        method: { type: String, default: "Not selected" },
        location: { type: String, default: "" },
        deliverySpeed: { type: String, default: "Not selected" }
    },
    items: { type: [lineItemSchema], default: [] },
    subtotal: { type: Number, min: 0, default: 0 },
    status: { type: String, enum: ["draft", "submitted"], default: "draft" }
}, { ...schemaOptions, collection: "billing" });

const returnSchema = new Schema({
    returnId: { type: String, required: true, unique: true, trim: true },
    productId: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true, trim: true },
    condition: { type: String, required: true, trim: true },
    details: { type: String, default: "", maxlength: 1000 },
    status: {
        type: String,
        enum: ["pending", "approved", "rejected"],
        default: "pending"
    },
    submittedAt: { type: Date, default: Date.now }
}, { ...schemaOptions, collection: "returns" });

const memberSchema = new Schema({
    memberId: { type: String, required: true, unique: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, trim: true },
    year: { type: String, required: true, trim: true },
    affiliation: { type: String, required: true, trim: true },
    phone: String,
    club: String
}, { ...schemaOptions, collection: "members" });

const metaSchema = new Schema({
    key: { type: String, required: true, unique: true, trim: true }
}, { ...schemaOptions, collection: "portalmeta" });

module.exports = {
    Product: mongoose.model("Product", productSchema),
    Cart: mongoose.model("Cart", cartSchema),
    Shipping: mongoose.model("Shipping", shippingSchema),
    Billing: mongoose.model("Billing", billingSchema),
    ReturnRequest: mongoose.model("ReturnRequest", returnSchema),
    Member: mongoose.model("Member", memberSchema),
    Meta: mongoose.model("Meta", metaSchema)
};
