import { pool } from "../config/db.js";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";
import { generateToken, hashToken, safeEqual } from "../utils/token.js";
import {
  cleanName,
  cleanOptionalName,
  parseGrade,
  parseStage,
  parsePositiveInt,
} from "../utils/validators.js";

const MAX_ANSWERS = 20;
// Format urutan kartu dari frontend, contoh: "1-2-4"
const SELECTED_ORDER_PATTERN = /^\d{1,2}(-\d{1,2})*$/;

// ---------------------------------------------------------------------------
// POST /api/sessions/start
// ---------------------------------------------------------------------------
export const startSession = async (req, res) => {
  const body = req.body ?? {};
  const studentName = cleanName(body.student_name, "Nama siswa", 50);
  const classLabel = cleanOptionalName(body.class_label, "Kelas/rombel", 30);
  const grade = parseGrade(body.grade_level);
  const stage = parseStage(body.stage_level);

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM questions
      WHERE grade_id = ? AND stage_id = ? AND is_active = 1`,
    [grade, stage]
  );
  if (total === 0) {
    throw new HttpError(404, "Soal untuk kelas dan level ini belum tersedia.");
  }

  // Token asli hanya dikirim sekali ke siswa; database menyimpan hash-nya saja.
  const token = generateToken();
  const [result] = await pool.query(
    `INSERT INTO student_sessions (token_hash, student_name, class_label, grade_id, stage_id)
     VALUES (?, ?, ?, ?, ?)`,
    [hashToken(token), studentName, classLabel, grade, stage]
  );

  const [[row]] = await pool.query(
    "SELECT started_at FROM student_sessions WHERE session_id = ?",
    [result.insertId]
  );
  const startedAt = new Date(row.started_at);
  const expiresAt = new Date(startedAt.getTime() + env.sessionTtlMinutes * 60 * 1000);

  res.status(201).json({
    session_id: result.insertId,
    session_token: token,
    student_name: studentName,
    class_label: classLabel,
    grade_level: grade,
    stage_level: stage,
    total_questions: total,
    started_at: startedAt.toISOString(),
    expires_at: expiresAt.toISOString(),
  });
};

// ---------------------------------------------------------------------------
// POST /api/sessions/:sessionId/submit
// Header: Authorization: Bearer <session_token>
// ---------------------------------------------------------------------------
const getBearerToken = (req) => {
  const match = (req.get("authorization") || "").match(/^Bearer\s+([a-f0-9]{64})$/i);
  return match ? match[1].toLowerCase() : null;
};

const parseAnswers = (body) => {
  const answers = body?.answers;
  if (!Array.isArray(answers)) {
    throw new HttpError(400, "Field answers wajib berupa array.");
  }
  if (answers.length > MAX_ANSWERS) {
    throw new HttpError(400, "Jumlah jawaban melebihi batas.");
  }

  const seen = new Set();
  return answers.map((item) => {
    const questionId = parsePositiveInt(item?.question_id, "question_id");
    if (seen.has(questionId)) {
      throw new HttpError(400, `Soal ${questionId} dikirim lebih dari satu kali.`);
    }
    seen.add(questionId);

    const selectedOrder = typeof item?.selected_order === "string" ? item.selected_order.trim() : "";
    if (!SELECTED_ORDER_PATTERN.test(selectedOrder)) {
      throw new HttpError(400, `Format selected_order pada soal ${questionId} tidak valid (contoh: "1-2-4").`);
    }
    return { questionId, selectedOrder };
  });
};

// Membuka & mengunci sesi: token harus benar, status aktif, dan belum kedaluwarsa.
const openSession = async (conn, sessionId, token) => {
  const [[session]] = await conn.query(
    `SELECT session_id, token_hash, student_name, grade_id, stage_id, status,
            TIMESTAMPDIFF(SECOND, started_at, NOW()) AS elapsed_seconds
       FROM student_sessions
      WHERE session_id = ?
        FOR UPDATE`,
    [sessionId]
  );
  // Pesan sama untuk "sesi tidak ada" dan "token salah" agar ID sesi tidak bisa ditebak.
  if (!session || !safeEqual(session.token_hash, hashToken(token))) {
    throw new HttpError(401, "Token sesi tidak valid.");
  }
  if (session.status === "completed") {
    throw new HttpError(409, "Sesi ini sudah selesai.");
  }
  if (session.status === "expired" || session.elapsed_seconds > env.sessionTtlMinutes * 60) {
    await conn.query("UPDATE student_sessions SET status = 'expired' WHERE session_id = ?", [sessionId]);
    await conn.commit();
    throw new HttpError(410, "Sesi sudah berakhir. Silakan mulai permainan baru.");
  }
  return session;
};

const loadQuestionIds = async (conn, session) => {
  const [rows] = await conn.query(
    "SELECT question_id FROM questions WHERE grade_id = ? AND stage_id = ? AND is_active = 1",
    [session.grade_id, session.stage_id]
  );
  return new Set(rows.map((r) => r.question_id));
};

// Penilaian sepenuhnya di server: urutan harus persis sama dengan salah satu kunci.
const gradeAnswers = async (conn, session, answers) => {
  if (answers.length === 0) return [];
  const [[stage]] = await conn.query("SELECT points FROM stages WHERE stage_id = ?", [session.stage_id]);
  const [keyRows] = await conn.query(
    "SELECT question_id, sequence FROM v_answer_keys WHERE question_id IN (?)",
    [answers.map((a) => a.questionId)]
  );
  const keys = new Map();
  for (const row of keyRows) {
    if (!keys.has(row.question_id)) keys.set(row.question_id, new Set());
    keys.get(row.question_id).add(row.sequence);
  }
  return answers.map((a) => {
    const isCorrect = keys.get(a.questionId)?.has(a.selectedOrder) ?? false;
    return { ...a, isCorrect, pointsEarned: isCorrect ? stage.points : 0 };
  });
};

const saveAnswers = (conn, sessionId, graded) =>
  conn.query(
    `INSERT INTO session_answers (session_id, question_id, selected_order, is_correct, points_earned)
     VALUES ?`,
    [graded.map((r) => [sessionId, r.questionId, r.selectedOrder, r.isCorrect ? 1 : 0, r.pointsEarned])]
  );

// Skor total dihitung dari jawaban yang tersimpan; durasi dihitung server.
const finalizeSession = (conn, sessionId) =>
  conn.query(
    `UPDATE student_sessions s
        SET s.status = 'completed',
            s.total_score = (SELECT COALESCE(SUM(points_earned), 0) FROM session_answers WHERE session_id = s.session_id),
            s.correct_count = (SELECT COALESCE(SUM(is_correct), 0) FROM session_answers WHERE session_id = s.session_id),
            s.completed_at = NOW(),
            s.duration_seconds = TIMESTAMPDIFF(SECOND, s.started_at, NOW())
      WHERE s.session_id = ? AND s.status = 'active'`,
    [sessionId]
  );

const buildSummary = async (conn, session, totalQuestions) => {
  const [[row]] = await conn.query(
    "SELECT total_score, correct_count, duration_seconds, completed_at FROM student_sessions WHERE session_id = ?",
    [session.session_id]
  );
  const [results] = await conn.query(
    "SELECT question_id, is_correct, points_earned FROM session_answers WHERE session_id = ? ORDER BY question_id",
    [session.session_id]
  );
  return {
    session_id: session.session_id,
    student_name: session.student_name,
    total_score: row.total_score,
    correct_count: row.correct_count,
    total_questions: totalQuestions,
    duration_seconds: row.duration_seconds,
    completed_at: new Date(row.completed_at).toISOString(),
    results: results.map((r) => ({
      question_id: r.question_id,
      is_correct: Boolean(r.is_correct),
      points_earned: r.points_earned,
    })),
  };
};

const withTransaction = async (work) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
};

// ---------------------------------------------------------------------------
// POST /api/sessions/:sessionId/answer   (cek jawaban PER SOAL)
// Body: { "question_id": 1, "selected_order": "1-3-5" }
// Setelah soal terakhir dijawab, sesi otomatis selesai dan "summary" ikut dikirim.
// ---------------------------------------------------------------------------
export const answerQuestion = async (req, res) => {
  const sessionId = parsePositiveInt(req.params.sessionId, "ID sesi");
  const token = getBearerToken(req);
  if (!token) throw new HttpError(401, "Token sesi tidak ada atau tidak valid.");
  const [answer] = parseAnswers({ answers: [req.body] });

  const payload = await withTransaction(async (conn) => {
    const session = await openSession(conn, sessionId, token);
    const validIds = await loadQuestionIds(conn, session);
    if (!validIds.has(answer.questionId)) {
      throw new HttpError(400, `Soal ${answer.questionId} bukan bagian dari sesi ini.`);
    }
    const [[already]] = await conn.query(
      "SELECT COUNT(*) AS total FROM session_answers WHERE session_id = ? AND question_id = ?",
      [sessionId, answer.questionId]
    );
    if (already.total > 0) throw new HttpError(409, "Soal ini sudah dijawab.");

    const [graded] = await gradeAnswers(conn, session, [answer]);
    await saveAnswers(conn, sessionId, [graded]);

    const [[count]] = await conn.query(
      "SELECT COUNT(*) AS answered FROM session_answers WHERE session_id = ?",
      [sessionId]
    );
    const finished = count.answered >= validIds.size;
    let summary = null;
    if (finished) {
      await finalizeSession(conn, sessionId);
      summary = await buildSummary(conn, session, validIds.size);
    }
    return {
      question_id: graded.questionId,
      is_correct: graded.isCorrect,
      points_earned: graded.pointsEarned,
      answered_count: count.answered,
      total_questions: validIds.size,
      finished,
      summary,
    };
  });

  res.json(payload);
};

// ---------------------------------------------------------------------------
// POST /api/sessions/:sessionId/submit   (menyelesaikan sesi)
// - Mode per soal: kirim body kosong / answers [] saat waktu habis atau siswa selesai lebih awal.
// - Mode sekaligus: kirim semua jawaban di "answers". Soal yang sudah dijawab dilewati.
// ---------------------------------------------------------------------------
export const submitSession = async (req, res) => {
  const sessionId = parsePositiveInt(req.params.sessionId, "ID sesi");
  const token = getBearerToken(req);
  if (!token) throw new HttpError(401, "Token sesi tidak ada atau tidak valid.");
  const answers = req.body?.answers === undefined ? [] : parseAnswers(req.body);

  const summary = await withTransaction(async (conn) => {
    const session = await openSession(conn, sessionId, token);
    const validIds = await loadQuestionIds(conn, session);
    for (const a of answers) {
      if (!validIds.has(a.questionId)) {
        throw new HttpError(400, `Soal ${a.questionId} bukan bagian dari sesi ini.`);
      }
    }
    const [saved] = await conn.query(
      "SELECT question_id FROM session_answers WHERE session_id = ?",
      [sessionId]
    );
    const savedIds = new Set(saved.map((r) => r.question_id));
    const graded = await gradeAnswers(conn, session, answers.filter((a) => !savedIds.has(a.questionId)));
    if (graded.length > 0) await saveAnswers(conn, sessionId, graded);

    await finalizeSession(conn, sessionId);
    return buildSummary(conn, session, validIds.size);
  });

  res.json(summary);
};
