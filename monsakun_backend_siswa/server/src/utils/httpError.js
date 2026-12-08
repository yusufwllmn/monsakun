// Error yang aman ditampilkan ke frontend (punya status HTTP dan pesan jelas).
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
