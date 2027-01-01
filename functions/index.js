export async function onRequestGet() {
  return new Response(
    `<!DOCTYPE html>
<html lang="id">
<head><meta charset="UTF-8"><title>MLBB Rank Tracker - Auth Relay</title></head>
<body style="font-family:system-ui,sans-serif;text-align:center;padding:48px;background:#0f172a;color:#f8fafc;">
  <h2>MLBB Rank Tracker Auth Relay</h2>
  <p style="color:#94a3b8;">Endpoint aktif. Gunakan <code>/callback</code> sebagai Redirect URI TikTok.</p>
</body>
</html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}
