import { useState } from "react";
import { login } from "../lib/monsakunApi";

// Pola validasi nama & kelas siswa (huruf Unicode, angka, spasi, titik, apostrof, tanda hubung)
const NAME_PATTERN = /^[\p{L}\p{N} .'\-]+$/u;

export default function LoginView({ onLoginStudent, onLoginTeacher }) {
  // State peran aktif: halaman pilih peran, form guru, atau form siswa
  const [role, setRole] = useState("select"); // "select" | "guru" | "siswa"
  const [nama, setNama] = useState("");
  const [classLabel, setClassLabel] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Berpindah peran sekaligus mereset semua input dan pesan error
  const switchMode = (nextRole) => {
    setRole(nextRole);
    setNama("");
    setClassLabel("");
    setEmail("");
    setPassword("");
    setError("");
  };

  // Menangani proses submit form untuk siswa maupun guru
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    // Alur masuk siswa: validasi lokal tanpa akun/password
    if (role === "siswa") {
      const trimmed = nama.trim().replace(/\s+/g, " ");
      const trimmedClass = classLabel.trim().replace(/\s+/g, " ");

      if (!trimmed) {
        setError("Nama tidak boleh kosong!");
        return;
      }
      if (trimmed.length > 50 || !NAME_PATTERN.test(trimmed)) {
        setError(
          "Nama maksimal 50 karakter dan hanya boleh berisi huruf, angka, spasi, titik, apostrof, atau tanda hubung."
        );
        return;
      }
      if (
        trimmedClass &&
        (trimmedClass.length > 30 || !NAME_PATTERN.test(trimmedClass))
      ) {
        setError(
          "Label kelas maksimal 30 karakter dan hanya boleh berisi huruf, angka, spasi, titik, apostrof, atau tanda hubung."
        );
        return;
      }

      onLoginStudent({ nama: trimmed, classLabel: trimmedClass });
      return;
    }

    // Alur login guru: autentikasi email & kata sandi ke API Express
    if (!email.trim() || !password) {
      setError("Email dan kata sandi wajib diisi!");
      return;
    }

    setBusy(true);
    try {
      const res = await login(email.trim(), password);
      onLoginTeacher(res.teacher);
    } catch (err) {
      setError(err.message || "Gagal login. Periksa email dan kata sandi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed flex items-center justify-center p-4"
      style={{
        backgroundImage: `url('/kelas.jpg'), linear-gradient(135deg, #92400e 0%, #1e3a8a 100%)`,
      }}
    >
      {/* Overlay gelap transparan di atas background */}
      <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs" />

      {/* Bingkai tablet/kartu utama */}
      <div className="relative z-10 w-full max-w-3xl bg-slate-800 rounded-[2.25rem] p-4 sm:p-7 shadow-2xl flex items-center gap-4">
        <div className="hidden sm:block w-3 h-3 rounded-full bg-slate-700 border-2 border-slate-600 shrink-0" />

        <div className="flex-1 min-h-[400px] bg-white rounded-2xl px-6 py-10 flex flex-col items-center justify-center text-center">
          {/* Judul / Logo Aplikasi */}
          <h1 className="text-4xl sm:text-6xl font-black tracking-wide select-none mb-2">
            <span className="text-[#1E293B]">MON</span>
            <span className="text-[#FACC15]">SA</span>
            <span className="text-[#4ADE80]">KUN</span>
          </h1>
          <p className="text-sm sm:text-base font-bold text-slate-500 mb-8">
            Media Belajar Menyusun Soal Cerita Matematika
          </p>

          {/* Tampilan kondisional: pilihan peran vs form login */}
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
            <form onSubmit={handleSubmit} className="w-full max-w-xs space-y-3.5">
              {role === "siswa" ? (
                <>
                  {/* Input identitas siswa */}
                  <input
                    type="text"
                    value={nama}
                    maxLength={50}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Nama lengkap (contoh: Budi S.)"
                    className="w-full bg-slate-100 focus:bg-white border-2 border-slate-200 focus:border-[#3B82F6] focus:outline-none rounded-full px-5 py-3 text-sm font-bold text-slate-800"
                  />
                  <input
                    type="text"
                    value={classLabel}
                    maxLength={30}
                    onChange={(e) => setClassLabel(e.target.value)}
                    placeholder="Kelas, contoh: 4A (opsional)"
                    className="w-full bg-slate-100 focus:bg-white border-2 border-slate-200 focus:border-[#3B82F6] focus:outline-none rounded-full px-5 py-3 text-sm font-bold text-slate-800"
                  />
                </>
              ) : (
                <>
                  {/* Input kredensial guru */}
                  <input
                    type="email"
                    value={email}
                    maxLength={150}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Guru (contoh: guru@sekolah.id)"
                    className="w-full bg-slate-100 focus:bg-white border-2 border-slate-200 focus:border-[#3B82F6] focus:outline-none rounded-full px-5 py-3 text-sm font-bold text-slate-800"
                  />
                  <input
                    type="password"
                    value={password}
                    maxLength={200}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Kata Sandi"
                    className="w-full bg-slate-100 focus:bg-white border-2 border-slate-200 focus:border-[#3B82F6] focus:outline-none rounded-full px-5 py-3 text-sm font-bold text-slate-800"
                  />
                </>
              )}

              {/* Pesan error validasi atau gagal login */}
              {error && (
                <p className="text-red-600 text-xs font-extrabold">{error}</p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-60 text-[#1E293B] font-extrabold text-base sm:text-lg py-3.5 px-6 rounded-full shadow-[0_5px_0_#D9A700] active:translate-y-[3px] active:shadow-[0_2px_0_#D9A700] transition-all cursor-pointer"
              >
                {busy ? "Memproses..." : "Masuk"}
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