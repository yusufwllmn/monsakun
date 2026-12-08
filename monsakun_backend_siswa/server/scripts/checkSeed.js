// Memeriksa apakah data soal dari seeder sudah lengkap dan konsisten.
// Jalankan: npm run check:seed
import { pool } from "../src/config/db.js";

const problems = [];

try {
  // 1. Tiap kelas x level harus punya soal nomor 1-10 yang aktif
  const [counts] = await pool.query(
    `SELECT g.grade_id, s.stage_id, COUNT(q.question_id) AS total
       FROM grades g
       CROSS JOIN stages s
       LEFT JOIN questions q
              ON q.grade_id = g.grade_id AND q.stage_id = s.stage_id AND q.is_active = 1
      GROUP BY g.grade_id, s.stage_id
      ORDER BY g.grade_id, s.stage_id`
  );
  console.log("Jumlah soal aktif per kelas dan level:");
  for (const row of counts) {
    const mark = row.total === 10 ? "OK " : "!! ";
    console.log(`  ${mark}Kelas ${row.grade_id} Level ${row.stage_id}: ${row.total} soal`);
    if (row.total !== 10) {
      problems.push(`Kelas ${row.grade_id} Level ${row.stage_id} punya ${row.total} soal (seharusnya 10).`);
    }
  }

  // 2. Jumlah kartu harus sesuai level (5 / 6 / 8)
  const [badCards] = await pool.query(
    `SELECT q.question_code, s.card_count AS seharusnya, COUNT(c.card_id) AS ada
       FROM questions q
       JOIN stages s ON s.stage_id = q.stage_id
       LEFT JOIN cards c ON c.question_id = q.question_id
      WHERE q.is_active = 1
      GROUP BY q.question_id, q.question_code, s.card_count
     HAVING COUNT(c.card_id) <> s.card_count`
  );
  for (const row of badCards) {
    problems.push(`${row.question_code}: jumlah kartu ${row.ada}, seharusnya ${row.seharusnya}.`);
  }

  // 3. Tiap soal harus punya minimal 1 kombinasi jawaban
  const [noCombo] = await pool.query(
    `SELECT q.question_code
       FROM questions q
       LEFT JOIN answer_combinations ac ON ac.question_id = q.question_id
      WHERE q.is_active = 1
      GROUP BY q.question_id, q.question_code
     HAVING COUNT(ac.combination_id) = 0`
  );
  for (const row of noCombo) {
    problems.push(`${row.question_code}: belum punya kombinasi jawaban.`);
  }

  // 4. Tiap kombinasi harus berisi tepat answer_length kartu (3)
  const [badCombo] = await pool.query(
    `SELECT q.question_code, ac.combination_number, s.answer_length AS seharusnya,
            COUNT(acc.card_id) AS ada
       FROM answer_combinations ac
       JOIN questions q ON q.question_id = ac.question_id
       JOIN stages s ON s.stage_id = q.stage_id
       LEFT JOIN answer_combination_cards acc ON acc.combination_id = ac.combination_id
      WHERE q.is_active = 1
      GROUP BY ac.combination_id, q.question_code, ac.combination_number, s.answer_length
     HAVING COUNT(acc.card_id) <> s.answer_length`
  );
  for (const row of badCombo) {
    problems.push(
      `${row.question_code} kombinasi ${row.combination_number}: berisi ${row.ada} kartu, seharusnya ${row.seharusnya}.`
    );
  }
} catch (err) {
  console.error("Gagal memeriksa database:", err.message);
  process.exitCode = 1;
}

console.log("");
if (problems.length === 0) {
  console.log("Seeder lengkap dan konsisten.");
} else {
  console.log(`Ditemukan ${problems.length} masalah:`);
  problems.forEach((p) => console.log(`  - ${p}`));
  process.exitCode = 1;
}

await pool.end();
