// Student Club Portal: Express.js + MongoDB REST API.
require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { Product, Cart, Shipping, Billing, ReturnRequest, Member, Meta } = require("./models");
const products = require("./public/products.json");

const app = express();
const port = Number(process.env.PORT) || 8000;
const mongodbUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/student_club_portal_class_demo";
const cartId = "demo-cart";

app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname, "public")));
app.get("/vendor/react.production.min.js", function (req, res) {
    res.sendFile(path.join(__dirname, "node_modules/react/umd/react.production.min.js"));
});
app.get("/vendor/react-dom.production.min.js", function (req, res) {
    res.sendFile(path.join(__dirname, "node_modules/react-dom/umd/react-dom.production.min.js"));
});

function httpError(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function asyncRoute(fn) {
    return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function filterFields(source, allowed) {
    if (!source || typeof source !== "object" || Array.isArray(source)) {
        throw httpError(400, "Expected a JSON object.");
    }
    return Object.fromEntries(
        Object.entries(source).filter(([key]) => allowed.includes(key))
    );
}

function ensureNoPaymentCardData(body) {
    const forbidden = new Set([
        "cardnumber", "card_number", "securitycode", "cvv", "cvc",
        "expirationdate", "expiry", "cardexpiry", "cardexpiration"
    ]);
    function check(value) {
        if (Array.isArray(value)) return value.some(check);
        if (value && typeof value === "object") {
            return Object.entries(value).some(([key, child]) =>
                forbidden.has(key.toLowerCase()) || check(child)
            );
        }
        return false;
    }
    if (check(body)) {
        throw httpError(400, "Do not send payment card information.");
    }
}

function requiredText(value, label, max = 120, min = 1) {
    if (typeof value !== "string" || value.trim().length < min || value.trim().length > max) {
        throw httpError(400, "Invalid " + label + ".");
    }
    return value.trim();
}

function optionalText(value, label, max = 250) {
    if (value === undefined || value === null || value === "") {
        return "";
    }
    return requiredText(value, label, max, 0);
}

function validateEmail(value) {
    const email = requiredText(value, "email").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw httpError(400, "Enter a valid email.");
    }
    return email;
}

function validateProductId(value) {
    const productId = requiredText(value, "product ID", 20, 3).toUpperCase();
    if (!/^[A-Z0-9_-]+$/.test(productId)) {
        throw httpError(400, "Invalid product ID.");
    }
    return productId;
}

function validateChoice(value, choices, label) {
    if (!choices.includes(value)) {
        throw httpError(400, "Select a valid " + label + ".");
    }
    return value;
}

function productData(body) {
    const data = filterFields(body, ["productId", "description", "category", "unitOfMeasure", "price", "additionalInfo"]);
    if (typeof data.price !== "number" || !Number.isFinite(data.price) || data.price < 0.01 || data.price > 100000) {
        throw httpError(400, "Price must be a positive number.");
    }
    return {
        productId: validateProductId(data.productId),
        description: requiredText(data.description, "description", 100, 3),
        category: requiredText(data.category, "category", 60),
        unitOfMeasure: requiredText(data.unitOfMeasure, "unit", 30),
        price: Math.round(data.price * 100) / 100,
        additionalInfo: optionalText(data.additionalInfo, "additional information")
    };
}

function memberData(body) {
    const data = filterFields(body, ["fullName", "email", "year", "affiliation", "phone", "club"]);
    const phone = optionalText(data.phone, "phone", 24);
    if (phone && !/^[+\d\s().-]{7,24}$/.test(phone)) {
        throw httpError(400, "Invalid phone.");
    }
    return {
        fullName: requiredText(data.fullName, "full name", 80, 2),
        email: validateEmail(data.email),
        year: requiredText(data.year, "age/year", 30),
        affiliation: requiredText(data.affiliation, "affiliation", 120, 2),
        phone: phone,
        club: optionalText(data.club, "club", 80)
    };
}

async function getCart() {
    const cart = await Cart.findOne({ cartId: cartId });
    if (cart) {
        return cart;
    }
    return { cartId: cartId, items: [], total: 0 };
}

async function getLineItems(items) {
    if (!Array.isArray(items) || items.length > 100) {
        throw httpError(400, "Invalid cart items.");
    }
    const result = [];
    for (const item of items) {
        if (!item || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
            throw httpError(400, "Quantity must be 1–99.");
        }
        const productId = validateProductId(item.productId);
        const product = await Product.findOne({ productId: productId });
        if (!product) {
            throw httpError(404, "Product not found.");
        }
        if (result.some(function (line) { return line.productId === productId; })) {
            throw httpError(400, "Duplicate cart item.");
        }
        result.push({
            productId: product.productId,
            description: product.description,
            category: product.category,
            unitOfMeasure: product.unitOfMeasure,
            price: product.price,
            quantity: item.quantity
        });
    }
    return result;
}

function calculateTotal(items) {
    let total = 0;
    for (const item of items) {
        total += Math.round(item.price * 100) * item.quantity;
    }
    return total / 100;
}

async function saveCart(items) {
    const lines = await getLineItems(items);
    return Cart.findOneAndUpdate(
        { cartId: cartId },
        { items: lines, total: calculateTotal(lines) },
        { new: true, upsert: true, runValidators: true }
    );
}

app.get("/api/health", function (req, res) {
    res.json({ status: "ok", storage: "mongodb", database: mongoose.connection.name });
});

app.get("/api/products", asyncRoute(async function (req, res) {
    const query = String(req.query.q || "").toLowerCase();
    const list = await Product.find();
    const matches = list.filter(function (product) {
        return [product.productId, product.description, product.category, product.additionalInfo].some(function (value) {
            return String(value || "").toLowerCase().includes(query);
        });
    });
    res.json(matches);
}));

app.get("/api/products/:productId", asyncRoute(async function (req, res) {
    const product = await Product.findOne({ productId: validateProductId(req.params.productId) });
    if (!product) {
        throw httpError(404, "Product not found.");
    }
    res.json(product);
}));

app.post("/api/products", asyncRoute(async function (req, res) {
    const data = productData(req.body);
    res.status(201).json(await Product.create(data));
}));

app.put("/api/products/:productId", asyncRoute(async function (req, res) {
    const productId = validateProductId(req.params.productId);
    const data = productData(req.body);
    if (productId !== data.productId) {
        throw httpError(400, "Product ID cannot change.");
    }
    const product = await Product.findOneAndUpdate({ productId: productId }, data, { new: true, runValidators: true });
    if (!product) {
        throw httpError(404, "Product not found.");
    }
    const cart = await getCart();
    if (cart.items.some(function (item) { return item.productId === productId; })) {
        await saveCart(cart.items);
    }
    res.json(product);
}));

app.delete("/api/products/:productId", asyncRoute(async function (req, res) {
    const productId = validateProductId(req.params.productId);
    const product = await Product.findOne({ productId: productId });
    if (!product) {
        throw httpError(404, "Product not found.");
    }
    const cart = await getCart();
    const items = cart.items.filter(function (item) {
        return item.productId !== productId;
    });
    if (items.length !== cart.items.length) {
        await saveCart(items);
    }
    await Product.deleteOne({ productId: productId });
    res.json({ message: "Product deleted." });
}));

app.get("/api/members", asyncRoute(async function (req, res) {
    res.json(await Member.find());
}));

app.post("/api/members", asyncRoute(async function (req, res) {
    const data = memberData(req.body);
    data.memberId = randomUUID();
    res.status(201).json(await Member.create(data));
}));

app.put("/api/members/:memberId", asyncRoute(async function (req, res) {
    const member = await Member.findOneAndUpdate(
        { memberId: req.params.memberId }, memberData(req.body), { new: true, runValidators: true }
    );
    if (!member) {
        throw httpError(404, "Member not found.");
    }
    res.json(member);
}));

app.delete("/api/members/:memberId", asyncRoute(async function (req, res) {
    const member = await Member.findOneAndDelete({ memberId: req.params.memberId });
    if (!member) {
        throw httpError(404, "Member not found.");
    }
    res.json({ message: "Member deleted." });
}));

app.get("/api/cart", asyncRoute(async function (req, res) {
    res.json(await getCart());
}));

app.post("/api/cart", asyncRoute(async function (req, res) {
    const data = filterFields(req.body, ["items"]);
    res.status(201).json(await saveCart(data.items));
}));

app.put("/api/cart", asyncRoute(async function (req, res) {
    const data = filterFields(req.body, ["items"]);
    res.json(await saveCart(data.items));
}));

app.get("/api/shipping", asyncRoute(async function (req, res) {
    res.json(await Shipping.find());
}));

app.get("/api/shipping/:orderId", asyncRoute(async function (req, res) {
    const order = await Shipping.findOne({ orderId: req.params.orderId });
    if (!order) {
        throw httpError(404, "Order not found.");
    }
    res.json(order);
}));

app.post("/api/shipping", asyncRoute(async function (req, res) {
    const data = filterFields(req.body, ["fullName", "email", "fulfillmentMethod", "preferredLocation", "deliverySpeed", "notes", "confirmed"]);
    const cart = await getCart();
    if (!cart.items.length) {
        throw httpError(400, "Add an item to your cart first.");
    }
    if (data.confirmed !== true) {
        throw httpError(400, "Confirm your order information.");
    }
    const order = await Shipping.create({
        orderId: randomUUID(),
        cartId: cartId,
        customer: {
            fullName: requiredText(data.fullName, "full name", 80, 2),
            email: validateEmail(data.email)
        },
        fulfillmentMethod: validateChoice(data.fulfillmentMethod, ["pickup", "shipping"], "fulfillment method"),
        preferredLocation: requiredText(data.preferredLocation, "location", 250),
        deliverySpeed: validateChoice(data.deliverySpeed, ["standard", "express"], "delivery preference"),
        notes: optionalText(data.notes, "notes", 1000),
        confirmed: true,
        items: cart.items,
        total: cart.total
    });
    res.status(201).json(order);
}));

app.get("/api/billing", asyncRoute(async function (req, res) {
    res.json(await Billing.find());
}));

app.get("/api/billing/:billingId", asyncRoute(async function (req, res) {
    const billing = await Billing.findOne({ billingId: req.params.billingId });
    if (!billing) {
        throw httpError(404, "Billing record not found.");
    }
    res.json(billing);
}));

app.post("/api/billing", asyncRoute(async function (req, res) {
    ensureNoPaymentCardData(req.body);
    const allowed = ["orderId", "fullName", "street", "city", "state", "zip"];
    const data = filterFields(req.body, allowed);
    if (Object.keys(req.body).some(function (key) { return !allowed.includes(key); })) {
        throw httpError(400, "Only billing address fields are accepted.");
    }
    const orderId = requiredText(data.orderId, "order ID");
    const order = await Shipping.findOne({ orderId: orderId });
    if (!order) {
        throw httpError(404, "Finalized order not found.");
    }
    if (await Billing.findOne({ orderId: orderId })) {
        throw httpError(409, "This order already has a billing draft.");
    }
    const zip = requiredText(data.zip, "ZIP code", 10);
    const state = requiredText(data.state, "state", 2).toUpperCase();
    if (!/^\d{5}(-\d{4})?$/.test(zip)) {
        throw httpError(400, "Invalid ZIP code.");
    }
    if (!/^[A-Z]{2}$/.test(state)) {
        throw httpError(400, "Enter a two-letter state.");
    }
    const billing = await Billing.create({
        billingId: randomUUID(),
        orderId: order.orderId,
        cartId: order.cartId,
        customer: {
            fullName: requiredText(data.fullName, "full name", 80, 2),
            email: order.customer.email
        },
        billingAddress: {
            street: requiredText(data.street, "billing address", 250),
            city: requiredText(data.city, "city"),
            state: state,
            zip: zip
        },
        fulfillment: {
            method: order.fulfillmentMethod,
            location: order.preferredLocation,
            deliverySpeed: order.deliverySpeed
        },
        items: order.items,
        subtotal: order.total,
        status: "draft"
    });
    res.status(201).json(billing);
}));

app.get("/api/returns", asyncRoute(async function (req, res) {
    let query = {};
    if (req.query.status) {
        query.status = validateChoice(req.query.status, ["pending", "approved", "rejected"], "status");
    }
    res.json(await ReturnRequest.find(query));
}));

app.post("/api/returns", asyncRoute(async function (req, res) {
    const data = filterFields(req.body, ["productId", "reason", "condition", "details"]);
    const product = await Product.findOne({ productId: validateProductId(data.productId) });
    if (!product) {
        throw httpError(404, "Product not found.");
    }
    const request = await ReturnRequest.create({
        returnId: randomUUID(),
        productId: product.productId,
        description: product.description,
        price: product.price,
        reason: validateChoice(data.reason, ["Wrong size", "Damaged item", "Wrong item", "Not satisfied", "Other"], "return reason"),
        condition: validateChoice(data.condition, ["Unopened", "Opened", "Used", "Damaged"], "product condition"),
        details: optionalText(data.details, "return details", 1000),
        status: "pending",
        submittedAt: new Date()
    });
    res.status(201).json(request);
}));

async function reviewReturn(req, res) {
    const data = filterFields(req.body, ["status"]);
    const status = validateChoice(data.status, ["approved", "rejected"], "return decision");
    const request = await ReturnRequest.findOneAndUpdate(
        { returnId: req.params.returnId, status: "pending" },
        { status: status },
        { new: true, runValidators: true }
    );
    if (!request) {
        if (await ReturnRequest.findOne({ returnId: req.params.returnId })) {
            throw httpError(409, "Return already reviewed.");
        }
        throw httpError(404, "Return not found.");
    }
    res.json(request);
}

app.patch("/api/returns/:returnId", asyncRoute(reviewReturn));
app.put("/api/returns/:returnId", asyncRoute(reviewReturn));

app.use("/api", function (req, res) {
    res.status(404).json({ message: "Endpoint not found." });
});

app.use(function (error, req, res, next) {
    if (error.code === 11000) {
        return res.status(409).json({ message: "Duplicate record." });
    }
    if (error.name === "ValidationError" || error.name === "CastError") {
        return res.status(400).json({ message: "Invalid data." });
    }
    const status = error.status || 500;
    if (status >= 500) {
        console.error(error);
    }
    res.status(status).json({ message: status >= 500 ? "Server error. Check the terminal." : error.message });
});

async function seedProducts() {
    if (!(await Meta.findOne({ key: "seed-v1" }))) {
        if ((await Product.countDocuments()) === 0) {
            for (const product of products) {
                await Product.create(product);
            }
        }
        await Meta.create({ key: "seed-v1" });
    }
}

async function start() {
    try {
        await mongoose.connect(mongodbUri, { serverSelectionTimeoutMS: 10000 });
        await Product.init();
        await Cart.init();
        await Shipping.init();
        await Billing.init();
        await ReturnRequest.init();
        await Member.init();
        await Meta.init();
        await seedProducts();
        console.log("MongoDB connected: " + mongoose.connection.name);
        app.listen(port, "127.0.0.1", () => {
            console.log("Express server running at http://localhost:" + port);
            console.log("Try GET http://localhost:" + port + "/api/products");
        });
    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
        await mongoose.disconnect();
        process.exitCode = 1;
    }
}

if (require.main === module) start();
module.exports = { app, start };
