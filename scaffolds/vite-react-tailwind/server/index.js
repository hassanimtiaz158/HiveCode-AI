import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "dist");
const DB_PATH = path.join(__dirname, "db.json");
const SITE_JSON_PATH = path.join(ROOT_DIR, "data", "site.json");

const app = express();
app.use(express.json());

function readDb() {
  try {
    if (fs.existsSync(DB_PATH)) {
      return JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
    }
  } catch {
    // fallback to empty store
  }
  return { orders: [], bookings: [], inquiries: [] };
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
}

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/api/site", (_req, res) => {
  try {
    const siteData = JSON.parse(fs.readFileSync(SITE_JSON_PATH, "utf-8"));
    res.json(siteData);
  } catch {
    res.status(404).json({ error: "site.json not found" });
  }
});

app.get("/api/orders", (_req, res) => {
  res.json(readDb().orders);
});

app.post("/api/orders", (req, res) => {
  const db = readDb();
  const order = {
    id: `ord_${Date.now()}`,
    ...req.body,
    createdAt: new Date().toISOString(),
  };
  db.orders.push(order);
  writeDb(db);
  res.status(201).json({ status: "created", order });
});

app.get("/api/bookings", (_req, res) => {
  res.json(readDb().bookings);
});

app.post("/api/bookings", (req, res) => {
  const db = readDb();
  const booking = {
    id: `bkg_${Date.now()}`,
    ...req.body,
    createdAt: new Date().toISOString(),
  };
  db.bookings.push(booking);
  writeDb(db);
  res.status(201).json({ status: "created", booking });
});

app.get("/api/inquiries", (_req, res) => {
  res.json(readDb().inquiries);
});

app.post("/api/inquiries", (req, res) => {
  const db = readDb();
  const inquiry = {
    id: `inq_${Date.now()}`,
    ...req.body,
    createdAt: new Date().toISOString(),
  };
  db.inquiries.push(inquiry);
  writeDb(db);
  res.status(201).json({ status: "created", inquiry });
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(DIST_DIR, "index.html"));
  });
}

const PORT = process.env.PORT || 4173;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Full-stack server running on http://0.0.0.0:${PORT}`);
});
