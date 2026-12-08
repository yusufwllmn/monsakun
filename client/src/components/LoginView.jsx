import { useState } from "react";
import { mockAkunGuru } from "../data/mockData";

const NAME_PATTERN = /^[\p{L}\p{N} .'\-]+$/u;

export default function LoginView({ onLoginStudent, onLoginTeacher }) {
  const [role, setRole] = useState("select"); // "select" | "guru" | "siswa"
  const [nama, setNama] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const switchMode = (nextRole) => {
    setRole(nextRole);
    setNama("");
    setPassword("");
    setError("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = nama.trim().replace(/\s+/g, " ");

    if (!trimmed) {
      setError("Nama tidak boleh kosong!");
      return;
    }

    if (trimmed.length > 50 || !NAME_PATTERN.test(trimmed)) {
      setError(
        "Nama maksimal 50 karakter dan hanya boleh berisi huruf, angka, spasi, titik, atau tanda hubung."
      );
      return;
    }

    if (role === "siswa") {
      onLoginStudent(trimmed);
      return;
    }

    const foundGuru = mockAkunGuru.find(
      (g) =>
        g.nama.toLowerCase() === trimmed.toLowerCase() &&
        g.password === password
    );

    if (!foundGuru) {
      setError("Nama guru atau kata sandi salah! (Coba: Irsyad / 123)");
      return;
    }

    onLoginTeacher(foundGuru);
  };

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed flex items-center justify-center p-4"
      style={{
        backgroundImage: `url('/kelas.jpg'), linear-gradient(135deg, #92400e 0%, #1e3a8a 100%)`,
      }}
    >
      <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs" />

      <div className="relative z-10 w-full max-w-3xl bg-slate-800 rounded-[2.25rem] p-4 sm:p-7 shadow-2xl flex items-center gap-4">
        <div className="hidden sm:block w-3 h-3 rounded-full bg-slate-700 border-2 border-slate-600 shrink-0" />

        <div className="flex-1 min-h-[400px] bg-white rounded-2xl px-6 py-10 flex flex-col items-center justify-center text-center">
          <h1 className="text-4xl sm:text-6xl font-black tracking-wide select-none mb-2">
            <span className="text-[#1E293B]">MON</span>
            <span className="text-[#FACC15]">SA</span>
            <span className="text-[#4ADE80]">KUN</span>
          </h1>
          <p className="text-sm sm:text-base font-bold text-slate-500 mb-8">
            Media Belajar Menyusun Soal Cerita Matematika
          </p>

          {role === "select" ? (
            <div className="w-full max-w-xs space-y-4">
              <button
                type="button"
                onClick={() => switchMode("guru")}
                className="w-full bg-[#FACC15] hover:bg-[#FDE047] text-[#1E293B] font-extrabold text-base sm:text-lg py-3.5 px-6 rounded-full shadow-[0_5px_0_#D9A700] active:translate-y-[3px] active:shadow-[0_2px_0_#D9A700] transition-all cursor-pointer"
              >
                Masuk Sebagai Guru
              </button>

              <button
                type="button"
                onClick={() => switchMode("siswa")}
                className="w-full bg-[#FACC15] hover:bg-[#FDE047] text-[#1E293B] font-extrabold text-base sm:text-lg py-3.5 px-6 rounded-full shadow-[0_5px_0_#D9A700] active:translate-y-[3px] active:shadow-[0_2px_0_#D9A700] transition-all cursor-pointer"
              >
                Masuk Sebagai Siswa
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="w-full max-w-xs space-y-4">
              <input
                type="text"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder={
                  role === "guru"
                    ? "Masukkan Nama Guru..."
                    : "Masukkan Nama Lengkapmu..."
                }
                className="w-full bg-slate-100 focus:bg-white border-2 border-slate-200 focus:border-[#3B82F6] focus:outline-none rounded-full px-5 py-3 text-sm font-bold text-slate-800"
              />

              {role === "guru" && (
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan Kata Sandi..."
                  className="w-full bg-slate-100 focus:bg-white border-2 border-slate-200 focus:border-[#3B82F6] focus:outline-none rounded-full px-5 py-3 text-sm font-bold text-slate-800"
                />
              )}

              {error && (
                <p className="text-red-600 text-xs font-extrabold">{error}</p>
              )}

              <button
                type="submit"
                className="w-full bg-[#FACC15] hover:bg-[#FDE047] text-[#1E293B] font-extrabold text-base sm:text-lg py-3.5 px-6 rounded-full shadow-[0_5px_0_#D9A700] active:translate-y-[3px] active:shadow-[0_2px_0_#D9A700] transition-all cursor-pointer"
              >
                Masuk
              </button>

              <button
                type="button"
                onClick={() => switchMode("select")}
                className="text-xs font-extrabold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Kembali Pilih Peran
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}