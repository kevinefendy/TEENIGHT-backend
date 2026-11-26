
import "dotenv/config";
import express from "express";

import { pool } from "./config/db";

// Routes
import authRoutes from "./routes/auth/auth.route";
import userRoutes from "./routes/user/user.route";
import collectionRoutes from "./routes/collection/collection.route";
import productRoutes from "./routes/product/product.route";
import variantRoutes from "./routes/product-variant/variant.route";
import orderRoutes from "./routes/order/order.route";
import paymentRoutes from "./routes/payment/payment.route";
import dashboardRoutes from "./routes/dashboard/dashboard.route";

// Middleware
import { authenticate } from "./middleware/auth.middleware";
import { authorize } from "./middleware/role.middleware";

const app = express();

// ==========================================
// GLOBAL MIDDLEWARE
// ==========================================

app.use(express.json());
// ==========================================
// TEST ROLE AUTHORIZATION
// ==========================================

// Test khusus Admin
app.get(
  "/api/test/admin",
  authenticate,
  authorize("admin"),
  (req, res) => {
    res.json({
      success: true,
      message: "Selamat datang Admin TEENIGHT",
    });
  }
);

// Test khusus Kasir
app.get(
  "/api/test/cashier",
  authenticate,
  authorize("cashier"),
  (req, res) => {
    res.json({
      success: true,
      message: "Selamat datang Kasir TEENIGHT",
    });
  }
);

// Test khusus Customer
app.get(
  "/api/test/customer",
  authenticate,
  authorize("customer"),
  (req, res) => {
    res.json({
      success: true,
      message: "Selamat datang Customer TEENIGHT",
    });
  }
);

// ==========================================
// API ROUTES
// ==========================================

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/collections", collectionRoutes);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/products", variantRoutes);
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);

app.get("/api/v1/test-route", (req, res) => {
  res.json({
    success: true,
    message: "Routing index.ts berhasil",
  });
});

// ==========================================
// DATABASE CONNECTION TEST
// ==========================================

app.get("/api/test-db", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT NOW() AS server_time"
    );

    res.status(200).json({
      success: true,
      message: "Berhasil terhubung ke Neon PostgreSQL",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Database test error:", error);

    res.status(500).json({
      success: false,
      message: "Koneksi database gagal",
    });
  }
});

// ==========================================
// HOME ROUTE
// ==========================================

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "TEENIGHT API is running",
  });
});

// ==========================================
// 404 HANDLER
// ==========================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
  });
});

// ==========================================
// START SERVER
// ==========================================

const PORT = Number(process.env.PORT) || 3000;

const server = app.listen(PORT);

server.on("listening", () => {
  console.log(`Server running on port ${PORT}`);
});

server.on("error", (error: any) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${PORT} sudah digunakan oleh proses lain!`);
  } else {
    console.error("Gagal menjalankan server:", error);
  }
  process.exit(1);
});
