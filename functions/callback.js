const DEFAULT_PORT = 47821;

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") || "";
  const error = url.searchParams.get("error");

  if (error || !code) {
    return htmlResponse("Login Dibatalkan", `Error: ${error || "Kode otorisasi tidak ditemukan."}`, 400);
  }

  // 1. Tukar authorization code -> access_token di server
  const tokenRes = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: env.TIKTOK_CLIENT_KEY,
      client_secret: env.TIKTOK_CLIENT_SECRET,
      code,
      grant_type: "authorization_code",
      redirect_uri: `${url.origin}/callback`,
    }),
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    return htmlResponse("Gagal Login", "Gagal menukar token ke TikTok.", 400);
  }

  const { access_token, refresh_token, open_id } = tokenData;

  // 2. Cek apakah user sudah dicabut aksesnya di D1
  const existing = await env.DB.prepare("SELECT status FROM users WHERE open_id = ?")
    .bind(open_id)
    .first();

  if (existing && existing.status === "revoked") {
    return htmlResponse("Akses Ditolak", "Akses kamu ke aplikasi ini telah dicabut oleh admin.", 403);
  }

  // 3. Ambil profil dasar user TikTok
  let displayName = "";
  let avatarUrl = "";
  const userRes = await fetch(
    "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url",
    { headers: { Authorization: `Bearer ${access_token}` } }
  );
  if (userRes.ok) {
    const userJson = await userRes.json();
    displayName = userJson?.data?.user?.display_name || "";
    avatarUrl = userJson?.data?.user?.avatar_url || "";
  }

  // 4. Simpan atau perbarui data user di D1
  await env.DB.prepare(
    `INSERT INTO users (open_id, display_name, avatar_url, access_token, refresh_token, status, last_login_at)
     VALUES (?, ?, ?, ?, ?, 'active', datetime('now'))
     ON CONFLICT(open_id) DO UPDATE SET
       display_name = excluded.display_name,
       avatar_url = excluded.avatar_url,
       access_token = excluded.access_token,
       refresh_token = excluded.refresh_token,
       last_login_at = datetime('now')`
  )
    .bind(open_id, displayName, avatarUrl, access_token, refresh_token || "")
    .run();

  // 5. Redirect ke localhost PC user (default port 47821, atau dari prefix state "<port>:<nonce>")
  let port = DEFAULT_PORT;
  const match = state.match(/^(\d{4,5}):/);
  if (match) {
    const parsed = Number(match[1]);
    if (parsed >= 1024 && parsed <= 65535) {
      port = parsed;
    }
  }

  const localParams = new URLSearchParams({
    access_token,
    open_id,
    display_name: displayName,
    state,
  });

  return Response.redirect(`http://127.0.0.1:${port}/callback?${localParams.toString()}`, 302);
}

function htmlResponse(title, message, status = 200) {
  return new Response(
    `<!DOCTYPE html>
<html lang="id">
<head><meta charset="UTF-8"><title>${title}</title></head>
<body style="font-family:system-ui,sans-serif;text-align:center;padding:48px;background:#0f172a;color:#f8fafc;">
  <h2>${title}</h2>
  <p style="color:#94a3b8;">${message}</p>
</body>
</html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}
