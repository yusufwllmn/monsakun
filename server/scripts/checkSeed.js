// Memeriksa apakah data paket dan soal dari seeder lengkap dan konsisten.
// Jalankan: npm run check:seed
import { pool } from "../src/config/db.js";

const problems = [];
let failed = false;

try {
  // 1. Ringkasan paket
  const { rows: packages } = await pool.query(
    `SELECT p.package_code, p.title, p.grade_id, p.stage_id, p.is_active,
            COUNT(q.question_id) FILTER (WHERE q.is_active) AS total
       FROM question_packages p
       LEFT JOIN questions q ON q.package_id = p.package_id
      GROUP BY p.package_id
      ORDER BY p.grade_id, p.stage_id, p.package_id`
  );
  console.log(`Paket terdaftar: ${packages.length}`);
  for (const p of packages) {
    const flag = p.is_active ? (p.total > 0 ? "OK " : "!! ") : "-- ";
    console.log(`  ${flag}${p.package_code} (Kelas ${p.grade_id}, Level ${p.stage_id}): ${p.total} soal aktif${p.is_active ? "" : " [paket nonaktif]"} - ${p.title}`);
    if (p.is_active && p.total === 0) problems.push(`${p.package_code}: paket aktif tapi belum punya soal.`);
  }
  if (packages.length === 0) problems.push("Belum ada paket. Jalankan seeder paket dan soal.");

  // 2. Jumlah kartu harus sesuai level (5 / 6 / 8)
  const { rows: badCards } = await pool.query(
    `SELECT q.question_code, st.card_count AS seharusnya, COUNT(c.card_id) AS ada
       FROM questions q
       JOIN question_packages p ON p.package_id = q.package_id
       JOIN stages st ON st.stage_id = p.stage_id
       LEFT JOIN cards c ON c.question_id = q.question_id
      WHERE q.is_active
      GROUP BY q.question_id, st.card_count
     HAVING COUNT(c.card_id) <> st.card_count`
  );
  for (const r of badCards) problems.push(`${r.question_code}: jumlah kartu ${r.ada}, seharusnya ${r.seharusnya}.`);

  // 3. Tiap soal harus punya minimal 1 kombinasi jawaban
  const { rows: noCombo } = await pool.query(
    `SELECT q.question_code
       FROM questions q
       LEFT JOIN answer_combinations ac ON ac.question_id = q.question_id
      WHERE q.is_active
      GROUP BY q.question_id
     HAVING COUNT(ac.combination_id) = 0`
  );
  for (const r of noCombo) problems.push(`${r.question_code}: belum punya kombinasi jawaban.`);

  // 4. Tiap kombinasi harus berisi tepat answer_length kartu (3)
  const { rows: badCombo } = await pool.query(
    `SELECT q.question_code, ac.combination_number, st.answer_length AS seharusnya,
            COUNT(acc.card_id) AS ada
       FROM answer_combinations ac
       JOIN questions q ON q.question_id = ac.question_id
       JOIN question_packages p ON p.package_id = q.package_id
       JOIN stages st ON st.stage_id = p.stage_id
       LEFT JOIN answer_combination_cards acc ON acc.combination_id = ac.combination_id
      WHERE q.is_active
      GROUP BY ac.combination_id, q.question_code, ac.combination_number, st.answer_length
     HAVING COUNT(acc.card_id) <> st.answer_length`
  );
  for (const r of badCombo) {
    problems.push(`${r.question_code} kombinasi ${r.combination_number}: berisi ${r.ada} kartu, seharusnya ${r.seharusnya}.`);
  }
} catch (err) {
  console.error("Gagal memeriksa database:", err.message);
  failed = true;
  process.exitCode = 1;
}

console.log("");
if (failed) {
  console.log("Pemeriksaan GAGAL (lihat pesan error di atas).");
} else if (problems.length === 0) {
  console.log("Semua pemeriksaan berhasil.");
} else {
  console.log(`Ditemukan ${problems.length} masalah:`);
  problems.forEach((p) => console.log(`  - ${p}`));
  process.exitCode = 1;
}

await pool.end();
