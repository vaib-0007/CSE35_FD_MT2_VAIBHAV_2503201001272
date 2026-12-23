export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export function requestLogger(req, res, next) {
  const startedAt = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - startedAt;
    if (!req.path.startsWith("/images/")) {
      console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`);
    }
  });
  next();
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: "Not Found",
    message: `Endpoint ${req.method} ${req.path} does not exist.`,
  });
}

export function errorHandler(err, req, res, _next) {
  const status = err.status ?? err.statusCode ?? 500;
  if (status >= 500) {
    console.error("[Server Error]", err);
  }

  res.status(status).json({
    error: status >= 500 ? "Internal Server Error" : err.name || "Request Error",
    message: status >= 500 ? "An unexpected server error occurred." : err.message,
  });
}
