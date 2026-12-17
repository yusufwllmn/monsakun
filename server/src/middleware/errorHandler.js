import { HttpError } from "../utils/httpError.js";

export const notFound = (req, res) => {
  res.status(404).json({ error: true, message: "Endpoint tidak ditemukan." });
};

// Semua error dikembalikan dengan format yang sama: { error: true, message }
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: true, message: err.message });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: true, message: "Format JSON tidak valid." });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: true, message: "Data yang dikirim terlalu besar." });
  }

  // Pelanggaran aturan unik database (misalnya kode ganda karena dua permintaan bersamaan)
  if (err.code === "23505") {
    return res.status(409).json({ error: true, message: "Data duplikat. Silakan coba lagi." });
  }

  // Error tak terduga: detail hanya di log server, tidak dikirim ke klien.
  console.error(err);
  res.status(500).json({ error: true, message: "Terjadi kesalahan pada server." });
};
