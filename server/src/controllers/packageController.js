import { pool } from "../config/db.js";
import { HttpError } from "../utils/httpError.js";
import { parseOptionalGrade, parseOptionalStage, parsePositiveInt } from "../utils/validators.js";

// GET /api/packages?grade=4&level=1   (filter opsional, tanpa filter = semua paket)
// Hanya paket aktif yang punya minimal 1 soal aktif.
export const getPackages = async (req, res) => {
  const grade = parseOptionalGrade(req.query.grade);
  const stage = parseOptionalStage(req.query.level);

  const { rows } = await pool.query(
    `SELECT p.package_id, p.package_code, p.title, p.description,
            p.grade_id, p.stage_id, st.points,
            COUNT(q.question_id) AS total_questions
       FROM question_packages p
       JOIN stages st ON st.stage_id = p.stage_id
       JOIN questions q ON q.package_id = p.package_id AND q.is_active
      WHERE p.is_active
        AND ($1::smallint IS NULL OR p.grade_id = $1)
        AND ($2::smallint IS NULL OR p.stage_id = $2)
      GROUP BY p.package_id, st.stage_id
      ORDER BY p.grade_id, p.stage_id, p.package_id`,
    [grade, stage]
  );

  res.json({
    total_packages: rows.length,
    data: rows.map((row) => ({
      package_id: row.package_id,
      package_code: row.package_code,
      title: row.title,
      description: row.description,
      grade_level: row.grade_id,
      stage_level: row.stage_id,
      total_questions: row.total_questions,
      points_per_question: row.points,
    })),
  });
};

// GET /api/packages/:packageId/questions
// Kunci jawaban TIDAK PERNAH dikirim dari endpoint ini.
export const getPackageQuestions = async (req, res) => {
  const packageId = parsePositiveInt(req.params.packageId, "ID paket");

  const { rows: found } = await pool.query(
    `SELECT p.package_id, p.package_code, p.title, p.description,
            p.grade_id, p.stage_id, st.points
       FROM question_packages p
       JOIN stages st ON st.stage_id = p.stage_id
      WHERE p.package_id = $1 AND p.is_active`,
    [packageId]
  );
  const pkg = found[0];
  if (!pkg) throw new HttpError(404, "Paket tidak ditemukan.");

  const { rows } = await pool.query(
    `SELECT q.question_id, q.question_code, q.question_number, q.story,
            c.card_number, c.card_text
       FROM questions q
       JOIN cards c ON c.question_id = q.question_id
      WHERE q.package_id = $1 AND q.is_active
      ORDER BY q.question_number, c.card_number`,
    [packageId]
  );

  const byQuestion = new Map();
  for (const row of rows) {
    if (!byQuestion.has(row.question_id)) {
      byQuestion.set(row.question_id, {
        id: row.question_id,
        question_code: row.question_code,
        package_id: pkg.package_id,
        grade_level: pkg.grade_id,
        stage_level: pkg.stage_id,
        question_number: row.question_number,
        jumlah_kartu: 0,
        soal_cerita: row.story,
        cards: [],
        points: pkg.points,
      });
    }
    const question = byQuestion.get(row.question_id);
    question.cards.push({ card_number: row.card_number, text: row.card_text });
    question.jumlah_kartu = question.cards.length;
  }

  const data = [...byQuestion.values()];
  res.json({
    package: {
      package_id: pkg.package_id,
      package_code: pkg.package_code,
      title: pkg.title,
      description: pkg.description,
      grade_level: pkg.grade_id,
      stage_level: pkg.stage_id,
    },
    total_questions: data.length,
    data,
  });
};
