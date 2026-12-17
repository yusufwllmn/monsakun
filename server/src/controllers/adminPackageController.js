import { pool, withTransaction } from "../config/db.js";
import { HttpError } from "../utils/httpError.js";
import {
  cleanText,
  parseGrade,
  parseOptionalBool,
  parseOptionalGrade,
  parseOptionalStage,
  parsePositiveInt,
  parseStage,
} from "../utils/validators.js";
import { parseQuestionList, validateNewQuestion } from "../utils/questionValidator.js";
import { fetchPackages, fetchQuestions, getPackageDetail, getStage, insertQuestion } from "../services/questionService.js";

// GET /api/admin/packages?grade=&level=&is_active=
export const listPackages = async (req, res) => {
  const data = await fetchPackages(pool, {
    grade: parseOptionalGrade(req.query.grade),
    stage: parseOptionalStage(req.query.level),
    isActive: parseOptionalBool(req.query.is_active, "is_active"),
  });
  res.json({ total_packages: data.length, data });
};

// GET /api/admin/packages/:packageId  (paket + semua soal, kartu, dan kunci jawaban)
export const getPackage = async (req, res) => {
  const packageId = parsePositiveInt(req.params.packageId, "ID paket");
  res.json(await getPackageDetail(pool, packageId));
};

// POST /api/admin/packages  (paket + soal-soalnya dalam satu permintaan)
export const createPackage = async (req, res) => {
  const body = req.body ?? {};
  const title = cleanText(body.title, "Judul paket", 150);
  const description = cleanText(body.description, "Deskripsi", 1000, false);
  const grade = parseGrade(body.grade_level);
  const stageId = parseStage(body.stage_level);
  // Paket baru berstatus draf (tidak tampil ke siswa) sampai guru menerbitkannya.
  const isActive = parseOptionalBool(body.is_active, "is_active") ?? false;

  const rawQuestions = body.questions ?? [];
  const questions = Array.isArray(rawQuestions) && rawQuestions.length === 0 ? [] : parseQuestionList(rawQuestions);
  if (isActive && questions.length === 0) {
    throw new HttpError(400, "Paket tidak bisa diterbitkan karena belum memiliki soal.");
  }

  const stage = await getStage(pool, stageId);
  const parsed = questions.map((q, i) => validateNewQuestion(q, stage, `Soal ${i + 1}`));

  // Kode paket dihitung dari paket yang ada. Jika dua permintaan bersamaan menghasilkan kode yang
  // sama, database menolak yang kedua (unique) dan kita mengulang dengan kode baru.
  const createOnce = () => withTransaction(async (client) => {
    const { rows: codes } = await client.query(
      "SELECT package_code FROM question_packages WHERE grade_id = $1 AND stage_id = $2",
      [grade, stageId]
    );
    const nextNumber =
      codes.reduce((max, { package_code: code }) => {
        const match = /-P(\d+)$/.exec(code);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 0) + 1;

    const { rows } = await client.query(
      `INSERT INTO question_packages (package_code, title, description, grade_id, stage_id, is_active, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING package_id, package_code`,
      [`K${grade}-L${stageId}-P${nextNumber}`, title, description, grade, stageId, isActive, req.teacher.id]
    );
    const pkg = rows[0];

    for (let i = 0; i < parsed.length; i += 1) {
      await insertQuestion(client, { pkg, number: i + 1, ...parsed[i], createdBy: req.teacher.id });
    }
    return pkg.package_id;
  });

  let packageId;
  for (let attempt = 1; ; attempt += 1) {
    try {
      packageId = await createOnce();
      break;
    } catch (err) {
      if (err.code === "23505" && attempt < 5) continue;
      throw err;
    }
  }

  res.status(201).json(await getPackageDetail(pool, packageId));
};

// POST /api/admin/packages/:packageId/questions   Body: { questions: [ ... ] }
export const addQuestions = async (req, res) => {
  const packageId = parsePositiveInt(req.params.packageId, "ID paket");
  const inputs = parseQuestionList(req.body?.questions);

  const { rows: found } = await pool.query(
    "SELECT package_id, package_code, stage_id FROM question_packages WHERE package_id = $1",
    [packageId]
  );
  if (!found[0]) throw new HttpError(404, "Paket tidak ditemukan.");

  const stage = await getStage(pool, found[0].stage_id);
  const parsed = inputs.map((q, i) => validateNewQuestion(q, stage, `Soal ${i + 1}`));

  const ids = await withTransaction(async (client) => {
    // Kunci baris paket agar dua permintaan bersamaan tidak memakai nomor soal yang sama.
    await client.query("SELECT 1 FROM question_packages WHERE package_id = $1 FOR UPDATE", [packageId]);
    const { rows } = await client.query(
      "SELECT COALESCE(MAX(question_number), 0) AS last FROM questions WHERE package_id = $1",
      [packageId]
    );
    const created = [];
    for (let i = 0; i < parsed.length; i += 1) {
      created.push(
        await insertQuestion(client, {
          pkg: found[0],
          number: rows[0].last + i + 1,
          ...parsed[i],
          createdBy: req.teacher.id,
        })
      );
    }
    return created;
  });

  res.status(201).json({ package_id: packageId, added: await fetchQuestions(pool, { ids }) });
};

// PUT /api/admin/packages/:packageId   (title, description, is_active, grade_level, stage_level)
export const updatePackage = async (req, res) => {
  const packageId = parsePositiveInt(req.params.packageId, "ID paket");
  const body = req.body ?? {};

  const updates = {};
  if (body.title !== undefined) updates.title = cleanText(body.title, "Judul paket", 150);
  if (body.description !== undefined) updates.description = cleanText(body.description, "Deskripsi", 1000, false);
  if (body.is_active !== undefined) {
    const value = parseOptionalBool(body.is_active, "is_active");
    if (value === null) throw new HttpError(400, "is_active harus true atau false.");
    updates.is_active = value;
  }
  if (body.grade_level !== undefined) updates.grade_id = parseGrade(body.grade_level);
  if (body.stage_level !== undefined) updates.stage_id = parseStage(body.stage_level);
  if (Object.keys(updates).length === 0) throw new HttpError(400, "Tidak ada data yang diubah.");

  await withTransaction(async (client) => {
    const { rows } = await client.query(
      "SELECT grade_id, stage_id FROM question_packages WHERE package_id = $1 FOR UPDATE",
      [packageId]
    );
    const current = rows[0];
    if (!current) throw new HttpError(404, "Paket tidak ditemukan.");

    const gradeChanged = updates.grade_id !== undefined && updates.grade_id !== current.grade_id;
    const stageChanged = updates.stage_id !== undefined && updates.stage_id !== current.stage_id;
    if (gradeChanged || stageChanged) {
      const { rows: all } = await client.query("SELECT COUNT(*) AS total FROM questions WHERE package_id = $1", [packageId]);
      if (all[0].total > 0) {
        throw new HttpError(409, "Kelas dan level tidak bisa diubah karena paket sudah memiliki soal.");
      }
    }
    if (updates.is_active === true) {
      const { rows: active } = await client.query(
        "SELECT COUNT(*) AS total FROM questions WHERE package_id = $1 AND is_active",
        [packageId]
      );
      if (active[0].total === 0) {
        throw new HttpError(400, "Paket tidak bisa diterbitkan karena belum memiliki soal aktif.");
      }
    }

    // Nama kolom berasal dari daftar tetap di atas (bukan input pengguna).
    const columns = Object.keys(updates);
    const setClause = columns.map((column, i) => `${column} = $${i + 2}`).join(", ");
    await client.query(`UPDATE question_packages SET ${setClause} WHERE package_id = $1`, [
      packageId,
      ...columns.map((column) => updates[column]),
    ]);
  });

  res.json(await getPackageDetail(pool, packageId));
};

// DELETE /api/admin/packages/:packageId   (soft delete: paket disembunyikan dari siswa)
export const deletePackage = async (req, res) => {
  const packageId = parsePositiveInt(req.params.packageId, "ID paket");
  const { rowCount } = await pool.query(
    "UPDATE question_packages SET is_active = FALSE WHERE package_id = $1",
    [packageId]
  );
  if (rowCount === 0) throw new HttpError(404, "Paket tidak ditemukan.");
  res.json({ package_id: packageId, is_active: false });
};
