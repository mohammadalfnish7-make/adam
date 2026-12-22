/** Used by the Docker healthcheck. */
export function GET() {
  return Response.json({ ok: true });
}
