import { useState } from "react";
import { LogOut } from "lucide-react";
import Leaderboard from "./Leaderboard";

export default function TeacherHome({
  teacherName,
  paketGuru,
  leaderboard,
  onCreateNew,
  onEditPaket,
  onLogout,
}) {
  const [selectedKelas, setSelectedKelas] = useState("Kelas 4");
  const daftarKelas = ["Kelas 4", "Kelas 5", "Kelas 6"];

  const filteredPaket = paketGuru.filter((p) => p.kelas === selectedKelas);

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed"
      style={{
        backgroundImage: `url('/kelas.jpg'), linear-gradient(135deg, #92400e 0%, #1e3a8a 100%)`,
      }}
    >
      <div className="min-h-screen bg-slate-900/45 backdrop-blur-xs pb-12">
        {/* Header Putih Atas */}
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

        {/* Konten Utama */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Kolom Kiri: Leaderboard */}
          <div className="lg:col-span-3">
            <Leaderboard data={leaderboard} />
          </div>

          {/* Kolom Kanan: Paket Soal Saya */}
          <div className="lg:col-span-9 space-y-5">
            {/* Banner Kuning */}
            <div className="bg-[#FACC15] text-slate-900 font-extrabold text-xl sm:text-2xl text-center py-3.5 px-6 rounded-2xl shadow-md">
              Paket Soal Saya
            </div>

            {/* Tombol Hijau Buat Paket Baru */}
            <div className="flex justify-center">
              <button
                onClick={onCreateNew}
                className="bg-[#4ADE80] hover:bg-green-400 text-[#1E293B] font-extrabold text-lg sm:text-xl py-3 px-12 rounded-full shadow-[0_5px_0_#16A34A] active:translate-y-[3px] active:shadow-[0_2px_0_#16A34A] transition-all cursor-pointer"
              >
                Buat Paket Baru!
              </button>
            </div>

            {/* Tab Filter Kelas */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              {daftarKelas.map((kls) => (
                <button
                  key={kls}
                  onClick={() => setSelectedKelas(kls)}
                  className={`py-2 rounded-full text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                    selectedKelas === kls
                      ? "bg-[#FACC15] text-slate-900 ring-3 ring-white shadow-md"
                      : "bg-[#FACC15]/80 text-slate-800 hover:bg-[#FACC15]"
                  }`}
                >
                  {kls}
                </button>
              ))}
            </div>

            {/* Grid Daftar Paket Soal */}
            {filteredPaket.length === 0 ? (
              <div className="bg-white/95 rounded-3xl p-8 text-center shadow-lg">
                <p className="text-slate-600 font-bold">
                  Belum ada paket soal untuk {selectedKelas}. Klik{" "}
                  <span className="text-green-600">Buat Paket Baru!</span> untuk
                  menambahkan.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {filteredPaket.map((paket) => (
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
                      <p className="text-sm font-semibold text-slate-600 mt-1 mb-5">
                        {paket.daftarSoal.length} Soal
                      </p>
                    </div>

                    <button
                      onClick={() => onEditPaket(paket)}
                      className="w-full bg-[#6EE7B7] hover:bg-[#4ADE80] text-slate-900 font-extrabold text-sm py-2 rounded-full shadow-[0_4px_0_#10B981] active:translate-y-[2px] active:shadow-[0_2px_0_#10B981] transition-all cursor-pointer"
                    >
                      Edit!
                    </button>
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