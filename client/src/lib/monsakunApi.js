// monsakunApi.js
// Salin ke project frontend, misal: src/lib/monsakunApi.js
// Env (opsional, Vite): VITE_API_URL. Jika kosong, otomatis memakai server produksi.
// Untuk backend lokal: VITE_API_URL=http://localhost:8000 di .env.local
// Jika bukan Vite, ganti baris API_URL dengan sumber env milik framework kamu.

const DEFAULT_API_URL = "https://monsakunapi.vercel.app";
const API_URL = (import.meta.env?.VITE_API_URL || DEFAULT_API_URL).replace(/\/+$/, "");
export const API_BASE_URL = API_URL; // berguna untuk debugging di Console

/* ========================================================================== */
/* 1. Dasar: error, penyimpanan token, fungsi request                          */
/* ========================================================================== */

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status; // 0 = tidak bisa konek, 401, 409, 410, 429, dst.
  }
}

// ---- Sesi siswa (disimpan di sessionStorage, hilang saat tab ditutup) ----
const SESSION_KEY = "monsakun_session";

export const saveSession = (s) => sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
export const loadSession = () => {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch { return null; }
};
export const clearSession = () => sessionStorage.removeItem(SESSION_KEY);

// ---- Token guru ----
const TEACHER_KEY = "monsakun_teacher_token";

export const getTeacherToken = () => sessionStorage.getItem(TEACHER_KEY);
export const setTeacherToken = (t) => sessionStorage.setItem(TEACHER_KEY, t);
export const clearTeacherToken = () => sessionStorage.removeItem(TEACHER_KEY);
export const isTeacherLoggedIn = () => Boolean(getTeacherToken());

// ---- Fungsi request inti ----
function buildQuery(query) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query || {})) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

async function request(path, { method = "GET", body, token, query } = {}) {
  let res;
  try {
    res = await fetch(`${API_URL}/api${path}${buildQuery(query)}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Tidak bisa terhubung ke server. Periksa koneksi internet.", 0);
  }

  const data = await res.json().catch(() => null);
  if (data === null) {
    // Biasanya: VITE_API_URL salah, atau Vercel Deployment Protection aktif (balasan HTML).
    throw new ApiError("Server tidak mengembalikan data yang valid. Periksa alamat API.", res.status);
  }
  if (!res.ok) throw new ApiError(data.message || "Terjadi kesalahan pada server.", res.status);
  return data;
}

// Request khusus guru: otomatis memakai token tersimpan.
// Jika 401, token dihapus. UI cukup menangkap error.status === 401 lalu redirect ke login.
async function teacherRequest(path, options = {}) {
  const token = getTeacherToken();
  if (!token) throw new ApiError("Anda harus login terlebih dahulu.", 401);
  try {
    return await request(path, { ...options, token });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) clearTeacherToken();
    throw err;
  }
}

// Sesi yang sudah mati di server tidak ada gunanya disimpan: 401 (token salah),
// 410 (kedaluwarsa), atau 409 "Sesi ini sudah selesai." -> hapus sesi lokal.
function dropSessionIfDead(err) {
  if (!(err instanceof ApiError)) return;
  const dead =
    err.status === 401 || err.status === 410 || (err.status === 409 && /sudah selesai/i.test(err.message));
  if (dead) clearSession();
}

// Ambil sesi dari argumen, atau dari sessionStorage jika tidak diberikan.
function resolveSession(session) {
  const s = session || loadSession();
  if (!s?.session_id || !s?.session_token) {
    throw new ApiError("Sesi permainan tidak ditemukan. Silakan mulai permainan baru.", 401);
  }
  return s;
}

/* ========================================================================== */
/* 2. Umum                                                                     */
/* ========================================================================== */

// GET /api/health
export const getHealth = () => request("/health");

/* ========================================================================== */
/* 3. Siswa (publik)                                                           */
/* ========================================================================== */

// GET /api/packages?grade=&level=
// Kembali: { total_packages, data: [{ package_id, package_code, title, description,
//            grade_level, stage_level, total_questions, points_per_question }] }
export const getPackages = ({ grade, level } = {}) =>
  request("/packages", { query: { grade, level } });

// GET /api/packages/:packageId/questions
// Kembali: { package, total_questions, data: [{ id, question_code, question_number,
//            jumlah_kartu, soal_cerita, cards: [{ card_number, text }], points }] }
export const getPackageQuestions = (packageId) =>
  request(`/packages/${packageId}/questions`);

// POST /api/sessions/start
// Otomatis menyimpan sesi ke sessionStorage (token hanya dikirim server SEKALI).
// Kembali: { session_id, session_token, student_name, package_id, total_questions,
//            started_at, expires_at, ... }
export async function startSession({ studentName, classLabel, packageId }) {
  const session = await request("/sessions/start", {
    method: "POST",
    body: {
      student_name: studentName,
      class_label: classLabel || undefined,
      package_id: Number(packageId),
    },
  });
  saveSession({ ...session, answered: [] });
  return session;
}

// POST /api/sessions/:id/answer
// selectedCards: array nomor kartu sesuai urutan klik, contoh [1, 3, 5]  (atau string "1-3-5")
// Kembali: { question_id, is_correct, points_earned, answered_count, total_questions,
//            finished, summary }   <- summary terisi saat finished === true
// Saat finished === true, sesi lokal otomatis dihapus (juga saat 401/410/409 "sudah selesai").
export async function answerQuestion({ questionId, selectedCards, session }) {
  const s = resolveSession(session);
  const selected_order = Array.isArray(selectedCards) ? selectedCards.join("-") : String(selectedCards);

  let result;
  try {
    result = await request(`/sessions/${s.session_id}/answer`, {
      method: "POST",
      token: s.session_token,
      body: { question_id: Number(questionId), selected_order },
    });
  } catch (err) {
    dropSessionIfDead(err);
    throw err;
  }

  const stored = loadSession();
  if (stored && stored.session_id === s.session_id) {
    if (result.finished) clearSession();
    else saveSession({ ...stored, answered: [...(stored.answered || []), Number(questionId)] });
  }
  return result;
}

// POST /api/sessions/:id/submit
// answers kosong/tidak diisi = hanya menyelesaikan sesi (waktu habis atau siswa berhenti).
// answers: [{ questionId, selectedCards }]  = mode kirim sekaligus.
// Kembali: summary { session_id, total_score, correct_count, total_questions,
//          duration_seconds, completed_at, results: [...] }
export async function submitSession({ answers, session } = {}) {
  const s = resolveSession(session);
  const body = {};
  if (answers && answers.length > 0) {
    body.answers = answers.map((a) => ({
      question_id: Number(a.questionId),
      selected_order: Array.isArray(a.selectedCards) ? a.selectedCards.join("-") : String(a.selectedCards),
    }));
  }
  let summary;
  try {
    summary = await request(`/sessions/${s.session_id}/submit`, {
      method: "POST",
      token: s.session_token,
      body,
    });
  } catch (err) {
    dropSessionIfDead(err);
    throw err;
  }
  clearSession();
  return summary;
}

// GET /api/leaderboard?package_id=&grade=&level=&limit=
// Kembali: { filters, leaderboard: [{ rank, student_name, class_label, total_score,
//            correct_count, duration_seconds, completed_at, ... }] }
export const getLeaderboard = ({ packageId, grade, level, limit } = {}) =>
  request("/leaderboard", { query: { package_id: packageId, grade, level, limit } });

/* ========================================================================== */
/* 4. Guru: autentikasi                                                        */
/* ========================================================================== */

// POST /api/auth/login   (token otomatis disimpan; berlaku 8 jam)
// Kembali: { token, expires_in, teacher: { id, name, email } }
export async function login(email, password) {
  const data = await request("/auth/login", { method: "POST", body: { email, password } });
  setTeacherToken(data.token);
  return data;
}

export const logout = () => clearTeacherToken();

// GET /api/auth/me   (cek token masih berlaku)
// Kembali: { teacher: { id, name, email } }
export const getMe = () => teacherRequest("/auth/me");

/* ========================================================================== */
/* 5. Guru: paket                                                              */
/* ========================================================================== */

// GET /api/admin/packages?grade=&level=&is_active=
// Kembali: { total_packages, data: [{ package_id, package_code, title, description,
//            grade_level, stage_level, is_active, total_questions, all_questions,
//            completed_sessions, created_at, updated_at }] }
export const adminListPackages = ({ grade, level, isActive } = {}) =>
  teacherRequest("/admin/packages", { query: { grade, level, is_active: isActive } });

// GET /api/admin/packages/:id
// Kembali: { package, questions: [ ...lengkap dengan answer_keys, is_locked ] }
export const adminGetPackage = (packageId) => teacherRequest(`/admin/packages/${packageId}`);

// POST /api/admin/packages    (paket baru default draf: isActive false)
// questions: [{ soal_cerita, cards: [...], answer_keys: ["1-2-3"], status_validasi? }]
// Kembali (201): { package, questions }
export const adminCreatePackage = ({ title, description, gradeLevel, stageLevel, isActive = false, questions = [] }) =>
  teacherRequest("/admin/packages", {
    method: "POST",
    body: {
      title,
      description: description || undefined,
      grade_level: Number(gradeLevel),
      stage_level: Number(stageLevel),
      is_active: isActive,
      questions,
    },
  });

// PUT /api/admin/packages/:id    changes: { title?, description?, is_active?, grade_level?, stage_level? }
// Kembali: { package, questions }
export const adminUpdatePackage = (packageId, changes) =>
  teacherRequest(`/admin/packages/${packageId}`, { method: "PUT", body: changes });

// DELETE /api/admin/packages/:id   (soft delete: hanya disembunyikan)
// Kembali: { package_id, is_active: false }
export const adminDeletePackage = (packageId) =>
  teacherRequest(`/admin/packages/${packageId}`, { method: "DELETE" });

/* ========================================================================== */
/* 6. Guru: soal                                                               */
/* ========================================================================== */

// POST /api/admin/packages/:id/questions
// Maks 50 soal/request, tetapi body dibatasi 20 KB: kirim 5-10 soal per panggilan.
// Kembali (201): { package_id, added: [ ...soal baru ] }
export const adminAddQuestions = (packageId, questions) =>
  teacherRequest(`/admin/packages/${packageId}/questions`, { method: "POST", body: { questions } });

// GET /api/admin/questions?package_id=&grade=&level=&is_active=
// Kembali: { total_questions, data: [ { id, question_code, soal_cerita, cards,
//            answer_keys, status_validasi, is_active, is_locked, ... } ] }
export const adminListQuestions = ({ packageId, grade, level, isActive } = {}) =>
  teacherRequest("/admin/questions", {
    query: { package_id: packageId, grade, level, is_active: isActive },
  });

// PUT /api/admin/questions/:id
// changes: { soal_cerita?, status_validasi?, is_active?, cards?, answer_keys? }
// cards/answer_keys ditolak 409 jika soal sudah pernah dijawab (is_locked).
// Kembali: satu objek soal
export const adminUpdateQuestion = (questionId, changes) =>
  teacherRequest(`/admin/questions/${questionId}`, { method: "PUT", body: changes });

// DELETE /api/admin/questions/:id   (soft delete)
// Kembali: { question_id, is_active: false }
export const adminDeleteQuestion = (questionId) =>
  teacherRequest(`/admin/questions/${questionId}`, { method: "DELETE" });

/* ========================================================================== */
/* 7. Pembantu opsional                                                        */
/* ========================================================================== */

// 125 -> "2:05"
export const formatDuration = (seconds) => {
  const s = Math.max(0, Number(seconds) || 0);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

// Sisa waktu sesi dalam detik, dari expires_at.
export const secondsUntil = (isoString) =>
  Math.max(0, Math.floor((new Date(isoString).getTime() - Date.now()) / 1000));

// Jika UI memakai nama field berbeda, ubah di sini saja, bukan di komponen.
export const normalizeQuestion = (q) => ({
  id: q.id,
  number: q.question_number,
  story: q.soal_cerita,
  points: q.points,
  cards: q.cards.map((c) => ({ number: c.card_number, text: c.text })),
});

export const normalizePackage = (p) => ({
  id: p.package_id,
  code: p.package_code,
  title: p.title,
  description: p.description,
  grade: p.grade_level,
  level: p.stage_level,
  totalQuestions: p.total_questions,
  pointsPerQuestion: p.points_per_question,
});

export const ANSWER_LENGTH = 3; // tiap jawaban = 3 kartu (semua level)
