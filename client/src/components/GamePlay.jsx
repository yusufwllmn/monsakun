import { useState, useEffect } from "react";
import {
  GripVertical,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Trophy,
  RotateCcw,
} from "lucide-react";
import {
  submitQuestionAnswer,
  finishGameSession,
  startGameSession,
  fetchQuestions,
} from "../services/api";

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

export default function GamePlay({ sessionData, studentName, onExit }) {
  const [activeSession, setActiveSession] = useState(sessionData);
  const [soalIndex, setSoalIndex] = useState(0);
  const [shuffledCards, setShuffledCards] = useState([]);
  const [slots, setSlots] = useState([null, null, null]);
  const [status, setStatus] = useState("idle"); // "idle" | "incomplete" | "submitting" | "wrong" | "correct"
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [serverSummary, setServerSummary] = useState(null);

  const isApiMode = activeSession.mode === "api";
  const questions = isApiMode
    ? activeSession.questions || []
    : activeSession.daftarSoal || [];
  const totalSoal = questions.length;
  const currentSoal = questions[soalIndex];

  useEffect(() => {
    if (!currentSoal) return;

    const rawCards = isApiMode
      ? (currentSoal.cards || []).map((c) => ({
          cardNumber: c.card_number,
          text: c.text,
        }))
      : (currentSoal.kartuKalimat || []).map((text, idx) => ({
          cardNumber: idx,
          text,
        }));

    // Acak kartu dengan Fisher-Yates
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
  }, [soalIndex, currentSoal, isApiMode]);

  const isLocked =
    status === "submitting" ||
    status === "correct" ||
    (isApiMode && status === "wrong");

  const getCardByNumber = (cardNum) =>
    shuffledCards.find((c) => c.cardNumber === cardNum);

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

  const handleCardClick = (cardNum) => {
    if (isLocked || slots.includes(cardNum)) return;
    const firstEmpty = slots.findIndex((s) => s === null);
    if (firstEmpty !== -1) {
      placeCardInSlot(cardNum, firstEmpty);
    }
  };

  const handleRemoveFromSlot = (slotIdx) => {
    if (isLocked) return;
    setSlots((prev) => {
      const next = [...prev];
      next[slotIdx] = null;
      return next;
    });
    if (status !== "idle") setStatus("idle");
  };

  const handleCheckAnswer = async () => {
    if (slots.includes(null)) {
      setStatus("incomplete");
      setFeedbackMsg("Isi ketiga kotak jawaban dulu sebelum memeriksa ya!");
      return;
    }

    // Mode API Express
    if (isApiMode) {
      setStatus("submitting");
      try {
        const selectedOrder = slots.join("-"); // contoh: "1-3-2"
        const res = await submitQuestionAnswer(
          activeSession.sessionId,
          activeSession.sessionToken,
          currentSoal.id,
          selectedOrder
        );

        if (res.summary) {
          setServerSummary(res.summary);
          setScore(res.summary.total_score);
          setCorrectCount(res.summary.correct_count);
        } else if (res.is_correct) {
          setScore((prev) => prev + (res.points_earned || 0));
          setCorrectCount((prev) => prev + 1);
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
        setStatus("incomplete");
        setFeedbackMsg(
          err.response?.data?.message ||
            "Gagal mengirim jawaban ke server. Coba lagi."
        );
      }
      return;
    }

    // Mode Lokal (Paket Tambahan Guru)
    const isBenar =
      slots.length === currentSoal.urutanBenar.length &&
      slots.every((val, idx) => val === currentSoal.urutanBenar[idx]);

    if (isBenar) {
      setScore((prev) => prev + 100);
      setCorrectCount((prev) => prev + 1);
      setStatus("correct");
      setFeedbackMsg("Benar sekali! Susunan soal ceritamu sudah tepat!");
    } else {
      setStatus("wrong");
      setFeedbackMsg(
        `Urutan ceritanya belum pas dengan ${currentSoal.rumus}. Coba tukar kartunya!`
      );
    }
  };

  const handleNext = () => {
    if (soalIndex + 1 < totalSoal) {
      setSoalIndex((prev) => prev + 1);
    } else {
      setIsCompleted(true);
    }
  };

  const handleExitEarly = async () => {
    if (isApiMode && !isCompleted && !serverSummary) {
      await finishGameSession(
        activeSession.sessionId,
        activeSession.sessionToken
      ).catch(() => {});
    }
    onExit();
  };

  const handleReplay = async () => {
    if (!isApiMode) {
      setSoalIndex(0);
      setScore(0);
      setCorrectCount(0);
      setIsCompleted(false);
      return;
    }

    try {
      const [newSession, qRes] = await Promise.all([
        startGameSession({
          studentName,
          classLabel: `Kelas ${activeSession.grade}`,
          gradeLevel: activeSession.grade,
          stageLevel: activeSession.level,
        }),
        fetchQuestions(activeSession.grade, activeSession.level),
      ]);

      setActiveSession({
        ...activeSession,
        sessionId: newSession.session_id,
        sessionToken: newSession.session_token,
        questions: qRes.data || activeSession.questions,
      });
      setServerSummary(null);
      setSoalIndex(0);
      setScore(0);
      setCorrectCount(0);
      setIsCompleted(false);
    } catch {
      onExit();
    }
  };

  const progressPercent =
    totalSoal > 0 ? Math.round(((soalIndex + 1) / totalSoal) * 100) : 0;
  const isDenseList = shuffledCards.length >= 7;
  const promptText = isApiMode ? currentSoal?.soal_cerita : currentSoal?.rumus;
  const showNextButton =
    status === "correct" || (isApiMode && status === "wrong");

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed"
      style={{
        backgroundImage: `url('/kelas.jpg'), linear-gradient(135deg, #92400e 0%, #1e3a8a 100%)`,
      }}
    >
      <div className="min-h-screen bg-slate-900/45 backdrop-blur-xs pb-12">
        <header className="bg-white rounded-b-3xl shadow-lg px-6 sm:px-10 py-4 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl font-black tracking-wide select-none">
            <span className="text-[#1E293B]">MON</span>
            <span className="text-[#FACC15]">SA</span>
            <span className="text-[#4ADE80]">KUN</span>
          </h1>

          <div className="flex-1 max-w-md mx-auto text-center">
            <p className="text-sm sm:text-base font-extrabold text-slate-700 mb-1.5">
              Level {activeSession.level} - Soal {soalIndex + 1}/{totalSoal}
            </p>
            <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#4ADE80] rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <button
            onClick={handleExitEarly}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-4 py-2 rounded-full transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Kembali
          </button>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 mt-6">
          {isCompleted ? (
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
                  {serverSummary?.correct_count ?? correctCount} dari{" "}
                  {serverSummary?.total_questions ?? totalSoal}
                </span>{" "}
                soal di{" "}
                <span className="font-bold text-slate-800">
                  {activeSession.judul}
                </span>
                .
              </p>

              <div className="bg-[#EFF6FF] rounded-2xl py-4 px-7 mb-7 inline-block">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Total Skor Tercatat
                </p>
                <p className="text-4xl font-black text-[#3B82F6]">
                  {serverSummary?.total_score ?? score}
                </p>
              </div>

              <div className="space-y-3">
                <button
                  onClick={onExit}
                  className="w-full bg-[#FACC15] hover:bg-[#FDE047] text-[#1E293B] font-extrabold text-base sm:text-lg py-3.5 px-8 rounded-full shadow-[0_5px_0_#D9A700] active:translate-y-[3px] active:shadow-[0_2px_0_#D9A700] transition-all cursor-pointer"
                >
                  Kembali ke Beranda
                </button>

                <button
                  onClick={handleReplay}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 pt-2 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Mainkan Ulang Paket Ini
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="bg-[#3B82F6] text-white rounded-2xl shadow-lg py-4 px-6 flex flex-wrap items-center justify-center gap-3 mb-6">
                <span className="text-lg sm:text-2xl font-extrabold text-center">
                  Susun 3 kartu menjadi soal cerita untuk:
                </span>
                <span className="bg-[#FACC15] text-[#1E293B] font-black text-lg sm:text-2xl px-4 py-1 rounded-full shadow-xs">
                  {promptText}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                {/* Kolom Kiri: Dropzone */}
                <section className="bg-white rounded-3xl shadow-xl p-6 sm:p-7">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800 text-center mb-5">
                    Taruh kartu jawaban disini!
                  </h2>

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

                  {showNextButton ? (
                    <button
                      onClick={handleNext}
                      className="w-full bg-[#4ADE80] hover:bg-green-400 text-[#1E293B] font-extrabold text-base sm:text-lg py-3.5 px-8 rounded-full shadow-[0_5px_0_#16A34A] active:translate-y-[3px] active:shadow-[0_2px_0_#16A34A] transition-all cursor-pointer"
                    >
                      {soalIndex + 1 < totalSoal
                        ? "Soal Berikutnya!"
                        : "Selesai & Lihat Skor!"}
                    </button>
                  ) : (
                    <button
                      disabled={status === "submitting"}
                      onClick={handleCheckAnswer}
                      className="w-full bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-60 text-[#1E293B] font-extrabold text-base sm:text-lg py-3.5 px-8 rounded-full shadow-[0_5px_0_#D9A700] active:translate-y-[3px] active:shadow-[0_2px_0_#D9A700] transition-all cursor-pointer"
                    >
                      {status === "submitting"
                        ? "Memeriksa ke Server..."
                        : "Periksa Jawaban!"}
                    </button>
                  )}
                </section>

                {/* Kolom Kanan: Pilihan Kartu */}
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