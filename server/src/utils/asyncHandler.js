// Meneruskan error dari fungsi async ke error handler (aman untuk Express 4 maupun 5).
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
