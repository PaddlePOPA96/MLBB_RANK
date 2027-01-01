export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (request.method === "GET" && pathname === "/") {
      return new Response(
        `<!DOCTYPE html>
<html lang="id">
<head><meta charset="UTF-8"><title>MLBB Rank Tracker - Access Control</title></head>
<body style="font-family:system-ui,sans-serif;text-align:center;padding:48px;background:#0f172a;color:#f8fafc;">
  <h2>MLBB Rank Tracker Access Control</h2>
  <p style="color:#94a3b8;">Worker aktif.</p>
</body>
</html>`,
        { headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    }

    if (request.method === "GET" && pathname === "/api/check") {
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

    if (pathname.startsWith("/api/admin/")) {
      if (request.headers.get("Authorization") !== `Bearer ${env.ADMIN_SECRET}`) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
      }

      if (request.method === "GET" && pathname === "/api/admin/users") {
        const { results } = await env.DB.prepare(
          "SELECT key_code, label, status, device_id, last_seen_at, created_at FROM access_keys ORDER BY COALESCE(last_seen_at, created_at) DESC"
        ).all();
        return Response.json({ users: results });
      }

      if (request.method === "POST" && pathname === "/api/admin/create") {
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

      if (request.method === "POST" && pathname === "/api/admin/revoke") {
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
    }

    return Response.json({ error: "Not found" }, { status: 404 });
  },
};
