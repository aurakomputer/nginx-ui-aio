export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function jsonResponse(payload: unknown, status = 200): Response {
  return Response.json(payload, { status });
}

export function errorResponse(err: unknown, fallbackStatus = 500): Response {
  if (err instanceof HttpError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  const message = err instanceof Error ? err.message : String(err);
  return Response.json({ error: message }, { status: fallbackStatus });
}
