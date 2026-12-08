import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Ambil daftar soal aktif berdasarkan kelas (4/5/6) & level (1/2/3)
export const fetchQuestions = async (grade, level) => {
  const res = await api.get("/questions", {
    params: { grade, level },
  });
  return res.data;
};

// Mulai sesi permainan siswa & dapatkan session_id + session_token
export const startGameSession = async ({
  studentName,
  classLabel,
  gradeLevel,
  stageLevel,
}) => {
  const res = await api.post("/sessions/start", {
    student_name: studentName,
    class_label: classLabel,
    grade_level: gradeLevel,
    stage_level: stageLevel,
  });
  return res.data;
};

// Kirim jawaban per soal ke server untuk dinilai
export const submitQuestionAnswer = async (
  sessionId,
  sessionToken,
  questionId,
  selectedOrder
) => {
  const res = await api.post(
    `/sessions/${sessionId}/answer`,
    {
      question_id: questionId,
      selected_order: selectedOrder,
    },
    {
      headers: {
        Authorization: `Bearer ${sessionToken}`,
      },
    }
  );
  return res.data;
};

// Selesaikan sesi lebih awal jika siswa keluar sebelum soal habis
export const finishGameSession = async (sessionId, sessionToken) => {
  const res = await api.post(
    `/sessions/${sessionId}/submit`,
    { answers: [] },
    {
      headers: {
        Authorization: `Bearer ${sessionToken}`,
      },
    }
  );
  return res.data;
};

// Ambil leaderboard terbaik berdasarkan kelas & level
export const fetchLeaderboard = async (grade, level, limit = 5) => {
  const res = await api.get("/leaderboard", {
    params: { grade, level, limit },
  });
  return res.data;
};

export default api;