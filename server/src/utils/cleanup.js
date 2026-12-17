import { pool } from "../config/db.js";
import { env } from "../config/env.js";

// Sesi yang tidak pernah selesai dan sudah lewat masa berlakunya ditandai expired.
export const expireStaleSessions = async () => {
  const result = await pool.query(
    `UPDATE student_sessions
        SET status = 'expired'
      WHERE status = 'active'
        AND started_at < NOW() - make_interval(mins => $1::int)`,
    [env.sessionTtlMinutes]
  );
  return result.rowCount;
};
