import { useState, useEffect } from "react";
import { LogOut } from "lucide-react";
import Leaderboard from "./Leaderboard";
import {
  getPackages,
  getLeaderboard,
  startSession,
} from "../lib/monsakunApi";

export default function StudentHome({
  studentName,
  classLabel,
  onStartSession,
  onLogout,
}) {
  // State filter kelas, daftar paket soal, dan status loading
  const [selectedGrade, setSelectedGrade] = useState(4); // 4 | 5 | 6
  const [packages, setPackages] = useState([]);
  const [loadingPackages, setLoadingPackages] = useState(false);

  // State untuk data dan filter leaderboard
  const [selectedLbPkgId, setSelectedLbPkgId] = useState("");
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);

  // State tombol mulai sesi dan pesan error
  const [startingPkgId, setStartingPkgId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  // Ambil daftar paket soal aktif setiap kali kelas yang dipilih berubah
  useEffect(() => {
    let cancelled = false; // Mencegah update state jika komponen sudah unmount/berubah
    setLoadingPackages(true);
    setErrorMsg("");

    getPackages({ grade: selectedGrade })
      .then((res) => {
        if (cancelled) return;
        const list = res.data || [];
        setPackages(list);
        // Otomatis pilih paket pertama sebagai default leaderboard
        setSelectedLbPkgId(list.length > 0 ? String(list[0].package_id) : "");
      })
      .catch((err) => {
        if (cancelled) return;
        setPackages([]);
        setSelectedLbPkgId("");
        setErrorMsg(err.message || "Gagal memuat paket soal.");
      })
      .finally(() => {
        if (!cancelled) setLoadingPackages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedGrade]);

  // Ambil data leaderboard berdasarkan paket soal yang dipilih
  useEffect(() => {
    if (!selectedLbPkgId) {
      setLeaderboardData([]);
      return;
    }

    let cancelled = false;
    setLoadingLeaderboard(true);

    getLeaderboard({ packageId: Number(selectedLbPkgId), limit: 5 })
      .then((res) => {
        if (!cancelled) setLeaderboardData(res.leaderboard || []);
      })
      .catch(() => {
        if (!cancelled) setLeaderboardData([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingLeaderboard(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLbPkgId]);

  // Memulai sesi permainan baru di server untuk paket yang dipilih siswa
  const handlePlayPackage = async (pkg) => {
    setErrorMsg("");
    setStartingPkgId(pkg.package_id);
    try {
      const session = await startSession({
        studentName,
        classLabel: classLabel || undefined,
        packageId: pkg.package_id,
      });

      onStartSession({
        packageId: pkg.package_id,
        grade: pkg.grade_level,
        level: pkg.stage_level,
        judul: session.package_title || pkg.title,
      });
    } catch (err) {
      setErrorMsg(err.message || "Gagal memulai sesi permainan.");
    } finally {
      setStartingPkgId(null);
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
        {/* Header navigasi atas dengan sapaan siswa dan tombol keluar */}
        <header className="bg-white rounded-b-3xl shadow-lg px-6 sm:px-10 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 sm:gap-8">
            <h1 className="text-2xl sm:text-3xl font-black tracking-wide select-none">
              <span className="text-[#1E293B]">MON</span>
              <span className="text-[#FACC15]">SA</span>
              <span className="text-[#4ADE80]">KUN</span>
            </h1>
            <p className="text-lg sm:text-xl font-extrabold text-slate-800">
              Selamat Datang di MONSAKUN, {studentName}!
            </p>
          </div>

          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-red-600 bg-slate-100 hover:bg-red-50 px-3.5 py-2 rounded-full transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Keluar
          </button>
        </header>

        {/* Konten utama: sidebar Leaderboard (kiri) & daftar paket soal (kanan) */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3">
            <Leaderboard
              data={leaderboardData}
              packages={packages}
              selectedPackageId={selectedLbPkgId}
              onSelectPackage={setSelectedLbPkgId}
              loading={loadingLeaderboard}
            />
          </div>

          <div className="lg:col-span-9 space-y-5">
            <div className="bg-[#FACC15] text-slate-900 font-extrabold text-xl sm:text-2xl text-center py-3.5 px-6 rounded-2xl shadow-md">
              Pilih Paket Soal
            </div>

            {/* Tab pilihan kelas (Kelas 4, 5, 6) */}
            <div className="grid grid-cols-3 gap-3">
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

            {/* Pesan error jika gagal mengambil paket atau memulai sesi */}
            {errorMsg && (
              <div className="bg-red-50 border border-red-300 text-red-700 text-xs sm:text-sm font-bold px-4 py-3 rounded-2xl text-center">
                {errorMsg}
              </div>
            )}

            {/* Daftar kartu paket soal sesuai status loading/data */}
            {loadingPackages ? (
              <div className="bg-white/95 rounded-3xl p-8 text-center shadow-lg">
                <p className="text-slate-500 font-bold">Memuat paket soal...</p>
              </div>
            ) : packages.length === 0 ? (
              <div className="bg-white/95 rounded-3xl p-8 text-center shadow-lg">
                <p className="text-slate-600 font-bold">
                  Belum ada paket soal aktif untuk Kelas {selectedGrade}.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {packages.map((pkg) => {
                  const isStarting = startingPkgId === pkg.package_id;

                  return (
                    <div
                      key={pkg.package_id}
                      className="bg-white rounded-3xl p-5 shadow-xl flex flex-col justify-between transition hover:-translate-y-1"
                    >
                      <div>
                        {/* Badge level kesulitan dan jumlah soal */}
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span
                            className={`inline-block px-3.5 py-0.5 rounded-full text-xs font-extrabold ${
                              pkg.stage_level === 1
                                ? "bg-[#4ADE80] text-slate-900"
                                : pkg.stage_level === 2
                                ? "bg-[#3B82F6] text-white"
                                : "bg-[#EF4444] text-white"
                            }`}
                          >
                            Level {pkg.stage_level}
                          </span>
                          <span className="text-xs font-extrabold text-slate-500">
                            {pkg.total_questions} Soal
                          </span>
                        </div>

                        <h3 className="text-lg font-extrabold text-slate-800">
                          {pkg.title}
                        </h3>
                        <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1.5 mb-2 leading-relaxed">
                          {pkg.description || "Susun 3 kartu menjadi cerita matematika yang benar."}
                        </p>
                        <p className="text-[11px] font-bold text-slate-400 mb-5">
                          {pkg.points_per_question} poin / soal benar
                        </p>
                      </div>

                      <button
                        disabled={isStarting}
                        onClick={() => handlePlayPackage(pkg)}
                        className="w-full bg-[#6EE7B7] hover:bg-[#4ADE80] disabled:opacity-60 text-slate-900 font-extrabold text-sm py-2 rounded-full shadow-[0_4px_0_#10B981] active:translate-y-[2px] active:shadow-[0_2px_0_#10B981] transition-all cursor-pointer"
                      >
                        {isStarting ? "Menyiapkan..." : "Mulai!"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}