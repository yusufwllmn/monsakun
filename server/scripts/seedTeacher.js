// Membuat (atau mereset password) akun guru.
// Pakai: npm run seed:teacher -- "Ibu Ani" guru@sekolah.id PasswordMinimal8
import bcrypt from "bcryptjs";
import { pool } from "../src/config/db.js";

const [name, rawEmail, password] = process.argv.slice(2);
const email = (rawEmail || "").trim().toLowerCase();

const problems = [];
if (!name || !name.trim()) problems.push("nama kosong");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push("email tidak valid");
if (!password || password.length < 8) problems.push("password minimal 8 karakter");
if (problems.length > 0) {
  console.error(`Gagal: ${problems.join(", ")}.`);
  console.error('Pakai: npm run seed:teacher -- "Nama Guru" email@sekolah.id PasswordMinimal8');
  process.exit(1);
}

try {
  const hash = await bcrypt.hash(password, 12);
  const { rows } = await pool.query(
    `INSERT INTO teachers (name, email, password_hash)
     VALUES ($1, $2, $3)
     ON CONFLICT ((LOWER(email))) DO UPDATE
        SET name = EXCLUDED.name,
            password_hash = EXCLUDED.password_hash,
            is_active = TRUE,
            token_version = teachers.token_version + 1
     RETURNING teacher_id, (xmax = 0) AS created`,
    [name.trim(), email, hash]
  );
  console.log(
    rows[0].created
      ? `Akun guru dibuat: ${email} (ID ${rows[0].teacher_id}).`
      : `Akun ${email} sudah ada: password direset dan semua login lama dicabut.`
  );
} catch (err) {
  console.error("Gagal membuat akun guru:", err.message);
  process.exitCode = 1;
}
await pool.end();
