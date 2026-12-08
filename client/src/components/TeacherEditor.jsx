import { useState } from "react";
import { ArrowLeft, Trash2, Plus } from "lucide-react";

const getDistractorCount = (lvl) => {
  if (lvl === 1) return 2; // Total 5 kartu
  if (lvl === 2) return 3; // Total 6 kartu
  return 5; // Level 3 -> Total 8 kartu
};

const createEmptySoal = () => ({
  id: Date.now() + Math.random(),
  rumus: "",
  kalimat1: "",
  kalimat2: "",
  kalimat3: "",
  pengecoh: ["", "", "", "", ""],
});

const mapInitialSoal = (daftarSoal) => {
  if (!daftarSoal || daftarSoal.length === 0) return [createEmptySoal()];

  return daftarSoal.map((s) => {
    const [i1 = 0, i2 = 1, i3 = 2] = s.urutanBenar || [0, 1, 2];
    const distractors = (s.kartuKalimat || []).filter(
      (_, idx) => ![i1, i2, i3].includes(idx)
    );

    return {
      id: s.id || Date.now() + Math.random(),
      rumus: s.rumus || "",
      kalimat1: s.kartuKalimat?.[i1] || "",
      kalimat2: s.kartuKalimat?.[i2] || "",
      kalimat3: s.kartuKalimat?.[i3] || "",
      pengecoh: [
        distractors[0] || "",
        distractors[1] || "",
        distractors[2] || "",
        distractors[3] || "",
        distractors[4] || "",
      ],
    };
  });
};

export default function TeacherEditor({
  teacherName,
  initialPaket = null,
  onSavePaket,
  onCancel,
}) {
  const [judul, setJudul] = useState(initialPaket?.judul || "");
  const [level, setLevel] = useState(initialPaket?.level || 1);
  const [kelas, setKelas] = useState(initialPaket?.kelas || "Kelas 4");
  const [deskripsi, setDeskripsi] = useState(initialPaket?.deskripsi || "");
  const [soalList, setSoalList] = useState(() =>
    mapInitialSoal(initialPaket?.daftarSoal)
  );
  const [error, setError] = useState("");

  const requiredDistractors = getDistractorCount(level);
  const totalCardsForLevel = 3 + requiredDistractors;

  const handleSoalChange = (index, field, value) => {
    setSoalList((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handlePengecohChange = (soalIndex, pengecohIndex, value) => {
    setSoalList((prev) => {
      const updated = [...prev];
      const nextPengecoh = [...updated[soalIndex].pengecoh];
      nextPengecoh[pengecohIndex] = value;
      updated[soalIndex] = { ...updated[soalIndex], pengecoh: nextPengecoh };
      return updated;
    });
  };

  const handleAddSoal = () => {
    setSoalList((prev) => [...prev, createEmptySoal()]);
  };

  const handleRemoveSoal = (index) => {
    if (soalList.length === 1) return;
    setSoalList((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!judul.trim() || !deskripsi.trim()) {
      setError("Judul Paket dan Deskripsi wajib diisi!");
      return;
    }

    for (let i = 0; i < soalList.length; i++) {
      const s = soalList[i];
      const activePengecoh = s.pengecoh.slice(0, requiredDistractors);
      const hasEmptyPengecoh = activePengecoh.some((p) => !p.trim());

      if (
        !s.rumus.trim() ||
        !s.kalimat1.trim() ||
        !s.kalimat2.trim() ||
        !s.kalimat3.trim() ||
        hasEmptyPengecoh
      ) {
        setError(
          `Lengkapi Rumus Target, 3 kalimat cerita, dan ${requiredDistractors} Kartu Pengecoh pada Susun Soal #${
            i + 1
          }.`
        );
        return;
      }
    }

    const formattedDaftarSoal = soalList.map((s, idx) => ({
      id: idx + 1,
      rumus: s.rumus.trim(),
      kartuKalimat: [
        s.kalimat1.trim(),
        s.kalimat2.trim(),
        s.kalimat3.trim(),
        ...s.pengecoh.slice(0, requiredDistractors).map((p) => p.trim()),
      ],
      urutanBenar: [0, 1, 2],
    }));

    const paketTersimpan = {
      id: initialPaket?.id || `guru-${Date.now()}`,
      judul: judul.trim(),
      level,
      kelas,
      pembuat: initialPaket?.pembuat || teacherName,
      deskripsi: deskripsi.trim(),
      daftarSoal: formattedDaftarSoal,
    };

    setError("");
    onSavePaket(paketTersimpan);
  };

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
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-4 py-2 rounded-full transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Kembali
          </button>
        </header>

        {/* Form Editor Paket Soal */}
        <main className="max-w-4xl mx-auto px-4 sm:px-6 mt-7">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-[2rem] shadow-2xl p-6 sm:p-8 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-800">
                {initialPaket ? "Edit Paket Soal" : "Editor Paket Soal"}
              </h2>
              <span className="bg-[#EFF6FF] text-[#1D4ED8] text-xs font-extrabold px-3.5 py-1.5 rounded-full">
                Level {level}: Total {totalCardsForLevel} Kartu (3 Inti +{" "}
                {requiredDistractors} Pengecoh)
              </span>
            </div>

            {/* Baris 1: Judul Paket, Level, dan Kelas */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
              <div className="lg:col-span-5">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Judul Paket
                </label>
                <input
                  type="text"
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder="Contoh: Belanja Buah"
                  className="w-full bg-slate-200/75 focus:bg-white border border-transparent focus:border-[#3B82F6] focus:outline-none rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800"
                />
              </div>

              <div className="lg:col-span-4">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Level
                </label>
                <div className="flex gap-2">
                  {[1, 2, 3].map((lvl) => {
                    const activeColor =
                      lvl === 1
                        ? "bg-[#4ADE80] text-white border-[#4ADE80]"
                        : lvl === 2
                        ? "bg-[#3B82F6] text-white border-[#3B82F6]"
                        : "bg-[#EF4444] text-white border-[#EF4444]";
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          setLevel(lvl);
                          setError("");
                        }}
                        className={`flex-1 py-2 px-2 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                          level === lvl
                            ? activeColor
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        Level {lvl}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-3">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Target Kelas
                </label>
                <select
                  value={kelas}
                  onChange={(e) => setKelas(e.target.value)}
                  className="w-full bg-slate-200/75 focus:bg-white border border-transparent focus:border-[#3B82F6] focus:outline-none rounded-xl px-3 py-2.5 text-sm font-bold text-slate-800 cursor-pointer"
                >
                  <option value="Kelas 4">Kelas 4</option>
                  <option value="Kelas 5">Kelas 5</option>
                  <option value="Kelas 6">Kelas 6</option>
                </select>
              </div>
            </div>

            {/* Baris 2: Deskripsi */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Deskripsi
              </label>
              <input
                type="text"
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Contoh: Menghitung total belanjaan buah"
                className="w-full bg-slate-200/75 focus:bg-white border border-transparent focus:border-[#3B82F6] focus:outline-none rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800"
              />
            </div>

            {/* Daftar Susun Soal */}
            <div className="space-y-4 pt-1">
              {soalList.map((soal, index) => (
                <div
                  key={soal.id}
                  className="border border-slate-200 border-l-4 border-l-[#3B82F6] rounded-2xl p-4 sm:p-5 space-y-3 bg-white shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-extrabold text-slate-800">
                      Susun Soal #{index + 1}
                    </h3>
                    {soalList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSoal(index)}
                        className="text-slate-400 hover:text-red-500 p-1 transition cursor-pointer"
                        title="Hapus soal ini"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Rumus Target (Kuning) */}
                  <div className="bg-[#FEF08A]/75 border border-yellow-300 rounded-xl px-4 py-2 flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-bold text-slate-700 shrink-0">
                      Rumus Target:
                    </span>
                    <input
                      type="text"
                      value={soal.rumus}
                      onChange={(e) =>
                        handleSoalChange(index, "rumus", e.target.value)
                      }
                      placeholder="5 + 3 = ?"
                      className="w-full bg-transparent focus:outline-none text-sm font-extrabold text-slate-900"
                    />
                  </div>

                  {/* Kalimat 1 & 2 */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="border border-slate-200 rounded-xl px-3.5 py-2 flex items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-500">
                        1.
                      </span>
                      <input
                        type="text"
                        value={soal.kalimat1}
                        onChange={(e) =>
                          handleSoalChange(index, "kalimat1", e.target.value)
                        }
                        placeholder="Budi membeli 5 apel."
                        className="w-full text-sm font-semibold text-slate-800 focus:outline-none"
                      />
                    </div>

                    <div className="border border-slate-200 rounded-xl px-3.5 py-2 flex items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-500">
                        2.
                      </span>
                      <input
                        type="text"
                        value={soal.kalimat2}
                        onChange={(e) =>
                          handleSoalChange(index, "kalimat2", e.target.value)
                        }
                        placeholder="Ibu memberi 3 apel lagi."
                        className="w-full text-sm font-semibold text-slate-800 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Kalimat 3 */}
                  <div className="border border-slate-200 rounded-xl px-3.5 py-2 flex items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-500">
                      3.
                    </span>
                    <input
                      type="text"
                      value={soal.kalimat3}
                      onChange={(e) =>
                        handleSoalChange(index, "kalimat3", e.target.value)
                      }
                      placeholder="Total apel Budi ada 8."
                      className="w-full text-sm font-semibold text-slate-800 focus:outline-none"
                    />
                  </div>

                  {/* Kartu Pengecoh Dinamis (2 / 3 / 5 sesuai Level) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {Array.from({ length: requiredDistractors }).map(
                      (_, pIdx) => (
                        <div
                          key={pIdx}
                          className="bg-[#FECACA]/65 border border-red-200 rounded-xl px-4 py-2 flex items-center gap-2"
                        >
                          <span className="text-xs font-bold text-slate-700 shrink-0">
                            Pengecoh {pIdx + 1}:
                          </span>
                          <input
                            type="text"
                            value={soal.pengecoh[pIdx] || ""}
                            onChange={(e) =>
                              handlePengecohChange(index, pIdx, e.target.value)
                            }
                            placeholder={`Kalimat pengecoh ke-${pIdx + 1}...`}
                            className="w-full bg-transparent focus:outline-none text-sm font-semibold text-slate-800"
                          />
                        </div>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>

            {error && (
              <p className="text-red-600 text-xs sm:text-sm font-bold text-center">
                {error}
              </p>
            )}

            {/* Tombol Bawah: + Tambah Soal & Simpan ke Katalog */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <button
                type="button"
                onClick={handleAddSoal}
                className="w-full border-2 border-dashed border-[#3B82F6] bg-[#EFF6FF] hover:bg-blue-100 text-[#1D4ED8] font-extrabold text-base py-3.5 px-6 rounded-2xl inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Plus className="w-5 h-5" /> Tambah Soal
              </button>

              <button
                type="submit"
                className="w-full bg-[#2563EB] hover:bg-blue-700 text-white font-extrabold text-base py-3.5 px-6 rounded-2xl shadow-[0_4px_0_#1E40AF] active:translate-y-[2px] active:shadow-[0_2px_0_#1E40AF] transition-all cursor-pointer"
              >
                {initialPaket ? "Simpan Perubahan" : "Simpan ke Katalog"}
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}