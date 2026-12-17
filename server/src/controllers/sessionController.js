import { pool, withTransaction } from "../config/db.js";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";
import { generateToken, hashToken, safeEqual } from "../utils/token.js";
import { cleanName, cleanOptionalName, parsePositiveInt } from "../utils/validators.js";

const MAX_ANSWERS = 50;
// Format urutan kartu dari frontend, contoh: "1-2-4"
const SELECTED_ORDER_PATTERN = /^\d{1,2}(-\d{1,2})*$/;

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

// ---------------------------------------------------------------------------
// POST /api/sessions/start
// Body: { student_name, class_label?, package_id }
// ---------------------------------------------------------------------------
export const startSession = async (req, res) => {
  const body = req.body ?? {};
  const studentName = cleanName(body.student_name, "Nama siswa", 50);
  const classLabel = cleanOptionalName(body.class_label, "Kelas/rombel", 30);
  const packageId = parsePositiveInt(body.package_id, "package_id");

  const { rows: found } = await pool.query(
    `SELECT p.package_id, p.package_code, p.title, p.grade_id, p.stage_id,
            (SELECT COUNT(*) FROM questions q WHERE q.package_id = p.package_id AND q.is_active) AS total
       FROM question_packages p
      WHERE p.package_id = $1 AND p.is_active`,
    [packageId]
  );
  const pkg = found[0];
  if (!pkg) throw new HttpError(404, "Paket tidak ditemukan.");
  if (pkg.total === 0) throw new HttpError(404, "Paket ini belum memiliki soal.");

  // Token asli hanya dikirim sekali ke siswa; database menyimpan hash-nya saja.
  const token = generateToken();
  const { rows } = await pool.query(
    `INSERT INTO student_sessions (token_hash, student_name, class_label, package_id)
     VALUES ($1, $2, $3, $4)
     RETURNING session_id, started_at`,
    [hashToken(token), studentName, classLabel, packageId]
  );
  const { session_id: sessionId, started_at: startedAt } = rows[0];
  const expiresAt = new Date(startedAt.getTime() + env.sessionTtlMinutes * 60 * 1000);

  res.status(201).json({
    session_id: sessionId,
    session_token: token,
    student_name: studentName,
    class_label: classLabel,
    package_id: pkg.package_id,
    package_code: pkg.package_code,
    package_title: pkg.title,
    grade_level: pkg.grade_id,
    stage_level: pkg.stage_id,
    total_questions: pkg.total,
    started_at: startedAt.toISOString(),
    expires_at: expiresAt.toISOString(),
  });
};

// ---------------------------------------------------------------------------
// Fungsi bantu (dipakai /answer dan /submit, selalu di dalam transaksi)
// ---------------------------------------------------------------------------

// Membuka & mengunci sesi: token harus benar, status aktif, dan belum kedaluwarsa.
const openSession = async (client, sessionId, token) => {
  const { rows } = await client.query(
    `SELECT session_id, token_hash, student_name, package_id, status,
            EXTRACT(EPOCH FROM (NOW() - started_at))::int AS elapsed_seconds
       FROM student_sessions
      WHERE session_id = $1
        FOR UPDATE`,
    [sessionId]
  );
  const session = rows[0];

  // Pesan sama untuk "sesi tidak ada" dan "token salah" agar ID sesi tidak bisa ditebak.
  if (!session || !safeEqual(session.token_hash, hashToken(token))) {
    throw new HttpError(401, "Token sesi tidak valid.");
  }
  if (session.status === "completed") {
    throw new HttpError(409, "Sesi ini sudah selesai.");
  }
  if (session.status === "expired" || session.elapsed_seconds > env.sessionTtlMinutes * 60) {
    await client.query("UPDATE student_sessions SET status = 'expired' WHERE session_id = $1", [sessionId]);
    return { expired: true };
  }
  return { session };
};

// Soal aktif milik paket sesi ini.
const loadQuestionIds = async (client, session) => {
  const { rows } = await client.query(
    "SELECT question_id FROM questions WHERE package_id = $1 AND is_active",
    [session.package_id]
  );
  return new Set(rows.map((r) => r.question_id));
};

// Penilaian sepenuhnya di server: urutan harus persis sama dengan salah satu kunci.
const gradeAnswers = async (client, session, answers) => {
  if (answers.length === 0) return [];
  const { rows: stageRows } = await client.query(
    `SELECT st.points FROM question_packages p
       JOIN stages st ON st.stage_id = p.stage_id
      WHERE p.package_id = $1`,
    [session.package_id]
  );
  const points = stageRows[0].points;

  const { rows: keyRows } = await client.query(
    "SELECT question_id, sequence FROM v_answer_keys WHERE question_id = ANY($1::int[])",
    [answers.map((a) => a.questionId)]
  );
  const keys = new Map();
  for (const row of keyRows) {
    if (!keys.has(row.question_id)) keys.set(row.question_id, new Set());
    keys.get(row.question_id).add(row.sequence);
  }
  return answers.map((a) => {
    const isCorrect = keys.get(a.questionId)?.has(a.selectedOrder) ?? false;
    return { ...a, isCorrect, pointsEarned: isCorrect ? points : 0 };
  });
};

const saveAnswers = (client, sessionId, graded) =>
  client.query(
    `INSERT INTO session_answers (session_id, question_id, selected_order, is_correct, points_earned)
     SELECT $1, t.question_id, t.selected_order, t.is_correct, t.points_earned
       FROM unnest($2::int[], $3::text[], $4::bool[], $5::int[])
            AS t(question_id, selected_order, is_correct, points_earned)`,
    [
      sessionId,
      graded.map((r) => r.questionId),
      graded.map((r) => r.selectedOrder),
      graded.map((r) => r.isCorrect),
      graded.map((r) => r.pointsEarned),
    ]
  );

// Skor total dihitung dari jawaban yang tersimpan; durasi dihitung server.
const finalizeSession = (client, sessionId) =>
  client.query(
    `UPDATE student_sessions s
        SET status = 'completed',
            total_score = (SELECT COALESCE(SUM(a.points_earned), 0)
                             FROM session_answers a WHERE a.session_id = s.session_id),
            correct_count = (SELECT COALESCE(SUM(a.is_correct::int), 0)
                               FROM session_answers a WHERE a.session_id = s.session_id),
            completed_at = NOW(),
            duration_seconds = EXTRACT(EPOCH FROM (NOW() - s.started_at))::int
      WHERE s.session_id = $1 AND s.status = 'active'`,
    [sessionId]
  );

const buildSummary = async (client, session, totalQuestions) => {
  const { rows } = await client.query(
    `SELECT total_score, correct_count, duration_seconds, completed_at
       FROM student_sessions WHERE session_id = $1`,
    [session.session_id]
  );
  const { rows: results } = await client.query(
    `SELECT question_id, is_correct, points_earned
       FROM session_answers WHERE session_id = $1 ORDER BY question_id`,
    [session.session_id]
  );
  const row = rows[0];
  return {
    session_id: session.session_id,
    student_name: session.student_name,
    package_id: session.package_id,
    total_score: row.total_score,
    correct_count: row.correct_count,
    total_questions: totalQuestions,
    duration_seconds: row.duration_seconds,
    completed_at: row.completed_at.toISOString(),
    results: results.map((r) => ({
      question_id: r.question_id,
      is_correct: r.is_correct,
      points_earned: r.points_earned,
    })),
  };
};

// Transaksi yang bisa berakhir "sesi kedaluwarsa": status expired tetap disimpan (COMMIT),
// lalu error 410 dikirim setelah transaksi selesai.
const runInSession = async (sessionId, token, work) => {
  const outcome = await withTransaction(async (client) => {
    const opened = await openSession(client, sessionId, token);
    if (opened.expired) return { expired: true };
    return { value: await work(client, opened.session) };
  });
  if (outcome.expired) {
    throw new HttpError(410, "Sesi sudah berakhir. Silakan mulai permainan baru.");
  }
  return outcome.value;
};

// ---------------------------------------------------------------------------
// POST /api/sessions/:sessionId/answer   (cek jawaban PER SOAL)
// Header: Authorization: Bearer <session_token>
// Body:   { "question_id": 1, "selected_order": "1-3-5" }
// Setelah soal terakhir dijawab, sesi otomatis selesai dan "summary" ikut dikirim.
// ---------------------------------------------------------------------------
export const answerQuestion = async (req, res) => {
  const sessionId = parsePositiveInt(req.params.sessionId, "ID sesi");
  const token = getBearerToken(req);
  if (!token) throw new HttpError(401, "Token sesi tidak ada atau tidak valid.");
  const [answer] = parseAnswers({ answers: [req.body] });

  const payload = await runInSession(sessionId, token, async (client, session) => {
    const validIds = await loadQuestionIds(client, session);
    if (!validIds.has(answer.questionId)) {
      throw new HttpError(400, `Soal ${answer.questionId} bukan bagian dari paket sesi ini.`);
    }
    const { rows: already } = await client.query(
      "SELECT 1 FROM session_answers WHERE session_id = $1 AND question_id = $2",
      [sessionId, answer.questionId]
    );
    if (already.length > 0) throw new HttpError(409, "Soal ini sudah dijawab.");

    const [graded] = await gradeAnswers(client, session, [answer]);
    await saveAnswers(client, sessionId, [graded]);

    const { rows: counted } = await client.query(
      "SELECT COUNT(*) AS answered FROM session_answers WHERE session_id = $1",
      [sessionId]
    );
    const answered = counted[0].answered;
    const finished = answered >= validIds.size;
    let summary = null;
    if (finished) {
      await finalizeSession(client, sessionId);
      summary = await buildSummary(client, session, validIds.size);
    }
    return {
      question_id: graded.questionId,
      is_correct: graded.isCorrect,
      points_earned: graded.pointsEarned,
      answered_count: answered,
      total_questions: validIds.size,
      finished,
      summary,
    };
  });

  res.json(payload);
};

// ---------------------------------------------------------------------------
// POST /api/sessions/:sessionId/submit   (menyelesaikan sesi)
// - Mode per soal: kirim body kosong saat waktu habis atau siswa berhenti lebih awal.
// - Mode sekaligus: kirim semua jawaban di "answers". Soal yang sudah dijawab dilewati.
// ---------------------------------------------------------------------------
export const submitSession = async (req, res) => {
  const sessionId = parsePositiveInt(req.params.sessionId, "ID sesi");
  const token = getBearerToken(req);
  if (!token) throw new HttpError(401, "Token sesi tidak ada atau tidak valid.");
  const answers = req.body?.answers === undefined ? [] : parseAnswers(req.body);

  const summary = await runInSession(sessionId, token, async (client, session) => {
    const validIds = await loadQuestionIds(client, session);
    for (const a of answers) {
      if (!validIds.has(a.questionId)) {
        throw new HttpError(400, `Soal ${a.questionId} bukan bagian dari paket sesi ini.`);
      }
    }
    const { rows: saved } = await client.query(
      "SELECT question_id FROM session_answers WHERE session_id = $1",
      [sessionId]
    );
    const savedIds = new Set(saved.map((r) => r.question_id));
    const graded = await gradeAnswers(client, session, answers.filter((a) => !savedIds.has(a.questionId)));
    if (graded.length > 0) await saveAnswers(client, sessionId, graded);

    await finalizeSession(client, sessionId);
    return buildSummary(client, session, validIds.size);
  });

  res.json(summary);
};
