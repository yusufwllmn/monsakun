import { pool, withTransaction } from "../config/db.js";
import { HttpError } from "../utils/httpError.js";
import {
  parseOptionalBool,
  parseOptionalGrade,
  parseOptionalId,
  parseOptionalStage,
  parsePositiveInt,
} from "../utils/validators.js";
import { validateCards, validateKeys, validateStatus, validateStory } from "../utils/questionValidator.js";
import { fetchQuestions, getStage, insertCards, replaceKeys } from "../services/questionService.js";

// GET /api/admin/questions?package_id=&grade=&level=&is_active=   (beserta answer_keys)
export const listQuestions = async (req, res) => {
  const data = await fetchQuestions(pool, {
    packageId: parseOptionalId(req.query.package_id, "package_id"),
    grade: parseOptionalGrade(req.query.grade),
    stage: parseOptionalStage(req.query.level),
    isActive: parseOptionalBool(req.query.is_active, "is_active"),
  });
  res.json({ total_questions: data.length, data });
};

// PUT /api/admin/questions/:questionId
// Boleh mengirim sebagian: soal_cerita, status_validasi, is_active, cards, answer_keys.
// cards dan answer_keys DIKUNCI (409) jika soal sudah pernah dijawab siswa.
export const updateQuestion = async (req, res) => {
  const questionId = parsePositiveInt(req.params.questionId, "ID soal");
  const body = req.body ?? {};

  const hasStory = body.soal_cerita !== undefined || body.story !== undefined;
  const hasStatus = body.status_validasi !== undefined;
  const hasActive = body.is_active !== undefined;
  const hasCards = body.cards !== undefined;
  const hasKeys = body.answer_keys !== undefined;
  if (!hasStory && !hasStatus && !hasActive && !hasCards && !hasKeys) {
    throw new HttpError(400, "Tidak ada data yang diubah.");
  }

  await withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT q.question_id, p.stage_id,
              EXISTS (SELECT 1 FROM session_answers sa WHERE sa.question_id = q.question_id) AS is_locked
         FROM questions q
         JOIN question_packages p ON p.package_id = q.package_id
        WHERE q.question_id = $1
          FOR UPDATE OF q`,
      [questionId]
    );
    const current = rows[0];
    if (!current) throw new HttpError(404, "Soal tidak ditemukan.");

    if ((hasCards || hasKeys) && current.is_locked) {
      throw new HttpError(
        409,
        "Kartu dan kunci jawaban tidak bisa diubah karena soal ini sudah pernah dijawab siswa. Nonaktifkan soal ini dan buat soal baru."
      );
    }

    const stage = await getStage(client, current.stage_id);

    if (hasStory || hasStatus || hasActive) {
      const sets = [];
      const values = [questionId];
      if (hasStory) {
        values.push(validateStory(body.soal_cerita ?? body.story));
        sets.push(`story = $${values.length}`);
      }
      if (hasStatus) {
        values.push(validateStatus(body.status_validasi));
        sets.push(`validation_status = $${values.length}`);
      }
      if (hasActive) {
        const active = parseOptionalBool(body.is_active, "is_active");
        if (active === null) throw new HttpError(400, "is_active harus true atau false.");
        values.push(active);
        sets.push(`is_active = $${values.length}`);
      }
      await client.query(`UPDATE questions SET ${sets.join(", ")} WHERE question_id = $1`, values);
    }
    if (hasCards) await insertCards(client, questionId, validateCards(body.cards, stage));
    if (hasKeys) await replaceKeys(client, questionId, validateKeys(body.answer_keys, stage));
  });

  const [question] = await fetchQuestions(pool, { ids: [questionId] });
  res.json(question);
};

// DELETE /api/admin/questions/:questionId   (soft delete)
export const deleteQuestion = async (req, res) => {
  const questionId = parsePositiveInt(req.params.questionId, "ID soal");
  const { rowCount } = await pool.query("UPDATE questions SET is_active = FALSE WHERE question_id = $1", [questionId]);
  if (rowCount === 0) throw new HttpError(404, "Soal tidak ditemukan.");
  res.json({ question_id: questionId, is_active: false });
};
