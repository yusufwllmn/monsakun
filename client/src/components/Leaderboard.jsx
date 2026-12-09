export default function Leaderboard({
  data = [],
  selectedLevel = null,
  onSelectLevel = null,
  loading = false,
}) {
  const normalized = data
    .map((item, idx) => ({
      id: item.id || `${item.student_name || item.nama}-${idx}`,
      rank: item.rank || idx + 1,
      nama: item.student_name ?? item.nama ?? "Siswa",
      skor: item.total_score ?? item.skor ?? 0,
    }))
    .slice(0, 5);

  return (
    <aside className="bg-white rounded-3xl p-5 shadow-xl">
      <div className="bg-[#3B82F6] text-white font-black text-xl text-center py-2.5 px-4 rounded-full shadow-[0_4px_0_#1D4ED8] mb-3">
        Leaderboard
      </div>

      {onSelectLevel && (
        <div className="grid grid-cols-3 gap-1.5 mb-3">
          {[1, 2, 3].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => onSelectLevel(lvl)}
              className={`py-1 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                selectedLevel === lvl
                  ? "bg-[#FACC15] text-slate-900"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Level {lvl}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <p className="text-xs font-bold text-slate-400 text-center py-6">
          Memuat peringkat...
        </p>
      ) : normalized.length === 0 ? (
        <p className="text-xs font-bold text-slate-400 text-center py-6">
          Belum ada skor untuk kategori ini.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {normalized.map((item) => {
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
                  <span className="text-xs sm:text-sm font-extrabold text-slate-800 truncate">
                    {item.nama}
                  </span>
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