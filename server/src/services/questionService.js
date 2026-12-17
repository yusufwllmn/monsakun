import { HttpError } from "../utils/httpError.js";

export const getStage = async (client, stageId) => {
  const { rows } = await client.query(
    "SELECT stage_id, card_count, answer_length FROM stages WHERE stage_id = $1",
    [stageId]
  );
  return rows[0];
};

// ---- Tulis (selalu dipanggil di dalam transaksi) --------------------------
export const insertCards = (client, questionId, cards) =>
  client.query(
    `INSERT INTO cards (question_id, card_number, card_text)
     SELECT $1::int, t.n::smallint, t.txt
       FROM unnest($2::int[], $3::text[]) AS t(n, txt)
     ON CONFLICT (question_id, card_number) DO UPDATE SET card_text = EXCLUDED.card_text`,
    [questionId, cards.map((_, i) => i + 1), cards]
  );

// keys: array urutan, contoh [[1,2,4],[1,3,5]]. Menggantikan seluruh kunci lama.
export const replaceKeys = async (client, questionId, keys) => {
  await client.query("DELETE FROM answer_combinations WHERE question_id = $1", [questionId]);
  for (let i = 0; i < keys.length; i += 1) {
    const { rows } = await client.query(
      `INSERT INTO answer_combinations (question_id, combination_number)
       VALUES ($1, $2) RETURNING combination_id`,
      [questionId, i + 1]
    );
    await client.query(
      `INSERT INTO answer_combination_cards (question_id, combination_id, card_id, position)
       SELECT $1::int, $2::int, c.card_id, t.ord::smallint
         FROM unnest($3::int[]) WITH ORDINALITY AS t(num, ord)
         JOIN cards c ON c.question_id = $1::int AND c.card_number = t.num`,
      [questionId, rows[0].combination_id, keys[i]]
    );
  }
};

// Kode soal dibuat otomatis: <kode paket>-<nomor 2 digit>, contoh K4-L1-P2-03
export const insertQuestion = async (client, { pkg, number, story, cards, keys, status, createdBy }) => {
  const code = `${pkg.package_code}-${String(number).padStart(2, "0")}`;
  const { rows } = await client.query(
    `INSERT INTO questions (question_code, package_id, question_number, story, validation_status, created_by)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING question_id`,
    [code, pkg.package_id, number, story, status, createdBy]
  );
  const questionId = rows[0].question_id;
  await insertCards(client, questionId, cards);
  await replaceKeys(client, questionId, keys);
  return questionId;
};

// ---- Baca -----------------------------------------------------------------
// Filter: packageId, grade, stage, isActive, ids (semua opsional)
export const fetchQuestions = async (client, { packageId = null, grade = null, stage = null, isActive = null, ids = null } = {}) => {
  const { rows } = await client.query(
    `SELECT q.question_id, q.question_code, q.package_id, p.grade_id, p.stage_id,
            q.question_number, q.story, q.validation_status, q.is_active,
            EXISTS (SELECT 1 FROM session_answers sa WHERE sa.question_id = q.question_id) AS is_locked
       FROM questions q
       JOIN question_packages p ON p.package_id = q.package_id
      WHERE ($1::int IS NULL OR q.package_id = $1)
        AND ($2::smallint IS NULL OR p.grade_id = $2)
        AND ($3::smallint IS NULL OR p.stage_id = $3)
        AND ($4::boolean IS NULL OR q.is_active = $4)
        AND ($5::int[] IS NULL OR q.question_id = ANY($5))
      ORDER BY p.grade_id, p.stage_id, q.package_id, q.question_number`,
    [packageId, grade, stage, isActive, ids]
  );
  if (rows.length === 0) return [];

  const questionIds = rows.map((r) => r.question_id);
  const { rows: cardRows } = await client.query(
    `SELECT question_id, card_number, card_text FROM cards
      WHERE question_id = ANY($1::int[]) ORDER BY question_id, card_number`,
    [questionIds]
  );
  const { rows: keyRows } = await client.query(
    `SELECT question_id, sequence FROM v_answer_keys
      WHERE question_id = ANY($1::int[]) ORDER BY question_id, combination_id`,
    [questionIds]
  );

  const cardsBy = new Map();
  for (const c of cardRows) {
    if (!cardsBy.has(c.question_id)) cardsBy.set(c.question_id, []);
    cardsBy.get(c.question_id).push({ card_number: c.card_number, text: c.card_text });
  }
  const keysBy = new Map();
  for (const k of keyRows) {
    if (!keysBy.has(k.question_id)) keysBy.set(k.question_id, []);
    keysBy.get(k.question_id).push(k.sequence);
  }

  return rows.map((r) => {
    const cards = cardsBy.get(r.question_id) ?? [];
    return {
      id: r.question_id,
      question_code: r.question_code,
      package_id: r.package_id,
      grade_level: r.grade_id,
      stage_level: r.stage_id,
      question_number: r.question_number,
      jumlah_kartu: cards.length,
      soal_cerita: r.story,
      cards,
      answer_keys: keysBy.get(r.question_id) ?? [],
      status_validasi: r.validation_status,
      is_active: r.is_active,
      is_locked: r.is_locked,
    };
  });
};

export const fetchPackages = async (client, { packageId = null, grade = null, stage = null, isActive = null } = {}) => {
  const { rows } = await client.query(
    `SELECT p.package_id, p.package_code, p.title, p.description, p.grade_id, p.stage_id,
            p.is_active, p.created_at, p.updated_at,
            (SELECT COUNT(*) FROM questions q WHERE q.package_id = p.package_id AND q.is_active) AS total_questions,
            (SELECT COUNT(*) FROM questions q WHERE q.package_id = p.package_id) AS all_questions,
            (SELECT COUNT(*) FROM student_sessions s
              WHERE s.package_id = p.package_id AND s.status = 'completed') AS completed_sessions
       FROM question_packages p
      WHERE ($1::int IS NULL OR p.package_id = $1)
        AND ($2::smallint IS NULL OR p.grade_id = $2)
        AND ($3::smallint IS NULL OR p.stage_id = $3)
        AND ($4::boolean IS NULL OR p.is_active = $4)
      ORDER BY p.grade_id, p.stage_id, p.package_id`,
    [packageId, grade, stage, isActive]
  );
  return rows.map((r) => ({
    package_id: r.package_id,
    package_code: r.package_code,
    title: r.title,
    description: r.description,
    grade_level: r.grade_id,
    stage_level: r.stage_id,
    is_active: r.is_active,
    total_questions: r.total_questions,
    all_questions: r.all_questions,
    completed_sessions: r.completed_sessions,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  }));
};

export const getPackageDetail = async (client, packageId) => {
  const [pkg] = await fetchPackages(client, { packageId });
  if (!pkg) throw new HttpError(404, "Paket tidak ditemukan.");
  const questions = await fetchQuestions(client, { packageId });
  return { package: pkg, questions };
};
