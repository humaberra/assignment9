// Request logger: one line per request, written when the response FINISHES,
// so the status code and the real duration are known.
// It deliberately logs ONLY method, URL, status and duration: never the
// request body (it may contain a password) and never the headers (the
// Authorization header contains the token).
export function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs.toFixed(1)} ms`);
  });

  next();
}
