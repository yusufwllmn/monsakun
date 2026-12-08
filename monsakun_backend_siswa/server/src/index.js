import app from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./config/db.js";
import { expireStaleSessions } from "./utils/cleanup.js";

const CLEANUP_INTERVAL_MS = 10 * 60 * 1000;

const start = async () => {
  try {
    await pool.query("SELECT 1");
    console.log("MySQL terhubung");
  } catch (err) {
    console.error("Gagal konek database:", err.message);
    console.error("Pastikan MySQL di XAMPP menyala dan isi server/.env sudah benar.");
    process.exit(1);
  }

  const server = app.listen(env.port, () => {
    console.log(`Server jalan di http://localhost:${env.port}`);
  });

  const cleanupTimer = setInterval(async () => {
    try {
      const count = await expireStaleSessions();
      if (count > 0) console.log(`${count} sesi kedaluwarsa ditandai expired`);
    } catch (err) {
      console.error("Pembersihan sesi gagal:", err.message);
    }
  }, CLEANUP_INTERVAL_MS);
  cleanupTimer.unref();

  const shutdown = () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
};

start();
