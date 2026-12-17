import rateLimit from "express-rate-limit";

// Catatan: satu sekolah biasanya memakai SATU alamat IP publik. Karena itu batasnya
// dibuat longgar agar satu kelas (30-40 siswa) tetap bisa bermain bersamaan.
const createLimiter = (limit, message) =>
  rateLimit({
    windowMs: 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: true, message },
  });

export const readLimiter = createLimiter(300, "Terlalu banyak permintaan. Coba lagi sebentar.");
export const startLimiter = createLimiter(120, "Terlalu banyak sesi dimulai. Coba lagi sebentar.");
export const submitLimiter = createLimiter(120, "Terlalu banyak pengiriman jawaban. Coba lagi sebentar.");
// Satu siswa mengirim ~10 jawaban per sesi, jadi batasnya jauh lebih besar.
export const answerLimiter = createLimiter(600, "Terlalu banyak jawaban dikirim. Coba lagi sebentar.");

// Login guru: dibatasi ketat terhadap tebakan password. Login yang berhasil tidak dihitung.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: true, message: "Terlalu banyak percobaan login. Coba lagi dalam 15 menit." },
});

export const adminLimiter = createLimiter(300, "Terlalu banyak permintaan. Coba lagi sebentar.");
