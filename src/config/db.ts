
import "dotenv/config";
import { Pool } from "pg";
import fs from "fs";
import path from "path";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL belum diatur");
}

const ca = fs.readFileSync(
  path.join(process.cwd(), "certs", "aiven-ca.pem"),
  "utf8"
);

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    ca,
    rejectUnauthorized: true,
  },
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on("error", (error) => {
  console.error("Database connection error:", error);
});
