import { pool } from "../config/db.js";
import { parseGrade, parseStage } from "../utils/validators.js";

// GET /api/questions?grade=5&level=1
// Kunci jawaban TIDAK PERNAH dikirim dari endpoint ini.
export const getQuestions = async (req, res) => {
  const grade = parseGrade(req.query.grade);
  const stage = parseStage(req.query.level);

  const [rows] = await pool.query(
    `SELECT q.question_id, q.question_code, q.question_number, q.story, st.points,
            c.card_number, c.card_text
       FROM questions q
       JOIN stages st ON st.stage_id = q.stage_id
       JOIN cards c ON c.question_id = q.question_id
      WHERE q.grade_id = ? AND q.stage_id = ? AND q.is_active = 1
      ORDER BY q.question_number, c.card_number`,
    [grade, stage]
  );

  const byQuestion = new Map();
  for (const row of rows) {
    if (!byQuestion.has(row.question_id)) {
      byQuestion.set(row.question_id, {
        id: row.question_id,
        question_code: row.question_code,
        question_number: row.question_number,
        jumlah_kartu: 0,
        soal_cerita: row.story,
        cards: [],
        points: row.points,
      });
    }
    const question = byQuestion.get(row.question_id);
    question.cards.push({ card_number: row.card_number, text: row.card_text });
    question.jumlah_kartu = question.cards.length;
  }

  const data = [...byQuestion.values()];
  res.json({
    grade_level: grade,
    stage_level: stage,
    total_questions: data.length,
    data,
  });
};
