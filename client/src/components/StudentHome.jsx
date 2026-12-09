import { useState, useEffect } from "react";
import { LogOut } from "lucide-react";
import Leaderboard from "./Leaderboard";
import {
  fetchQuestions,
  fetchLeaderboard,
  startGameSession,
} from "../services/api";

const PAKET_META = [
  {
    level: 1,
    judul: "Paket Pemula",
    deskripsi:
      "Belajar menyusun soal cerita penjumlahan dan pengurangan dengan 5 kartu.",
  },
  {
    level: 2,
    judul: "Paket Seru",
    deskripsi:
      "Tantangan menyusun cerita perbandingan dan selisih benda dengan 6 kartu.",
  },
  {
    level: 3,
    judul: "Paket Juara",
    deskripsi:
      "Asah logika dengan soal cerita teka-teki dan 8 kartu pilihan. Siap jadi juara?",
  },
];

export default function StudentHome({
  studentName,
  paketGuru,
  onStartSession,
  onStartLocalPaket,
  onLogout,
}) {
  const [selectedGrade, setSelectedGrade] = useState(4); // 4 | 5 | 6
  const [leaderboardLevel, setLeaderboardLevel] = useState(1);
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);

  const [questionsByLevel, setQuestionsByLevel] = useState({
    1: [],
    2: [],
    3: [],
  });
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [startingLevel, setStartingLevel] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  // Ambil soal dari backend untuk Kelas 4/5/6 (Level 1, 2, 3)
  useEffect(() => {
    let cancelled = false;
    setLoadingQuestions(true);
    setErrorMsg("");

    Promise.all([
      fetchQuestions(selectedGrade, 1).catch(() => ({ data: [] })),
      fetchQuestions(selectedGrade, 2).catch(() => ({ data: [] })),
      fetchQuestions(selectedGrade, 3).catch(() => ({ data: [] })),
    ])
      .then(([res1, res2, res3]) => {
        if (cancelled) return;
        setQuestionsByLevel({
          1: res1.data || [],
          2: res2.data || [],
          3: res3.data || [],
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingQuestions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedGrade]);

  // Ambil leaderboard dari backend sesuai kelas & level terpilih
  useEffect(() => {
    let cancelled = false;
    setLoadingLeaderboard(true);

    fetchLeaderboard(selectedGrade, leaderboardLevel, 5)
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
  }, [selectedGrade, leaderboardLevel]);

  const handlePlayBackendLevel = async (meta) => {
    setErrorMsg("");
    setStartingLevel(meta.level);
    try {
      const [sessionRes, questionsRes] = await Promise.all([
        startGameSession({
          studentName,
          classLabel: `Kelas ${selectedGrade}`,
          gradeLevel: selectedGrade,
          stageLevel: meta.level,
        }),
        questionsByLevel[meta.level]?.length > 0
          ? Promise.resolve({ data: questionsByLevel[meta.level] })
          : fetchQuestions(selectedGrade, meta.level),
      ]);

      onStartSession({
        mode: "api",
        sessionId: sessionRes.session_id,
        sessionToken: sessionRes.session_token,
        grade: selectedGrade,
        level: meta.level,
        judul: `${meta.judul} (Kelas ${selectedGrade})`,
        questions: questionsRes.data || [],
      });
    } catch (err) {
      const apiErr =
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Gagal memulai sesi. Pastikan server Express berjalan dan soal tersedia di database.";
      setErrorMsg(apiErr);
    } finally {
      setStartingLevel(null);
    }
  };

  const kelasLabel = `Kelas ${selectedGrade}`;
  const filteredGuru = paketGuru.filter((p) => p.kelas === kelasLabel);

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed"
      style={{
        backgroundImage: `url('/kelas.jpg'), linear-gradient(135deg, #92400e 0%, #1e3a8a 100%)`,
      }}
    >
      <div className="min-h-screen bg-slate-900/45 backdrop-blur-xs pb-12">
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

        <main className="max-w-7xl mx-auto px-4 sm:px-6 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3">
            <Leaderboard
              data={leaderboardData}
              selectedLevel={leaderboardLevel}
              onSelectLevel={setLeaderboardLevel}
              loading={loadingLeaderboard}
            />
          </div>

          <div className="lg:col-span-9 space-y-5">
            <div className="bg-[#FACC15] text-slate-900 font-extrabold text-xl sm:text-2xl text-center py-3.5 px-6 rounded-2xl shadow-md">
              Pilih Paket Soal
            </div>

            {/* Tab Filter Kelas (4, 5, 6) */}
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

            {errorMsg && (
              <div className="bg-red-50 border border-red-300 text-red-700 text-xs sm:text-sm font-bold px-4 py-3 rounded-2xl text-center">
                {errorMsg}
              </div>
            )}

            {/* Paket Soal Utama dari Database Express */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {PAKET_META.map((meta) => {
                const count = questionsByLevel[meta.level]?.length || 0;
                const isStarting = startingLevel === meta.level;

                return (
                  <div
                    key={meta.level}
                    className="bg-white rounded-3xl p-5 shadow-xl flex flex-col justify-between transition hover:-translate-y-1"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={`inline-block px-3.5 py-0.5 rounded-full text-xs font-extrabold ${
                            meta.level === 1
                              ? "bg-[#4ADE80] text-slate-900"
                              : meta.level === 2
                              ? "bg-[#3B82F6] text-white"
                              : "bg-[#EF4444] text-white"
                          }`}
                        >
                          Level {meta.level}
                        </span>
                        <span className="text-xs font-extrabold text-slate-500">
                          {loadingQuestions ? "..." : `${count} Soal`}
                        </span>
                      </div>

                      <h3 className="text-lg font-extrabold text-slate-800">
                        {meta.judul}
                      </h3>
                      <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1.5 mb-5 leading-relaxed">
                        {meta.deskripsi}
                      </p>
                    </div>

                    <button
                      disabled={isStarting}
                      onClick={() => handlePlayBackendLevel(meta)}
                      className="w-full bg-[#6EE7B7] hover:bg-[#4ADE80] disabled:opacity-60 text-slate-900 font-extrabold text-sm py-2 rounded-full shadow-[0_4px_0_#10B981] active:translate-y-[2px] active:shadow-[0_2px_0_#10B981] transition-all cursor-pointer"
                    >
                      {isStarting ? "Menyiapkan..." : "Mulai!"}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Paket Soal Tambahan Buatan Guru (Lokal) */}
            {filteredGuru.length > 0 && (
              <>
                <div className="text-white font-extrabold text-base sm:text-lg pt-1">
                  Latihan Tambahan dari Guru ({kelasLabel})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {filteredGuru.map((paket) => (
                    <div
                      key={paket.id}
                      className="bg-white rounded-3xl p-5 shadow-xl flex flex-col justify-between transition hover:-translate-y-1"
                    >
                      <div>
                        <span
                          className={`inline-block px-3.5 py-0.5 rounded-full text-xs font-extrabold mb-3 ${
                            paket.level === 1
                              ? "bg-[#4ADE80] text-slate-900"
                              : paket.level === 2
                              ? "bg-[#3B82F6] text-white"
                              : "bg-[#EF4444] text-white"
                          }`}
                        >
                          Level {paket.level}
                        </span>
                        <h3 className="text-lg font-extrabold text-slate-800">
                          {paket.judul}
                        </h3>
                        <p className="text-xs font-semibold text-slate-500 mt-1 mb-5">
                          {paket.daftarSoal.length} Soal • Oleh {paket.pembuat}
                        </p>
                      </div>

                      <button
                        onClick={() => onStartLocalPaket(paket)}
                        className="w-full bg-[#6EE7B7] hover:bg-[#4ADE80] text-slate-900 font-extrabold text-sm py-2 rounded-full shadow-[0_4px_0_#10B981] active:translate-y-[2px] active:shadow-[0_2px_0_#10B981] transition-all cursor-pointer"
                      >
                        Mulai!
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}