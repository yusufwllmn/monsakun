import dotenv from "dotenv";

dotenv.config();

if (!process.env.DATABASE_URL) {
  console.error("File .env belum lengkap. Variabel yang kurang: DATABASE_URL");
  process.exit(1);
}

const jwtSecret = process.env.JWT_SECRET || "";
if (jwtSecret.length < 32) {
  console.error("JWT_SECRET belum diisi atau terlalu pendek (minimal 32 karakter).");
  console.error('Buat dengan: node -p "require(\'crypto\').randomBytes(48).toString(\'hex\')"');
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
  jwtSecret,
  databaseUrl: process.env.DATABASE_URL,
  dbSsl: process.env.DB_SSL !== "false",
};
