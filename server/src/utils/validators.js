import { HttpError } from "./httpError.js";

const VALID_GRADES = [4, 5, 6];
const VALID_STAGES = [1, 2, 3];

const toInt = (value) => {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value.trim());
  return null;
};

export const parseGrade = (value) => {
  const grade = toInt(value);
  if (!VALID_GRADES.includes(grade)) {
    throw new HttpError(400, "Kelas harus 4, 5, atau 6.");
  }
  return grade;
};

export const parseStage = (value) => {
  const stage = toInt(value);
  if (!VALID_STAGES.includes(stage)) {
    throw new HttpError(400, "Level harus 1, 2, atau 3.");
  }
  return stage;
};

// Filter opsional: kosong berarti "semua".
const isEmpty = (value) => value === undefined || value === null || value === "";
export const parseOptionalGrade = (value) => (isEmpty(value) ? null : parseGrade(value));
export const parseOptionalStage = (value) => (isEmpty(value) ? null : parseStage(value));
export const parseOptionalId = (value, label) =>
  isEmpty(value) ? null : parsePositiveInt(value, label);

export const parseOptionalBool = (value, label) => {
  if (isEmpty(value)) return null;
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  throw new HttpError(400, `${label} harus true atau false.`);
};

export const parseLimit = (value, fallback = 20, max = 100) => {
  if (value === undefined) return fallback;
  const limit = toInt(value);
  if (limit === null || limit < 1) {
    throw new HttpError(400, "Limit harus berupa angka lebih dari 0.");
  }
  return Math.min(limit, max);
};

export const parsePositiveInt = (value, label) => {
  const number = toInt(value);
  if (number === null || number < 1) {
    throw new HttpError(400, `${label} tidak valid.`);
  }
  return number;
};

// Huruf, angka, spasi, titik, apostrof, dan tanda hubung saja.
const NAME_PATTERN = /^[\p{L}\p{N} .'\-]+$/u;

export const cleanName = (value, label, maxLength) => {
  if (typeof value !== "string") {
    throw new HttpError(400, `${label} wajib diisi.`);
  }
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length === 0) {
    throw new HttpError(400, `${label} wajib diisi.`);
  }
  if (name.length > maxLength) {
    throw new HttpError(400, `${label} maksimal ${maxLength} karakter.`);
  }
  if (!NAME_PATTERN.test(name)) {
    throw new HttpError(400, `${label} hanya boleh berisi huruf, angka, spasi, titik, dan tanda hubung.`);
  }
  return name;
};

export const cleanOptionalName = (value, label, maxLength) => {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  return cleanName(value, label, maxLength);
};

// Teks bebas (judul, deskripsi, dll). required=false: kosong dikembalikan sebagai null.
export const cleanText = (value, label, maxLength, required = true) => {
  const text = typeof value === "string" ? value.trim() : "";
  if (text.length === 0) {
    if (required) throw new HttpError(400, `${label} wajib diisi.`);
    return null;
  }
  if (text.length > maxLength) {
    throw new HttpError(400, `${label} maksimal ${maxLength} karakter.`);
  }
  return text;
};
