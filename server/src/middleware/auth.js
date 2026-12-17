import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Melindungi endpoint guru. Token dicek ke database di setiap request, sehingga
// akun yang dinonaktifkan atau token_version yang dinaikkan langsung berlaku.
export const requireTeacher = asyncHandler(async (req, res, next) => {
  const match = (req.get("authorization") || "").match(/^Bearer\s+(\S+)$/i);
  if (!match) throw new HttpError(401, "Anda harus login terlebih dahulu.");

  let payload;
  try {
    payload = jwt.verify(match[1], env.jwtSecret, { algorithms: ["HS256"] });
  } catch {
    throw new HttpError(401, "Token tidak valid atau sudah kedaluwarsa. Silakan login ulang.");
  }

  const { rows } = await pool.query(
    "SELECT teacher_id, name, email, is_active, token_version FROM teachers WHERE teacher_id = $1",
    [Number(payload.sub)]
  );
  const teacher = rows[0];
  if (!teacher || !teacher.is_active || teacher.token_version !== payload.tv) {
    throw new HttpError(401, "Sesi login tidak berlaku lagi. Silakan login ulang.");
  }

  req.teacher = { id: teacher.teacher_id, name: teacher.name, email: teacher.email };
  next();
});
