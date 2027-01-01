export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const key = (url.searchParams.get("key") || "").trim();
  const device = (url.searchParams.get("device") || "").trim().slice(0, 64);

  if (!key) {
    return Response.json({ active: false, error: "key wajib diisi" }, { status: 400 });
  }

  const row = await env.DB.prepare(
    "SELECT key_code, label, status FROM access_keys WHERE key_code = ?"
  )
    .bind(key)
    .first();

  if (!row || row.status !== "active") {
    return Response.json({ active: false }, { status: 403 });
  }

  await env.DB.prepare(
    "UPDATE access_keys SET last_seen_at = datetime('now'), device_id = COALESCE(NULLIF(?, ''), device_id) WHERE key_code = ?"
  )
    .bind(device, key)
    .run();

  return Response.json({ active: true, label: row.label });
}
