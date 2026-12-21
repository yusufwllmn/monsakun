import { useState, useEffect } from "react";
import {
  GripVertical,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Trophy,
} from "lucide-react";
import {
  getPackageQuestions,
  answerQuestion,
  submitSession,
  loadSession,
  secondsUntil,
  formatDuration,
  ApiError,
  ANSWER_LENGTH,
} from "../lib/monsakunApi";

// Palet warna aksen garis kiri pada setiap kartu kalimat
const CARD_BAR_COLORS = [
  "bg-[#4ADE80]",
  "bg-[#FACC15]",
  "bg-[#3B82F6]",
  "bg-[#EF4444]",
  "bg-[#A855F7]",
  "bg-[#F97316]",
  "bg-[#06B6D4]",
  "bg-[#EC4899]",
];

export default function GamePlay({ sessionMeta, studentName, onExit }) {
  // Data sesi aktif dari penyimpanan lokal
  const [session] = useState(() => loadSession());
  // Daftar soal, indeks soal aktif, kartu teracak, dan 3 slot jawaban
  const [questions, setQuestions] = useState(null);
  const [soalIndex, setSoalIndex] = useState(0);
  const [shuffledCards, setShuffledCards] = useState([]);
  const [slots, setSlots] = useState([null, null, null]);
  // Status interaksi dan umpan balik jawaban
  const [status, setStatus] = useState("idle"); // "idle" | "incomplete" | "submitting" | "wrong" | "correct"
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [loadError, setLoadError] = useState("");
  // Pewaktu hitung mundur, ringkasan skor akhir, dan pesan akhir sesi
  const [timeLeft, setTimeLeft] = useState(() =>
    session?.expires_at ? secondsUntil(session.expires_at) : 0
  );
  const [serverSummary, setServerSummary] = useState(null);
  const [sessionEndedMsg, setSessionEndedMsg] = useState("");

  const totalSoal = questions?.length || 0;
  const currentSoal = questions?.[soalIndex];

  // Muat soal dari server, lewati soal yang sudah dijawab jika halaman di-refresh
  useEffect(() => {
    if (!session) {
      setSessionEndedMsg(
        "Sesi permainan tidak ditemukan. Silakan mulai permainan baru."
      );
      return;
    }

    let cancelled = false;
    getPackageQuestions(session.package_id)
      .then((res) => {
        if (cancelled) return;
        const list = res.data || [];
        const answered = session.answered || [];
        const firstTodo = list.findIndex((q) => !answered.includes(q.id));
        setQuestions(list);
        setSoalIndex(firstTodo === -1 ? list.length : firstTodo);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message || "Gagal memuat soal.");
      });

    return () => {
      cancelled = true;
    };
  }, [session?.package_id]);

  // Hitung mundur sisa waktu sesi setiap detik (hanya untuk tampilan UI)
  useEffect(() => {
    if (!session?.expires_at || serverSummary || sessionEndedMsg) return;
    const timer = setInterval(() => {
      setTimeLeft(secondsUntil(session.expires_at));
    }, 1000);
    return () => clearInterval(timer);
  }, [session?.expires_at, serverSummary, sessionEndedMsg]);

  // Acak urutan kartu kalimat (Fisher-Yates) tiap berganti soal; card_number asli tetap dipertahankan
  useEffect(() => {
    if (!currentSoal) return;

    const rawCards = (currentSoal.cards || []).map((c) => ({
      cardNumber: c.card_number,
      text: c.text,
    }));

    const copy = [...rawCards];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }

    setShuffledCards(
      copy.map((item, idx) => ({
        ...item,
        barColor: CARD_BAR_COLORS[idx % CARD_BAR_COLORS.length],
      }))
    );
    setSlots([null, null, null]);
    setStatus("idle");
    setFeedbackMsg("");
  }, [soalIndex, currentSoal]);

  // Kunci interaksi saat sedang mengirim jawaban atau setelah hasil ditampilkan
  const isLocked =
    status === "submitting" || status === "correct" || status === "wrong";

  // Helper untuk mengenali apakah sesi sudah ditutup/habis dari server
  const isEndedByServer = (e) =>
    e instanceof ApiError &&
    (e.status === 410 ||
      e.status === 401 ||
      (e.status === 409 && /sudah selesai/i.test(e.message)));

  const getCardByNumber = (cardNum) =>
    shuffledCards.find((c) => c.cardNumber === cardNum);

  // Memasukkan kartu ke slot target (menghapus posisi lama jika kartu sudah terpasang)
  const placeCardInSlot = (cardNum, targetSlotIdx) => {
    if (isLocked) return;
    setSlots((prev) => {
      const next = [...prev];
      const existingSlot = next.indexOf(cardNum);
      if (existingSlot !== -1) next[existingSlot] = null;
      next[targetSlotIdx] = cardNum;
      return next;
    });
    if (status !== "idle") setStatus("idle");
  };

  // Handler drag-and-drop untuk desktop
  const handleDragStart = (e, cardNum) => {
    if (isLocked) return;
    e.dataTransfer.setData("text/plain", String(cardNum));
  };

  const handleDropToSlot = (e, targetSlotIdx) => {
    e.preventDefault();
    if (isLocked) return;
    const cardNum = Number(e.dataTransfer.getData("text/plain"));
    if (Number.isNaN(cardNum)) return;
    placeCardInSlot(cardNum, targetSlotIdx);
  };

  // Handler klik/ketuk kartu agar tetap nyaman di perangkat layar sentuh (HP)
  const handleCardClick = (cardNum) => {
    if (isLocked || slots.includes(cardNum)) return;
    const firstEmpty = slots.findIndex((s) => s === null);
    if (firstEmpty !== -1) {
      placeCardInSlot(cardNum, firstEmpty);
    }
  };

  // Melepas kartu dari slot kembali ke pilihan
  const handleRemoveFromSlot = (slotIdx) => {
    if (isLocked) return;
    setSlots((prev) => {
      const next = [...prev];
      next[slotIdx] = null;
      return next;
    });
    if (status !== "idle") setStatus("idle");
  };

  // Mengirim urutan 3 kartu ke server untuk diperiksa
  const handleCheckAnswer = async () => {
    if (slots.includes(null) || slots.length !== ANSWER_LENGTH) {
      setStatus("incomplete");
      setFeedbackMsg("Isi ketiga kotak jawaban dulu sebelum memeriksa ya!");
      return;
    }

    setStatus("submitting");
    setFeedbackMsg("");

    try {
      const res = await answerQuestion({
        questionId: currentSoal.id,
        selectedCards: slots,
      });

      if (res.finished && res.summary) {
        setServerSummary(res.summary);
        return;
      }

      if (res.is_correct) {
        setStatus("correct");
        setFeedbackMsg(
          `Benar sekali! Kamu mendapatkan +${res.points_earned || 0} poin.`
        );
      } else {
        setStatus("wrong");
        setFeedbackMsg(
          "Urutan ceritanya belum tepat untuk soal ini (0 poin). Lanjut ke soal berikutnya!"
        );
      }
    } catch (err) {
      if (isEndedByServer(err)) {
        setSessionEndedMsg(err.message);
        return;
      }
      if (err instanceof ApiError && err.status === 409) {
        // Soal ini sudah dijawab sebelumnya -> langsung lanjut ke soal berikutnya
        setSoalIndex((prev) => prev + 1);
        return;
      }
      setStatus("incomplete");
      setFeedbackMsg(err.message || "Gagal mengirim jawaban ke server.");
    }
  };

  // Berpindah ke soal selanjutnya atau mengakhiri sesi jika sudah di soal terakhir
  const handleNext = () => {
    if (soalIndex + 1 < totalSoal) {
      setSoalIndex((prev) => prev + 1);
    } else {
      handleFinishNow();
    }
  };

  // Mengakhiri sesi dan mengambil ringkasan skor akhir dari server
  const handleFinishNow = async () => {
    if (serverSummary || sessionEndedMsg) {
      onExit();
      return;
    }
    try {
      const summary = await submitSession();
      setServerSummary(summary);
    } catch (err) {
      if (isEndedByServer(err)) {
        setSessionEndedMsg(err.message);
      } else {
        onExit();
      }
    }
  };

  const progressPercent =
    totalSoal > 0 ? Math.round(((soalIndex + 1) / totalSoal) * 100) : 0;
  // Padding kartu sedikit dipadatkan jika jumlah kartu >= 7 (Level 3)
  const isDenseList = shuffledCards.length >= 7;
  const showNextButton = status === "correct" || status === "wrong";

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed"
      style={{
        backgroundImage: `url('/kelas.jpg'), linear-gradient(135deg, #92400e 0%, #1e3a8a 100%)`,
      }}
    >
      <div className="min-h-screen bg-slate-900/45 backdrop-blur-xs pb-12">
        {/* Header berisi logo, indikator progres & waktu, serta tombol keluar/selesai */}
        <header className="bg-white rounded-b-3xl shadow-lg px-6 sm:px-10 py-4 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl font-black tracking-wide select-none">
            <span className="text-[#1E293B]">MON</span>
            <span className="text-[#FACC15]">SA</span>
            <span className="text-[#4ADE80]">KUN</span>
          </h1>

          {!serverSummary && !sessionEndedMsg && totalSoal > 0 && (
            <div className="flex-1 max-w-md mx-auto text-center">
              <p className="text-sm sm:text-base font-extrabold text-slate-700 mb-1.5">
                Level {sessionMeta?.level ?? session?.stage_level} - Soal{" "}
                {Math.min(soalIndex + 1, totalSoal)}/{totalSoal} • Sisa{" "}
                {formatDuration(timeLeft)}
              </p>
              <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#4ADE80] rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}

          <button
            onClick={serverSummary || sessionEndedMsg ? onExit : handleFinishNow}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-4 py-2 rounded-full transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />{" "}
            {serverSummary || sessionEndedMsg ? "Beranda" : "Berhenti & Skor"}
          </button>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 mt-6">
          {/* Tampilan kondisional: sesi berakhir / hasil akhir / error / loading / area bermain */}
          {sessionEndedMsg ? (
            <div className="max-w-lg mx-auto bg-white rounded-[2rem] shadow-2xl p-8 text-center mt-8">
              <h2 className="text-2xl font-extrabold text-slate-800 mb-2">
                Sesi Berakhir
              </h2>
              <p className="text-slate-600 font-semibold text-sm mb-6">
                {sessionEndedMsg}
              </p>
              <button
                onClick={onExit}
                className="w-full bg-[#FACC15] hover:bg-[#FDE047] text-[#1E293B] font-extrabold text-base py-3.5 px-8 rounded-full shadow-[0_5px_0_#D9A700] cursor-pointer"
              >
                Kembali ke Beranda
              </button>
            </div>
          ) : serverSummary ? (
            /* Kartu ringkasan skor akhir setelah seluruh soal selesai */
            <div className="max-w-lg mx-auto bg-white rounded-[2rem] shadow-2xl p-8 sm:p-10 text-center mt-8 border-b-8 border-slate-200">
              <div className="w-20 h-20 rounded-full bg-[#FACC15]/25 text-amber-500 flex items-center justify-center mx-auto mb-4">
                <Trophy className="w-11 h-11 fill-[#FACC15] text-amber-500" />
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-800 mb-2">
                Sesi Selesai, {studentName}!
              </h2>
              <p className="text-slate-600 font-medium text-sm sm:text-base mb-5">
                Kamu menjawab benar{" "}
                <span className="font-extrabold text-slate-800">
                  {serverSummary.correct_count} dari{" "}
                  {serverSummary.total_questions}
                </span>{" "}
                soal dalam waktu{" "}
                <span className="font-extrabold text-slate-800">
                  {formatDuration(serverSummary.duration_seconds)}
                </span>
                .
              </p>

              <div className="bg-[#EFF6FF] rounded-2xl py-4 px-7 mb-7 inline-block">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Total Skor Tercatat
                </p>
                <p className="text-4xl font-black text-[#3B82F6]">
                  {serverSummary.total_score}
                </p>
              </div>

              <button
                onClick={onExit}
                className="w-full bg-[#FACC15] hover:bg-[#FDE047] text-[#1E293B] font-extrabold text-base sm:text-lg py-3.5 px-8 rounded-full shadow-[0_5px_0_#D9A700] active:translate-y-[3px] active:shadow-[0_2px_0_#D9A700] transition-all cursor-pointer"
              >
                Kembali ke Beranda
              </button>
            </div>
          ) : loadError ? (
            <div className="max-w-lg mx-auto bg-white rounded-3xl p-8 text-center mt-8 shadow-xl">
              <p className="text-red-600 font-bold mb-4">{loadError}</p>
              <button
                onClick={onExit}
                className="bg-[#FACC15] text-slate-900 font-extrabold px-6 py-2.5 rounded-full cursor-pointer"
              >
                Kembali
              </button>
            </div>
          ) : !questions ? (
            <div className="max-w-lg mx-auto bg-white/95 rounded-3xl p-8 text-center mt-8 shadow-xl">
              <p className="text-slate-600 font-bold">Memuat soal...</p>
            </div>
          ) : !currentSoal ? (
            <div className="max-w-lg mx-auto bg-white/95 rounded-3xl p-8 text-center mt-8 shadow-xl">
              <button
                onClick={handleFinishNow}
                className="bg-[#4ADE80] text-slate-900 font-extrabold px-8 py-3 rounded-full shadow-[0_4px_0_#16A34A] cursor-pointer"
              >
                Lihat Hasil
              </button>
            </div>
          ) : (
            <>
              {/* Banner rumus / target soal cerita */}
              <div className="bg-[#3B82F6] text-white rounded-2xl shadow-lg py-4 px-6 flex flex-wrap items-center justify-center gap-3 mb-6">
                <span className="text-lg sm:text-2xl font-extrabold text-center">
                  Susun 3 kartu menjadi soal cerita untuk:
                </span>
                <span className="bg-[#FACC15] text-[#1E293B] font-black text-lg sm:text-2xl px-4 py-1 rounded-full shadow-xs">
                  {currentSoal.soal_cerita}
                </span>
              </div>

              {/* Area kerja dua kolom: slot jawaban (kiri) & pilihan kartu kalimat (kanan) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <section className="bg-white rounded-3xl shadow-xl p-6 sm:p-7">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800 text-center mb-5">
                    Taruh kartu jawaban disini!
                  </h2>

                  {/* 3 slot penyusunan kartu jawaban */}
                  <div className="space-y-3.5 mb-6">
                    {[0, 1, 2].map((slotIdx) => {
                      const assignedNum = slots[slotIdx];
                      const cardObj =
                        assignedNum !== null
                          ? getCardByNumber(assignedNum)
                          : null;

                      return (
                        <div
                          key={slotIdx}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => handleDropToSlot(e, slotIdx)}
                          onClick={() => cardObj && handleRemoveFromSlot(slotIdx)}
                          className={`min-h-[54px] rounded-xl transition-all flex items-center ${
                            cardObj
                              ? "bg-white border-2 border-slate-200 shadow-sm overflow-hidden cursor-pointer hover:border-red-300"
                              : "bg-[#F8FAFC] border-2 border-dashed border-slate-300 justify-center px-4 py-3.5"
                          }`}
                        >
                          {cardObj ? (
                            <>
                              <div
                                className={`w-2.5 self-stretch shrink-0 ${cardObj.barColor}`}
                              />
                              <p className="px-4 py-3 text-sm sm:text-base font-bold text-slate-800 flex-1">
                                {cardObj.text}
                              </p>
                              {!isLocked && (
                                <span className="text-[11px] font-bold text-slate-400 pr-3">
                                  Lepas
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-slate-400 font-semibold text-sm">
                              Tarik kartu kalimat ke-{slotIdx + 1} disini...
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Banner umpan balik status jawaban */}
                  {status === "incomplete" && (
                    <div className="mb-4 bg-amber-50 border border-amber-300 text-amber-800 text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl text-center">
                      {feedbackMsg}
                    </div>
                  )}

                  {status === "wrong" && (
                    <div className="mb-4 bg-red-50 border border-red-300 text-red-700 text-xs sm:text-sm font-bold px-4 py-3 rounded-xl flex items-center justify-center gap-2">
                      <XCircle className="w-5 h-5 shrink-0" />
                      <span>{feedbackMsg}</span>
                    </div>
                  )}

                  {status === "correct" && (
                    <div className="mb-4 bg-green-50 border border-green-300 text-green-800 text-xs sm:text-sm font-bold px-4 py-3 rounded-xl flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
                      <span>{feedbackMsg}</span>
                    </div>
                  )}

                  {/* Tombol aksi utama: periksa jawaban atau lanjut ke soal berikutnya */}
                  {showNextButton ? (
                    <button
                      onClick={handleNext}
                      className="w-full bg-[#4ADE80] hover:bg-green-400 text-[#1E293B] font-extrabold text-base sm:text-lg py-3.5 px-8 rounded-full shadow-[0_5px_0_#16A34A] active:translate-y-[3px] active:shadow-[0_2px_0_#16A34A] transition-all cursor-pointer"
                    >
                      {soalIndex + 1 < totalSoal
                        ? "Soal Berikutnya!"
                        : "Lihat Skor Akhir!"}
                    </button>
                  ) : (
                    <button
                      disabled={
                        status === "submitting" || slots.includes(null)
                      }
                      onClick={handleCheckAnswer}
                      className="w-full bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-60 text-[#1E293B] font-extrabold text-base sm:text-lg py-3.5 px-8 rounded-full shadow-[0_5px_0_#D9A700] active:translate-y-[3px] active:shadow-[0_2px_0_#D9A700] transition-all cursor-pointer"
                    >
                      {status === "submitting"
                        ? "Memeriksa ke Server..."
                        : "Periksa Jawaban!"}
                    </button>
                  )}
                </section>

                {/* Daftar pilihan kartu kalimat yang sudah diacak */}
                <section className="bg-[#F8FAFC]/95 rounded-3xl shadow-xl p-6 sm:p-7">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800 text-center mb-1">
                    Pilihan kartu kalimat ({shuffledCards.length} kartu)
                  </h2>
                  <p className="text-xs text-slate-500 font-semibold text-center mb-4">
                    Seret atau klik kartu untuk memasukkannya ke kotak kiri
                  </p>

                  <div className={isDenseList ? "space-y-2.5" : "space-y-3"}>
                    {shuffledCards.map((card) => {
                      const isUsed = slots.includes(card.cardNumber);

                      return (
                        <div
                          key={card.cardNumber}
                          draggable={!isUsed && !isLocked}
                          onDragStart={(e) =>
                            handleDragStart(e, card.cardNumber)
                          }
                          onClick={() => handleCardClick(card.cardNumber)}
                          className={`bg-white rounded-xl border border-slate-100 shadow-sm flex items-center overflow-hidden transition-all select-none ${
                            isUsed
                              ? "opacity-40 cursor-not-allowed scale-[0.99]"
                              : "hover:-translate-y-0.5 hover:shadow-md cursor-grab active:cursor-grabbing"
                          }`}
                        >
                          <div className="px-2.5 text-slate-300">
                            <GripVertical className="w-4 h-4" />
                          </div>

                          <div
                            className={`w-2 self-stretch shrink-0 ${card.barColor}`}
                          />

                          <p
                            className={`px-4 text-sm sm:text-base font-bold text-slate-800 ${
                              isDenseList ? "py-2.5" : "py-3.5"
                            }`}
                          >
                            {card.text}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}