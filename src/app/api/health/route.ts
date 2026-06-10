export function GET() {
  return Response.json({ ok: true, service: 'vaanihq', ts: new Date().toISOString() });
}
