import crypto from "node:crypto";

// Token acak 64 karakter hex, dikirim ke siswa. Di database hanya disimpan hash-nya.
export const generateToken = () => crypto.randomBytes(32).toString("hex");

export const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

// Perbandingan waktu-konstan agar tidak bisa ditebak lewat selisih waktu respon
export const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};
