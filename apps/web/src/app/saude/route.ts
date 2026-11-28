// Usado pelo healthcheck do Docker e pelo Caddy.
export function GET() {
  return Response.json({ ok: true });
}
