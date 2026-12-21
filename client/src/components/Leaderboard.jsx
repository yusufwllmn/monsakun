import { formatDuration } from "../lib/monsakunApi";

export default function Leaderboard({
  data = [],
  packages = [],
  selectedPackageId = "",
  onSelectPackage = null,
  loading = false,
}) {
  // Normalisasi field dari API dan batasi tampilan hanya 5 peringkat teratas
  const normalized = data
    .map((item, idx) => ({
      id: `${item.rank || idx + 1}-${item.student_name || "siswa"}-${idx}`,
      rank: item.rank || idx + 1,
      nama: item.student_name || "Siswa",
      kelas: item.class_label || "",
      skor: item.total_score ?? 0,
      durasi: item.duration_seconds,
    }))
    .slice(0, 5);

  return (
    <aside className="bg-white rounded-3xl p-5 shadow-xl">
      {/* Header panel leaderboard */}
      <div className="bg-[#3B82F6] text-white font-black text-xl text-center py-2.5 px-4 rounded-full shadow-[0_4px_0_#1D4ED8] mb-3">
        Leaderboard
      </div>

      {/* Dropdown filter paket soal (ditampilkan jika handler dan daftar paket tersedia) */}
      {onSelectPackage && packages.length > 0 && (
        <select
          value={selectedPackageId}
          onChange={(e) => onSelectPackage(e.target.value)}
          className="w-full mb-3 bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-xs font-extrabold text-slate-700 focus:outline-none focus:border-[#3B82F6] cursor-pointer"
        >
          {packages.map((p) => (
            <option key={p.package_id} value={String(p.package_id)}>
              L{p.stage_level} • {p.title}
            </option>
          ))}
        </select>
      )}

      {/* Tampilan status: loading, kosong, atau daftar 5 besar */}
      {loading ? (
        <p className="text-xs font-bold text-slate-400 text-center py-6">
          Memuat peringkat...
        </p>
      ) : normalized.length === 0 ? (
        <p className="text-xs font-bold text-slate-400 text-center py-6">
          Belum ada skor untuk paket ini.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {normalized.map((item) => {
            // Penentuan warna lencana berdasarkan peringkat 1, 2, 3, dst.
            const badgeStyle =
              item.rank === 1
                ? "bg-[#FACC15] text-slate-900"
                : item.rank === 2
                ? "bg-slate-300 text-slate-900"
                : item.rank === 3
                ? "bg-amber-500 text-white"
                : "bg-slate-100 text-slate-600";

            return (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 bg-slate-50 px-3 py-2 rounded-xl"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${badgeStyle}`}
                  >
                    {item.rank}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-extrabold text-slate-800 truncate">
                      {item.nama}
                    </p>
                    <p className="text-[10px] font-bold text-slate-400 truncate">
                      {item.kelas ? `${item.kelas} • ` : ""}
                      {item.durasi != null ? formatDuration(item.durasi) : ""}
                    </p>
                  </div>
                </div>
                <span className="text-xs sm:text-sm font-black text-slate-700 shrink-0">
                  {item.skor}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}