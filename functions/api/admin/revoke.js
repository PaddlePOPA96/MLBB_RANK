export async function onRequestPost({ request, env }) {
  if (request.headers.get("Authorization") !== `Bearer ${env.ADMIN_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const keyCode = String(body.key_code || "").trim();
  if (!keyCode) {
    return Response.json({ error: "key_code wajib diisi" }, { status: 400 });
  }

  const nextStatus = body.status === "active" ? "active" : "revoked";
  const res = await env.DB.prepare("UPDATE access_keys SET status = ? WHERE key_code = ?")
    .bind(nextStatus, keyCode)
    .run();

  if (!res.meta?.changes) {
    return Response.json({ error: "Key tidak ditemukan" }, { status: 404 });
  }

  return Response.json({ ok: true, key_code: keyCode, status: nextStatus });
}
