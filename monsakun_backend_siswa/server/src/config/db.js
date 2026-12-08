import mysql from "mysql2/promise";
import { env } from "./env.js";

// Connection pool: koneksi dipakai ulang, aman saat banyak siswa mengakses bersamaan.
export const pool = mysql.createPool({
  ...env.db,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: "utf8mb4",
  timezone: "Z", // waktu dibaca dan dikirim sebagai UTC
});

// Samakan zona waktu sesi MySQL ke UTC supaya kolom TIMESTAMP konsisten
// (XAMPP di Windows biasanya memakai zona waktu komputer).
pool.pool.on("connection", (connection) => {
  connection.query("SET time_zone = '+00:00'");
});
