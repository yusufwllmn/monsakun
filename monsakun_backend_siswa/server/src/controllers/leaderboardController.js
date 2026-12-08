import { pool } from "../config/db.js";
import { parseGrade, parseStage, parseLimit } from "../utils/validators.js";

// GET /api/leaderboard?grade=5&level=1&limit=20
// Mengambil percobaan TERBAIK tiap siswa (lihat view v_leaderboard di database).
export const getLeaderboard = async (req, res) => {
  const grade = parseGrade(req.query.grade);
  const stage = parseStage(req.query.level);
  const limit = parseLimit(req.query.limit);

  const [rows] = await pool.query(
    `SELECT rank_no, student_name, class_label, total_score, correct_count,
            duration_seconds, completed_at
       FROM v_leaderboard
      WHERE grade_id = ? AND stage_id = ?
      ORDER BY rank_no
      LIMIT ?`,
    [grade, stage, limit]
  );

  res.json({
    grade_level: grade,
    stage_level: stage,
    leaderboard: rows.map((row) => ({
      rank: Number(row.rank_no),
      student_name: row.student_name,
      class_label: row.class_label,
      total_score: row.total_score,
      correct_count: row.correct_count,
      duration_seconds: row.duration_seconds,
      completed_at: new Date(row.completed_at).toISOString(),
    })),
  });
};
