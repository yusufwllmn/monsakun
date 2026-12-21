import { useEffect, useState } from "react";
import { ArrowLeft, Trash2, Plus, Lock } from "lucide-react";
import {
  adminGetPackage,
  adminCreatePackage,
  adminUpdatePackage,
  adminAddQuestions,
  adminUpdateQuestion,
  ApiError,
} from "../lib/monsakunApi";

// Menentukan jumlah kartu pengecoh dinamis berdasarkan level kesulitan
const getDistractorCount = (lvl) => {
  if (lvl === 1) return 2; // Level 1 -> Total 5 kartu
  if (lvl === 2) return 3; // Level 2 -> Total 6 kartu
  return 5; // Level 3 -> Total 8 kartu
};

// Factory untuk membuat template objek soal kosong baru
const createEmptySoal = () => ({
  localKey: `new-${Date.now()}-${Math.random()}`,
  serverId: null,
  isLocked: false,
  rumus: "",
  kalimat1: "",
  kalimat2: "",
  kalimat3: "",
  pengecoh: ["", "", "", "", ""],
});

export default function TeacherEditor({
  teacherName,
  packageId = null,
  onSaved,
  onCancel,
  onAuthError,
}) {
  // Jika packageId tersedia, komponen berjalan dalam mode Edit
  const isEditMode = Boolean(packageId);

  // State metadata paket dan daftar soal
  const [judul, setJudul] = useState("");
  const [level, setLevel] = useState(1);
  const [grade, setGrade] = useState(4);
  const [deskripsi, setDeskripsi] = useState("");
  const [hasExistingQuestions, setHasExistingQuestions] = useState(false);
  const [soalList, setSoalList] = useState([createEmptySoal()]);
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const requiredDistractors = getDistractorCount(level);
  const totalCardsForLevel = 3 + requiredDistractors;

  // Pada mode edit, ambil detail paket dan soal yang sudah ada dari server
  useEffect(() => {
    if (!packageId) return;

    let cancelled = false;
    setLoading(true);
    adminGetPackage(packageId)
      .then((res) => {
        if (cancelled) return;
        const pkg = res.package;
        const qs = res.questions || [];

        setJudul(pkg.title || "");
        setLevel(pkg.stage_level || 1);
        setGrade(pkg.grade_level || 4);
        setDeskripsi(pkg.description || "");
        setHasExistingQuestions(qs.length > 0);

        // Petakan data soal server ke format state form editor
        if (qs.length > 0) {
          setSoalList(
            qs.map((q) => {
              const keyParts = (q.answer_keys?.[0] || "1-2-3")
                .split("-")
                .map(Number);
              const cards = q.cards || [];
              const textByNum = (num) =>
                cards.find((c) => c.card_number === num)?.text || "";
              const distractors = cards
                .filter((c) => !keyParts.includes(c.card_number))
                .map((c) => c.text);

              return {
                localKey: `q-${q.id}`,
                serverId: q.id,
                isLocked: Boolean(q.is_locked),
                rumus: q.soal_cerita || "",
                kalimat1: textByNum(keyParts[0] || 1),
                kalimat2: textByNum(keyParts[1] || 2),
                kalimat3: textByNum(keyParts[2] || 3),
                pengecoh: [
                  distractors[0] || "",
                  distractors[1] || "",
                  distractors[2] || "",
                  distractors[3] || "",
                  distractors[4] || "",
                ],
              };
            })
          );
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          onAuthError?.();
          return;
        }
        setError(err.message || "Gagal memuat detail paket.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [packageId, onAuthError]);

  // Ubah nilai field umum pada salah satu soal (rumus, kalimat1/2/3)
  const handleSoalChange = (index, field, value) => {
    setSoalList((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  // Ubah teks kartu pengecoh tertentu pada soal tertentu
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

  // Hapus hanya diperbolehkan untuk soal baru (belum tersimpan di server) dan minimal tersisa 1 soal
  const handleRemoveSoal = (index) => {
    if (soalList.length === 1 || soalList[index].serverId) return;
    setSoalList((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Validasi dan simpan perubahan paket serta soal ke server
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!judul.trim()) {
      setError("Judul Paket wajib diisi!");
      return;
    }

    // Validasi setiap soal sesuai jumlah pengecoh yang disyaratkan level
    for (let i = 0; i < soalList.length; i++) {
      const s = soalList[i];
      if (!s.rumus.trim()) {
        setError(`Isi Rumus / Soal Cerita pada Susun Soal #${i + 1}.`);
        return;
      }
      if (!s.isLocked) {
        const activePengecoh = s.pengecoh.slice(0, requiredDistractors);
        if (
          !s.kalimat1.trim() ||
          !s.kalimat2.trim() ||
          !s.kalimat3.trim() ||
          activePengecoh.some((p) => !p.trim())
        ) {
          setError(
            `Lengkapi 3 kalimat cerita dan ${requiredDistractors} Kartu Pengecoh pada Susun Soal #${
              i + 1
            }.`
          );
          return;
        }
      }
    }

    // Konversi objek soal editor ke format payload REST API
    const toQuestionPayload = (s) => ({
      soal_cerita: s.rumus.trim(),
      cards: [
        s.kalimat1.trim(),
        s.kalimat2.trim(),
        s.kalimat3.trim(),
        ...s.pengecoh.slice(0, requiredDistractors).map((p) => p.trim()),
      ],
      answer_keys: ["1-2-3"],
    });

    setSaving(true);
    try {
      if (!isEditMode) {
        // Buat paket sebagai draf terlebih dahulu, lalu kirim soal per batch (maks 5 soal/request agar < 20 KB)
        const created = await adminCreatePackage({
          title: judul.trim(),
          description: deskripsi.trim() || undefined,
          gradeLevel: grade,
          stageLevel: level,
          isActive: false,
          questions: [],
        });

        const newPkgId = created.package.package_id;
        const payloads = soalList.map(toQuestionPayload);
        for (let i = 0; i < payloads.length; i += 5) {
          await adminAddQuestions(newPkgId, payloads.slice(i, i + 5));
        }

        // Terbitkan paket agar langsung terlihat oleh siswa
        await adminUpdatePackage(newPkgId, { is_active: true });
      } else {
        // Perbarui metadata paket; level dan kelas dikunci jika sudah ada soal
        await adminUpdatePackage(packageId, {
          title: judul.trim(),
          description: deskripsi.trim(),
          ...(hasExistingQuestions
            ? {}
            : { grade_level: grade, stage_level: level }),
        });

        const existing = soalList.filter((s) => s.serverId);
        const added = soalList.filter((s) => !s.serverId).map(toQuestionPayload);

        // Perbarui soal lama (soal terkunci hanya boleh mengubah rumus target)
        for (const s of existing) {
          const changes = s.isLocked
            ? { soal_cerita: s.rumus.trim() }
            : toQuestionPayload(s);
          await adminUpdateQuestion(s.serverId, changes);
        }

        // Kirim soal tambahan baru per batch maksimal 5 soal
        for (let i = 0; i < added.length; i += 5) {
          await adminAddQuestions(packageId, added.slice(i, i + 5));
        }
      }

      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthError?.();
        return;
      }
      setError(err.message || "Gagal menyimpan paket soal.");
    } finally {
      setSaving(false);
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
        {/* Header halaman editor dengan tombol kembali */}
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

        <main className="max-w-4xl mx-auto px-4 sm:px-6 mt-7">
          {loading ? (
            <div className="bg-white rounded-[2rem] shadow-2xl p-10 text-center font-bold text-slate-500">
              Memuat detail paket...
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-[2rem] shadow-2xl p-6 sm:p-8 space-y-5"
            >
              {/* Judul editor dan info komposisi kartu sesuai level */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-800">
                  {isEditMode ? "Edit Paket Soal" : "Editor Paket Soal"}
                </h2>
                <span className="bg-[#EFF6FF] text-[#1D4ED8] text-xs font-extrabold px-3.5 py-1.5 rounded-full">
                  Level {level}: Total {totalCardsForLevel} Kartu (3 Inti +{" "}
                  {requiredDistractors} Pengecoh)
                </span>
              </div>

              {/* Metadata paket: Judul, Level kesulitan, dan Target Kelas */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
                <div className="lg:col-span-5">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Judul Paket
                  </label>
                  <input
                    type="text"
                    maxLength={150}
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
                          disabled={hasExistingQuestions}
                          onClick={() => {
                            setLevel(lvl);
                            setError("");
                          }}
                          className={`flex-1 py-2 px-2 rounded-full text-xs font-extrabold border transition disabled:opacity-60 cursor-pointer ${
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
                    value={grade}
                    disabled={hasExistingQuestions}
                    onChange={(e) => setGrade(Number(e.target.value))}
                    className="w-full bg-slate-200/75 focus:bg-white border border-transparent focus:border-[#3B82F6] focus:outline-none rounded-xl px-3 py-2.5 text-sm font-bold text-slate-800 disabled:opacity-60 cursor-pointer"
                  >
                    <option value={4}>Kelas 4</option>
                    <option value={5}>Kelas 5</option>
                    <option value={6}>Kelas 6</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Deskripsi (opsional)
                </label>
                <input
                  type="text"
                  maxLength={1000}
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Contoh: Menghitung total belanjaan buah"
                  className="w-full bg-slate-200/75 focus:bg-white border border-transparent focus:border-[#3B82F6] focus:outline-none rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800"
                />
              </div>

              {/* Daftar blok input soal (rumus target, 3 kartu benar, dan kartu pengecoh dinamis) */}
              <div className="space-y-4 pt-1">
                {soalList.map((soal, index) => (
                  <div
                    key={soal.localKey}
                    className="border border-slate-200 border-l-4 border-l-[#3B82F6] rounded-2xl p-4 sm:p-5 space-y-3 bg-white shadow-2xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-extrabold text-slate-800">
                          Susun Soal #{index + 1}
                        </h3>
                        {soal.isLocked && (
                          <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">
                            <Lock className="w-3 h-3" /> Kartu Terkunci
                          </span>
                        )}
                      </div>
                      {!soal.serverId && soalList.length > 1 && (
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

                    {soal.isLocked && (
                      <p className="text-[11px] font-bold text-amber-700">
                        Soal ini sudah pernah dijawab siswa, sehingga kartu tidak
                        dapat diubah.
                      </p>
                    )}

                    {/* Input 3 kalimat langkah penyelesaian yang benar */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="border border-slate-200 rounded-xl px-3.5 py-2 flex items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-500">
                          1.
                        </span>
                        <input
                          type="text"
                          disabled={soal.isLocked}
                          value={soal.kalimat1}
                          onChange={(e) =>
                            handleSoalChange(index, "kalimat1", e.target.value)
                          }
                          placeholder="Budi membeli 5 apel."
                          className="w-full text-sm font-semibold text-slate-800 focus:outline-none disabled:opacity-60"
                        />
                      </div>

                      <div className="border border-slate-200 rounded-xl px-3.5 py-2 flex items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-500">
                          2.
                        </span>
                        <input
                          type="text"
                          disabled={soal.isLocked}
                          value={soal.kalimat2}
                          onChange={(e) =>
                            handleSoalChange(index, "kalimat2", e.target.value)
                          }
                          placeholder="Ibu memberi 3 apel lagi."
                          className="w-full text-sm font-semibold text-slate-800 focus:outline-none disabled:opacity-60"
                        />
                      </div>
                    </div>

                    <div className="border border-slate-200 rounded-xl px-3.5 py-2 flex items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-500">
                        3.
                      </span>
                      <input
                        type="text"
                        disabled={soal.isLocked}
                        value={soal.kalimat3}
                        onChange={(e) =>
                          handleSoalChange(index, "kalimat3", e.target.value)
                        }
                        placeholder="Total apel Budi ada 8."
                        className="w-full text-sm font-semibold text-slate-800 focus:outline-none disabled:opacity-60"
                      />
                    </div>

                    {/* Input kartu pengecoh sesuai jumlah dinamis per level */}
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
                              disabled={soal.isLocked}
                              value={soal.pengecoh[pIdx] || ""}
                              onChange={(e) =>
                                handlePengecohChange(index, pIdx, e.target.value)
                              }
                              placeholder={`Kalimat pengecoh ke-${pIdx + 1}...`}
                              className="w-full bg-transparent focus:outline-none text-sm font-semibold text-slate-800 disabled:opacity-60"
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

              {/* Tombol tambah soal baru dan tombol simpan/terbitkan */}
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
                  disabled={saving}
                  className="w-full bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white font-extrabold text-base py-3.5 px-6 rounded-2xl shadow-[0_4px_0_#1E40AF] active:translate-y-[2px] active:shadow-[0_2px_0_#1E40AF] transition-all cursor-pointer"
                >
                  {saving
                    ? "Menyimpan..."
                    : isEditMode
                    ? "Simpan Perubahan"
                    : "Simpan & Terbitkan"}
                </button>
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}