import dotenv from "dotenv";

dotenv.config();

const required = ["DB_HOST", "DB_NAME", "DB_USER"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(`File .env belum lengkap. Variabel yang kurang: ${missing.join(", ")}`);
  process.exit(1);
}

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 8000,
  // Boleh lebih dari satu origin, pisahkan dengan koma
  corsOrigins: (process.env.CORS_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  sessionTtlMinutes: Number(process.env.SESSION_TTL_MINUTES) || 120,
  db: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASS ?? "",
    database: process.env.DB_NAME,
  },
};
