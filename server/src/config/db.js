import pg from "pg";
import { env } from "./env.js";

// Driver pg mengembalikan BIGINT (COUNT, SUM, ROW_NUMBER) dan NUMERIC sebagai teks.
// Nilai di aplikasi ini kecil, jadi aman dikonversi ke angka.
pg.types.setTypeParser(20, Number);
pg.types.setTypeParser(1700, Number);

// Connection pool: koneksi dipakai ulang, aman saat banyak siswa mengakses bersamaan.
export const pool = new pg.Pool({
  connectionString: env.databaseUrl,
  ssl: env.dbSsl ? { rejectUnauthorized: false } : false,
  max: Number(process.env.DB_POOL_MAX) || 10, // di Vercel isi kecil (3), pooler Supabase yang mengatur sisanya
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

// Tanpa ini, koneksi idle yang diputus server akan membuat aplikasi crash.
pool.on("error", (err) => console.error("Koneksi database idle error:", err.message));

// Menjalankan beberapa query dalam satu transaksi. work(client) menerima client pg.
export const withTransaction = async (work) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};
