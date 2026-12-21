import { useState, useEffect, useCallback } from "react";
import { LogOut, Eye, EyeOff } from "lucide-react";
import Leaderboard from "./Leaderboard";
import {
  adminListPackages,
  adminUpdatePackage,
  adminDeletePackage,
  getLeaderboard,
  ApiError,
} from "../lib/monsakunApi";

export default function TeacherHome({
  teacherName,
  onCreateNew,
  onEditPaket,
  onLogout,
}) {
  // State filter kelas dan daftar paket soal milik guru
  const [selectedGrade, setSelectedGrade] = useState(4);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // State leaderboard di sidebar kiri
  const [selectedLbPkgId, setSelectedLbPkgId] = useState("");
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [loadingLb, setLoadingLb] = useState(false);

  // Fungsi untuk memuat daftar paket soal sesuai kelas terpilih
  const loadPackages = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await adminListPackages({ grade: selectedGrade });
      const list = res.data || [];
      setPackages(list);
      // Pertahankan pilihan paket leaderboard jika masih ada di daftar baru
      setSelectedLbPkgId((prev) =>
        list.some((p) => String(p.package_id) === prev)
          ? prev
          : list.length > 0
          ? String(list[0].package_id)
          : ""
      );
    } catch (err) {
      // Logout otomatis jika token sesi guru sudah tidak valid (401)
      if (err instanceof ApiError && err.status === 401) {
        onLogout();
        return;
      }
      setErrorMsg(err.message || "Gagal memuat daftar paket.");
    } finally {
      setLoading(false);
    }
  }, [selectedGrade, onLogout]);

  // Panggil loadPackages setiap kali kelas berubah
  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  // Muat ulang leaderboard setiap kali paket yang dipilih berubah
  useEffect(() => {
    if (!selectedLbPkgId) {
      setLeaderboardData([]);
      return;
    }
    let cancelled = false;
    setLoadingLb(true);

    getLeaderboard({ packageId: Number(selectedLbPkgId), limit: 5 })
      .then((res) => {
        if (!cancelled) setLeaderboardData(res.leaderboard || []);
      })
      .catch(() => {
        if (!cancelled) setLeaderboardData([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingLb(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLbPkgId]);

  // Toggle status terbit (is_active) paket: sembunyikan sebagai draf atau terbitkan kembali
  const handleToggleActive = async (pkg) => {
    setErrorMsg("");
    try {
      if (pkg.is_active) {
        await adminDeletePackage(pkg.package_id);
      } else {
        await adminUpdatePackage(pkg.package_id, { is_active: true });
      }
      await loadPackages();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onLogout();
        return;
      }
      setErrorMsg(err.message || "Gagal mengubah status paket.");
    }
  };

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed"
      style={{
        backgroundImage: `url('/kelas.jpg'), linear-gradient(135deg, #92400e 0%, #1e3a8a 100%)`,
      }}
    >
      <div className="min-h-screen bg-slate-900/45 backdrop-blur-xs pb-12">
        {/* Header dasbor guru dengan sapaan nama guru dan tombol keluar */}
        <header className="bg-white rounded-b-3xl shadow-lg px-6 sm:px-10 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 sm:gap-8">
            <h1 className="text-2xl sm:text-3xl font-black tracking-wide select-none">
              <span className="text-[#1E293B]">MON</span>
              <span className="text-[#FACC15]">SA</span>
              <span className="text-[#4ADE80]">KUN</span>
            </h1>
            <p className="text-lg sm:text-xl font-extrabold text-slate-800">
              Selamat Datang di MONSAKUN, {teacherName}!
            </p>
          </div>

          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-red-600 bg-slate-100 hover:bg-red-50 px-3.5 py-2 rounded-full transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Keluar
          </button>
        </header>

        {/* Konten utama: sidebar Leaderboard & daftar manajemen paket soal */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3">
            <Leaderboard
              data={leaderboardData}
              packages={packages}
              selectedPackageId={selectedLbPkgId}
              onSelectPackage={setSelectedLbPkgId}
              loading={loadingLb}
            />
          </div>

          <div className="lg:col-span-9 space-y-5">
            <div className="bg-[#FACC15] text-slate-900 font-extrabold text-xl sm:text-2xl text-center py-3.5 px-6 rounded-2xl shadow-md">
              Paket Soal Saya
            </div>

            {/* Tombol menuju halaman pembuatan paket soal baru */}
            <div className="flex justify-center">
              <button
                onClick={onCreateNew}
                className="bg-[#4ADE80] hover:bg-green-400 text-[#1E293B] font-extrabold text-lg sm:text-xl py-3 px-12 rounded-full shadow-[0_5px_0_#16A34A] active:translate-y-[3px] active:shadow-[0_2px_0_#16A34A] transition-all cursor-pointer"
              >
                Buat Paket Baru!
              </button>
            </div>

            {/* Filter tab tingkat kelas (Kelas 4, 5, 6) */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              {[4, 5, 6].map((grade) => (
                <button
                  key={grade}
                  onClick={() => setSelectedGrade(grade)}
                  className={`py-2 rounded-full text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                    selectedGrade === grade
                      ? "bg-[#FACC15] text-slate-900 ring-3 ring-white shadow-md"
                      : "bg-[#FACC15]/80 text-slate-800 hover:bg-[#FACC15]"
                  }`}
                >
                  Kelas {grade}
                </button>
              ))}
            </div>

            {errorMsg && (
              <div className="bg-red-50 border border-red-300 text-red-700 text-xs sm:text-sm font-bold px-4 py-3 rounded-2xl text-center">
                {errorMsg}
              </div>
            )}

            {/* Daftar kartu paket soal milik guru */}
            {loading ? (
              <div className="bg-white/95 rounded-3xl p-8 text-center shadow-lg">
                <p className="text-slate-500 font-bold">Memuat paket...</p>
              </div>
            ) : packages.length === 0 ? (
              <div className="bg-white/95 rounded-3xl p-8 text-center shadow-lg">
                <p className="text-slate-600 font-bold">
                  Belum ada paket soal untuk Kelas {selectedGrade}. Klik{" "}
                  <span className="text-green-600">Buat Paket Baru!</span> untuk
                  menambahkan.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {packages.map((paket) => (
                  <div
                    key={paket.package_id}
                    className="bg-white rounded-3xl p-5 shadow-xl flex flex-col justify-between transition hover:-translate-y-1"
                  >
                    <div>
                      {/* Badge level kesulitan dan status Terbit/Draf */}
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={`inline-block px-3.5 py-0.5 rounded-full text-xs font-extrabold ${
                            paket.stage_level === 1
                              ? "bg-[#4ADE80] text-slate-900"
                              : paket.stage_level === 2
                              ? "bg-[#3B82F6] text-white"
                              : "bg-[#EF4444] text-white"
                          }`}
                        >
                          Level {paket.stage_level}
                        </span>
                        <span
                          className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                            paket.is_active
                              ? "bg-green-100 text-green-700"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {paket.is_active ? "Terbit" : "Draf"}
                        </span>
                      </div>

                      <h3 className="text-lg font-extrabold text-slate-800">
                        {paket.title}
                      </h3>
                      <p className="text-xs font-semibold text-slate-500 mt-1 mb-5">
                        {paket.total_questions} Soal aktif •{" "}
                        {paket.completed_sessions} sesi selesai
                      </p>
                    </div>

                    {/* Tombol aksi: Edit paket & toggle Terbit/Sembunyikan */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => onEditPaket(paket)}
                        className="flex-1 bg-[#6EE7B7] hover:bg-[#4ADE80] text-slate-900 font-extrabold text-sm py-2 rounded-full shadow-[0_4px_0_#10B981] active:translate-y-[2px] active:shadow-[0_2px_0_#10B981] transition-all cursor-pointer"
                      >
                        Edit!
                      </button>
                      <button
                        onClick={() => handleToggleActive(paket)}
                        title={paket.is_active ? "Sembunyikan" : "Terbitkan"}
                        className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 rounded-full transition cursor-pointer"
                      >
                        {paket.is_active ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}