import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";

const TOKEN_TTL_SECONDS = 8 * 60 * 60;
// Hash palsu agar waktu respon sama, baik email terdaftar maupun tidak.
const DUMMY_HASH = bcrypt.hashSync("password-palsu-untuk-penyamaran", 12);

// POST /api/auth/login
export const login = async (req, res) => {
  const body = req.body ?? {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) throw new HttpError(400, "Email dan password wajib diisi.");
  if (email.length > 150 || password.length > 200) throw new HttpError(401, "Email atau password salah.");

  const { rows } = await pool.query(
    `SELECT teacher_id, name, email, password_hash, is_active, token_version
       FROM teachers WHERE LOWER(email) = $1`,
    [email]
  );
  const teacher = rows[0];
  const passwordOk = await bcrypt.compare(password, teacher?.password_hash ?? DUMMY_HASH);

  // Pesan sama untuk email tidak ada, password salah, maupun akun nonaktif.
  if (!teacher || !passwordOk || !teacher.is_active) {
    throw new HttpError(401, "Email atau password salah.");
  }

  await pool.query("UPDATE teachers SET last_login_at = NOW() WHERE teacher_id = $1", [teacher.teacher_id]);

  const token = jwt.sign({ tv: teacher.token_version }, env.jwtSecret, {
    subject: String(teacher.teacher_id),
    expiresIn: TOKEN_TTL_SECONDS,
    algorithm: "HS256",
  });

  res.json({
    token,
    expires_in: TOKEN_TTL_SECONDS,
    teacher: { id: teacher.teacher_id, name: teacher.name, email: teacher.email },
  });
};

// GET /api/auth/me
export const me = async (req, res) => {
  res.json({ teacher: req.teacher });
};
