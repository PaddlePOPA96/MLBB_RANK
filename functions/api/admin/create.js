export async function onRequestPost({ request, env }) {
  if (request.headers.get("Authorization") !== `Bearer ${env.ADMIN_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const label = String(body.label || "").trim();
  if (!label) {
    return Response.json({ error: "label (nama user) wajib diisi" }, { status: 400 });
  }

  const keyCode =
    String(body.key_code || "").trim() ||
    `MLBB-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

  await env.DB.prepare(
    "INSERT INTO access_keys (key_code, label, status) VALUES (?, ?, 'active')"
  )
    .bind(keyCode, label)
    .run();

  return Response.json({ ok: true, key_code: keyCode, label, status: "active" });
}
