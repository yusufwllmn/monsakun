import { pool } from "../config/db.js";
import { parseLimit, parseOptionalGrade, parseOptionalId, parseOptionalStage } from "../utils/validators.js";

// GET /api/leaderboard?package_id=1&grade=4&level=1&limit=20
// Semua filter opsional; tanpa filter = rangking semua paket.
// Dasarnya percobaan TERBAIK tiap siswa per paket (lihat view v_leaderboard).
export const getLeaderboard = async (req, res) => {
  const packageId = parseOptionalId(req.query.package_id, "package_id");
  const grade = parseOptionalGrade(req.query.grade);
  const stage = parseOptionalStage(req.query.level);
  const limit = parseLimit(req.query.limit);

  // Nomor rank dihitung SETELAH filter, jadi selalu urut 1, 2, 3 untuk filter apa pun.
  const { rows } = await pool.query(
    `SELECT ROW_NUMBER() OVER (
              ORDER BY total_score DESC, duration_seconds ASC, completed_at ASC
            ) AS rank_no,
            package_id, package_code, package_title, grade_id, stage_id,
            student_name, class_label, total_score, correct_count,
            duration_seconds, completed_at
       FROM v_leaderboard
      WHERE ($1::int IS NULL OR package_id = $1)
        AND ($2::smallint IS NULL OR grade_id = $2)
        AND ($3::smallint IS NULL OR stage_id = $3)
      ORDER BY rank_no
      LIMIT $4`,
    [packageId, grade, stage, limit]
  );

  res.json({
    filters: { package_id: packageId, grade_level: grade, stage_level: stage },
    leaderboard: rows.map((row) => ({
      rank: row.rank_no,
      student_name: row.student_name,
      class_label: row.class_label,
      package_id: row.package_id,
      package_code: row.package_code,
      package_title: row.package_title,
      grade_level: row.grade_id,
      stage_level: row.stage_id,
      total_score: row.total_score,
      correct_count: row.correct_count,
      duration_seconds: row.duration_seconds,
      completed_at: row.completed_at.toISOString(),
    })),
  });
};
