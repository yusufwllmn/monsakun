import { HttpError } from "./httpError.js";

export const VALIDATION_STATUSES = ["Belum Divalidasi", "Tervalidasi", "Perlu Revisi"];

const MAX_STORY = 2000;
const MAX_CARD = 500;
const MAX_KEYS = 10;
const KEY_PATTERN = /^\d{1,2}(-\d{1,2})*$/;

// prefix contoh: "Soal 3". Tanpa prefix, huruf pertama pesan dibuat kapital.
const fail = (prefix, message) => {
  const text = prefix ? `${prefix}: ${message}` : message[0].toUpperCase() + message.slice(1);
  throw new HttpError(400, text);
};

export const validateStory = (value, prefix) => {
  const story = typeof value === "string" ? value.trim() : "";
  if (!story) fail(prefix, "cerita soal wajib diisi.");
  if (story.length > MAX_STORY) fail(prefix, `cerita soal maksimal ${MAX_STORY} karakter.`);
  return story;
};

export const validateStatus = (value, prefix) => {
  if (!VALIDATION_STATUSES.includes(value)) {
    fail(prefix, `status validasi harus salah satu dari: ${VALIDATION_STATUSES.join(", ")}.`);
  }
  return value;
};

// stage: { stage_id, card_count, answer_length }
export const validateCards = (cards, stage, prefix) => {
  if (!Array.isArray(cards) || cards.length !== stage.card_count) {
    fail(prefix, `jumlah kartu harus ${stage.card_count} untuk Level ${stage.stage_id}.`);
  }
  return cards.map((card, index) => {
    const text = typeof card === "string" ? card.trim() : "";
    if (!text) fail(prefix, `kartu ${index + 1} tidak boleh kosong.`);
    if (text.length > MAX_CARD) fail(prefix, `kartu ${index + 1} maksimal ${MAX_CARD} karakter.`);
    return text;
  });
};

// Mengembalikan array urutan, contoh [[1,2,4],[1,3,5]]
export const validateKeys = (keys, stage, prefix) => {
  if (!Array.isArray(keys) || keys.length === 0) fail(prefix, "minimal harus ada satu kunci jawaban.");
  if (keys.length > MAX_KEYS) fail(prefix, `kunci jawaban maksimal ${MAX_KEYS}.`);

  const seen = new Set();
  return keys.map((raw) => {
    const key = typeof raw === "string" ? raw.trim() : "";
    if (!KEY_PATTERN.test(key)) fail(prefix, `kunci jawaban "${raw}" tidak valid (contoh: "1-2-4").`);
    const numbers = key.split("-").map(Number);
    if (numbers.length !== stage.answer_length) {
      fail(prefix, `kunci jawaban "${key}" harus berisi tepat ${stage.answer_length} kartu.`);
    }
    if (new Set(numbers).size !== numbers.length) {
      fail(prefix, `kunci jawaban "${key}" memuat kartu yang sama lebih dari sekali.`);
    }
    if (numbers.some((n) => n < 1 || n > stage.card_count)) {
      fail(prefix, `kunci jawaban "${key}" memakai nomor kartu di luar 1-${stage.card_count}.`);
    }
    const normalized = numbers.join("-");
    if (seen.has(normalized)) fail(prefix, `kunci jawaban "${normalized}" muncul lebih dari sekali.`);
    seen.add(normalized);
    return numbers;
  });
};

// Soal baru: semua field wajib kecuali status (default Belum Divalidasi).
export const validateNewQuestion = (input, stage, label) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail(label, "data soal tidak valid.");
  return {
    story: validateStory(input.soal_cerita ?? input.story, label),
    cards: validateCards(input.cards, stage, label),
    keys: validateKeys(input.answer_keys, stage, label),
    status: input.status_validasi === undefined ? "Belum Divalidasi" : validateStatus(input.status_validasi, label),
  };
};

export const parseQuestionList = (value, max = 50) => {
  if (!Array.isArray(value) || value.length === 0) {
    throw new HttpError(400, "Field questions wajib berupa array dan tidak boleh kosong.");
  }
  if (value.length > max) throw new HttpError(400, `Maksimal ${max} soal per permintaan.`);
  return value;
};
