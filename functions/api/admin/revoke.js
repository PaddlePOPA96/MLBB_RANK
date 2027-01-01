export async function onRequestPost({ request, env }) {
  if (request.headers.get("Authorization") !== `Bearer ${env.ADMIN_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { open_id } = await request.json();
  if (!open_id) {
    return Response.json({ error: "open_id wajib diisi" }, { status: 400 });
  }

  const user = await env.DB.prepare("SELECT access_token FROM users WHERE open_id = ?")
    .bind(open_id)
    .first();

  if (!user) {
    return Response.json({ error: "User tidak ditemukan" }, { status: 404 });
  }

  // Revoke token langsung ke TikTok API
  if (user.access_token) {
    await fetch("https://open.tiktokapis.com/v2/oauth/revoke/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: env.TIKTOK_CLIENT_KEY,
        client_secret: env.TIKTOK_CLIENT_SECRET,
        token: user.access_token,
      }),
    });
  }

  // Tandai revoked di D1 dan bersihkan token
  await env.DB.prepare(
    "UPDATE users SET status = 'revoked', access_token = NULL, refresh_token = NULL WHERE open_id = ?"
  )
    .bind(open_id)
    .run();

  return Response.json({ ok: true, revoked: open_id });
}
