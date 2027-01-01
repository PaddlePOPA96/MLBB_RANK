export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (request.method === "GET" && pathname === "/overlay") {
      return new Response(OVERLAY_HTML, {
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    if (request.method === "GET" && pathname === "/callback") {
      return handleTikTokCallback(url, env);
    }

    if (request.method === "GET" && pathname === "/admin") {
      return new Response(ADMIN_HTML, {
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    if (request.method === "GET" && pathname === "/api/check") {
      const key = (url.searchParams.get("key") || "").trim();
      const device = (url.searchParams.get("device") || "").trim().slice(0, 64);

      if (!key) {
        return Response.json({ active: false, error: "key wajib diisi" }, { status: 400 });
      }

      const row = await env.DB.prepare(
        "SELECT key_code, label, status, device_id FROM access_keys WHERE key_code = ?"
      )
        .bind(key)
        .first();

      if (!row || row.status !== "active") {
        return Response.json({ active: false, error: "Key tidak valid atau sudah dinonaktifkan" }, { status: 403 });
      }

      if (row.device_id && device && row.device_id !== device) {
        return Response.json(
          { active: false, error: "Key sudah terikat di perangkat lain" },
          { status: 403 }
        );
      }

      await env.DB.prepare(
        "UPDATE access_keys SET last_seen_at = datetime('now'), device_id = COALESCE(NULLIF(device_id, ''), NULLIF(?, '')) WHERE key_code = ?"
      )
        .bind(device, key)
        .run();

      return Response.json({ active: true, label: row.label });
    }

    if (pathname.startsWith("/api/admin/")) {
      if (!env.ADMIN_SECRET || request.headers.get("Authorization") !== `Bearer ${env.ADMIN_SECRET}`) {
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

        if (body.reset_device) {
          const res = await env.DB.prepare("UPDATE access_keys SET device_id = NULL WHERE key_code = ?")
            .bind(keyCode)
            .run();
          if (!res.meta?.changes) {
            return Response.json({ error: "Key tidak ditemukan" }, { status: 404 });
          }
          return Response.json({ ok: true, key_code: keyCode, reset_device: true });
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

async function handleTikTokCallback(url, env) {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") || "";
  const error = url.searchParams.get("error");

  if (error || !code) {
    return htmlResponse("Login Dibatalkan", `Error: ${error || "Kode otorisasi tidak ditemukan."}`, 400);
  }

  let port = 47821;
  const match = state.match(/^(\d{4,5}):/);
  if (match) {
    const parsed = Number(match[1]);
    if (parsed >= 1024 && parsed <= 65535) {
      port = parsed;
    }
  }

  if (env.TIKTOK_CLIENT_KEY && env.TIKTOK_CLIENT_SECRET) {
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

    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      return htmlResponse("Gagal Login", "Gagal menukar token ke TikTok.", 400);
    }

    let displayName = "";
    try {
      const userRes = await fetch(
        "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url",
        { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
      );
      if (userRes.ok) {
        const userJson = await userRes.json();
        displayName = userJson?.data?.user?.display_name || "";
      }
    } catch {}

    const localParams = new URLSearchParams({
      access_token: tokenData.access_token,
      open_id: tokenData.open_id || "",
      display_name: displayName,
      state,
    });
    return Response.redirect(`http://127.0.0.1:${port}/callback?${localParams.toString()}`, 302);
  }

  const relayParams = new URLSearchParams({ code, state });
  return Response.redirect(`http://127.0.0.1:${port}/callback?${relayParams.toString()}`, 302);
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

const OVERLAY_HTML = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MLBB Rank Overlay</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { background: transparent !important; overflow: hidden; }
    .ml-ov-root {
      width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;
      padding: 10px; background: transparent;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    }
    .ml-ov-root .wrap { display: flex; flex-direction: column; align-items: center; gap: 7px; position: relative; }
    .ml-ov-root .badge {
      --glow: rgba(245, 185, 66, 0.45); --accent: #facc15; --border: rgba(255, 255, 255, 0.16);
      position: relative; display: inline-flex; align-items: center; gap: 14px; color: #ffffff; transition: all 0.25s ease;
    }
    .ml-ov-root .badge.tier-warrior     { --glow: rgba(180, 130, 90, 0.48);  --accent: #e0a97a; }
    .ml-ov-root .badge.tier-elite       { --glow: rgba(148, 163, 184, 0.48); --accent: #cbd5e1; }
    .ml-ov-root .badge.tier-master      { --glow: rgba(234, 179, 8, 0.48);   --accent: #facc15; }
    .ml-ov-root .badge.tier-grandmaster { --glow: rgba(56, 189, 248, 0.5);   --accent: #7dd3fc; }
    .ml-ov-root .badge.tier-epic        { --glow: rgba(52, 211, 153, 0.5);   --accent: #6ee7b7; }
    .ml-ov-root .badge.tier-legend      { --glow: rgba(251, 191, 36, 0.56);  --accent: #fde047; --border: rgba(251, 191, 36, 0.42); }
    .ml-ov-root .badge.tier-mythic      { --glow: rgba(192, 132, 252, 0.58); --accent: #e9d5ff; --border: rgba(192, 132, 252, 0.45); }
    .ml-ov-root .badge.tier-honor       { --glow: rgba(96, 165, 250, 0.62);  --accent: #93c5fd; --border: rgba(96, 165, 250, 0.48); }
    .ml-ov-root .badge.tier-glory       { --glow: rgba(251, 113, 133, 0.62); --accent: #fda4af; --border: rgba(251, 146, 60, 0.52); }
    .ml-ov-root .badge.tier-immortal    { --glow: rgba(244, 114, 182, 0.66); --accent: #fde68a; --border: rgba(244, 114, 182, 0.55); }
    .ml-ov-root .icon-wrap { width: 80px; height: 80px; display: grid; place-items: center; flex-shrink: 0; position: relative; z-index: 1; }
    .ml-ov-root .icon-wrap img { width: 80px; height: 80px; object-fit: contain; }
    .ml-ov-root .info { display: flex; flex-direction: column; gap: 2px; position: relative; z-index: 1; }
    .ml-ov-root .rank-name { font-size: 1.3rem; font-weight: 800; letter-spacing: -0.02em; line-height: 1.1; white-space: nowrap; }
    .ml-ov-root .stars-row { display: inline-flex; align-items: center; gap: 8px; }
    .ml-ov-root .stars { display: inline-flex; align-items: center; gap: 6px; font-size: 1.36rem; font-weight: 800; line-height: 1.1; color: var(--accent); font-variant-numeric: tabular-nums; }
    .ml-ov-root .star-svg { width: 21px; height: 21px; fill: #facc15; flex-shrink: 0; }
    .ml-ov-root .star-pixel { display: none; width: 20px; height: 20px; flex-shrink: 0; }
    .ml-ov-root .streak-tag { padding: 2px 8px; border-radius: 999px; font-size: 0.7rem; font-weight: 800; letter-spacing: 0.04em; font-variant-numeric: tabular-nums; }
    .ml-ov-root .streak-tag.win { background: rgba(34, 197, 94, 0.22); color: #86efac; border: 1px solid rgba(34, 197, 94, 0.45); }
    .ml-ov-root .streak-tag.lose { background: rgba(239, 68, 68, 0.22); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.45); }
    .ml-ov-root .divider { width: 1px; height: 42px; background: rgba(255, 255, 255, 0.16); flex-shrink: 0; position: relative; z-index: 1; }
    .ml-ov-root .wl-box { display: flex; align-items: center; gap: 12px; padding-right: 4px; font-variant-numeric: tabular-nums; position: relative; z-index: 1; }
    .ml-ov-root .wl-item { display: flex; flex-direction: column; align-items: center; min-width: 28px; line-height: 1.05; }
    .ml-ov-root .wl-lbl { font-size: 0.66rem; font-weight: 800; letter-spacing: 0.08em; opacity: 0.85; }
    .ml-ov-root .wl-val { font-size: 1.32rem; font-weight: 800; margin-top: 2px; }
    .ml-ov-root .wl-item.win .wl-lbl, .ml-ov-root .wl-item.win .wl-val { color: #4ade80; }
    .ml-ov-root .wl-item.lose .wl-lbl, .ml-ov-root .wl-item.lose .wl-val { color: #f87171; }
    .ml-ov-root .goal-pill { width: 100%; min-width: 240px; padding: 5px 12px; display: flex; align-items: center; gap: 10px; color: #eef2ff; font-size: 0.72rem; font-weight: 700; font-variant-numeric: tabular-nums; }
    .ml-ov-root .goal-track { flex: 1; height: 6px; overflow: hidden; }
    .ml-ov-root .goal-fill { height: 100%; transition: width 0.3s ease; }
    .ml-ov-root .ornament { display: none; }

    @keyframes ml-ov-pop { 0% { transform: scale(1); } 40% { transform: scale(1.06); } 100% { transform: scale(1); } }
    .ml-ov-root .pop { animation: ml-ov-pop 0.38s cubic-bezier(0.22, 1, 0.36, 1); }
    .ml-ov-root .icon-wrap.is-burning img { animation: ml-ov-burn-dissolve 1.15s cubic-bezier(0.22, 1, 0.36, 1); }
    .ml-ov-root .ov-burn-fx { position: absolute; inset: 0; pointer-events: none; z-index: 4; display: none; }
    .ml-ov-root .icon-wrap.is-burning .ov-burn-fx { display: block; }
    .ml-ov-root .ov-ember { position: absolute; bottom: 6px; width: 6px; height: 6px; border-radius: 999px; background: radial-gradient(circle, #fef08a 0%, #f97316 65%, #dc2626 100%); box-shadow: 0 0 8px #fb923c; animation: ml-ov-ember-rise 1s ease-out forwards; }
    .ml-ov-root.theme-pixel .ov-ember { border-radius: 0; }
    .ml-ov-root .ov-ember.e1 { left: 15%; animation-delay: 0.04s; }
    .ml-ov-root .ov-ember.e2 { left: 34%; animation-delay: 0.14s; width: 8px; height: 8px; }
    .ml-ov-root .ov-ember.e3 { left: 52%; animation-delay: 0.08s; }
    .ml-ov-root .ov-ember.e4 { left: 70%; animation-delay: 0.18s; width: 7px; height: 7px; }
    .ml-ov-root .ov-ember.e5 { left: 85%; animation-delay: 0.1s; }
    @keyframes ml-ov-burn-dissolve {
      0% { transform: scale(1); filter: brightness(1) drop-shadow(0 0 0 transparent); opacity: 1; }
      25% { transform: scale(1.1); filter: brightness(2.2) saturate(2) drop-shadow(0 0 16px #f97316); opacity: 0.85; }
      48% { transform: scale(1.18); filter: brightness(3) blur(5px) drop-shadow(0 0 22px #ef4444); opacity: 0; }
      58% { transform: scale(0.82); filter: brightness(2.4) blur(5px) drop-shadow(0 0 20px #fbbf24); opacity: 0; }
      80% { transform: scale(1.06); filter: brightness(1.4) blur(0px) drop-shadow(0 0 14px #f97316); opacity: 1; }
      100% { transform: scale(1); filter: none; opacity: 1; }
    }
    @keyframes ml-ov-ember-rise { 0% { transform: translateY(0) scale(1); opacity: 1; } 100% { transform: translateY(-88px) scale(0.2); opacity: 0; } }
    .ml-ov-root .stars.is-gain { animation: ml-ov-star-pop 0.65s cubic-bezier(0.22, 1, 0.36, 1); }
    .ml-ov-root .stars.is-gain .star-svg, .ml-ov-root .stars.is-gain .star-pixel { animation: ml-ov-star-spin 0.65s cubic-bezier(0.22, 1, 0.36, 1); }
    .ml-ov-root .stars.is-loss { animation: ml-ov-star-shake 0.5s ease; }
    .ml-ov-root .ov-star-delta { font-size: 0.72rem; font-weight: 900; padding: 2px 7px; border-radius: 999px; line-height: 1.1; animation: ml-ov-delta-float 0.9s ease-out forwards; }
    .ml-ov-root.theme-pixel .ov-star-delta { border-radius: 0; }
    .ml-ov-root .ov-star-delta.pos { background: rgba(34, 197, 94, 0.28); color: #86efac; border: 1px solid rgba(34, 197, 94, 0.55); }
    .ml-ov-root .ov-star-delta.neg { background: rgba(239, 68, 68, 0.28); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.55); }
    @keyframes ml-ov-star-pop { 0% { transform: scale(1); } 35% { transform: scale(1.22); } 100% { transform: scale(1); } }
    @keyframes ml-ov-star-spin { 0% { transform: scale(1) rotate(0deg); } 45% { transform: scale(1.35) rotate(22deg); } 100% { transform: scale(1) rotate(0deg); } }
    @keyframes ml-ov-star-shake { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-5px); } 45% { transform: translateX(5px); } 70% { transform: translateX(-3px); } }
    @keyframes ml-ov-delta-float { 0% { opacity: 0; transform: translateY(6px) scale(0.85); } 25% { opacity: 1; transform: translateY(0) scale(1); } 100% { opacity: 0; transform: translateY(-12px) scale(0.95); } }

    /* THEME 1: ESPORTS */
    .ml-ov-root.theme-esports .badge { padding: 10px 22px 10px 12px; border-radius: 999px; background: linear-gradient(135deg, rgba(14, 19, 30, 0.9), rgba(22, 30, 48, 0.82)); border: 1.5px solid var(--border); box-shadow: 0 10px 28px rgba(0, 0, 0, 0.48), 0 0 24px var(--glow), inset 0 1px 0 rgba(255, 255, 255, 0.14); backdrop-filter: blur(12px); animation: ov-esports-border 3.4s ease-in-out infinite; }
    .ml-ov-root.theme-esports .badge.is-burning { animation: ov-esports-burn 1.1s ease-out; }
    @keyframes ov-esports-border { 0%, 100% { box-shadow: 0 10px 28px rgba(0, 0, 0, 0.48), 0 0 18px var(--glow), inset 0 1px 0 rgba(255, 255, 255, 0.14); } 50% { box-shadow: 0 10px 30px rgba(0, 0, 0, 0.52), 0 0 34px var(--glow), inset 0 1px 0 rgba(255, 255, 255, 0.28); } }
    @keyframes ov-esports-burn { 0%, 100% { border-color: var(--border); } 45% { border-color: #fbbf24; box-shadow: 0 0 36px rgba(249, 115, 22, 0.78), inset 0 0 18px rgba(251, 191, 36, 0.35); } }
    .ml-ov-root.theme-esports .icon-wrap { filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.5)); }
    .ml-ov-root.theme-esports .rank-name, .ml-ov-root.theme-esports .stars, .ml-ov-root.theme-esports .wl-val { text-shadow: 0 2px 10px rgba(0, 0, 0, 0.65); }
    .ml-ov-root.theme-esports .star-svg { filter: drop-shadow(0 0 6px rgba(250, 204, 21, 0.72)); }
    .ml-ov-root.theme-esports .goal-pill { border-radius: 999px; background: rgba(14, 19, 30, 0.86); border: 1px solid rgba(255, 255, 255, 0.14); box-shadow: 0 6px 18px rgba(0, 0, 0, 0.38); }
    .ml-ov-root.theme-esports .goal-track { border-radius: 999px; background: rgba(255, 255, 255, 0.14); }
    .ml-ov-root.theme-esports .goal-fill { border-radius: 999px; background: linear-gradient(90deg, #facc15, #fb923c); }

    /* THEME 2: PIXEL */
    .ml-ov-root.theme-pixel { font-family: ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace; }
    .ml-ov-root.theme-pixel .badge { padding: 10px 18px 10px 10px; border-radius: 0; background: repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 2px, transparent 2px, transparent 4px), #161b33; border: 2px solid #f2c94c; outline: 3px solid #0b0d1b; box-shadow: inset 0 2px 0 #ffe999, inset 2px 0 0 #ffe999, inset 0 -2px 0 #8a6412, inset -2px 0 0 #8a6412, 0 0 0 5px #2e3866, 0 0 0 7px #0b0d1b; gap: 12px; animation: ov-pixel-border 1.6s steps(2, end) infinite; }
    .ml-ov-root.theme-pixel .badge.is-burning { animation: ov-pixel-burn 0.9s steps(4, end); }
    @keyframes ov-pixel-border { 0%, 100% { border-color: #f2c94c; } 50% { border-color: #ffe999; } }
    @keyframes ov-pixel-burn { 0%, 100% { border-color: #f2c94c; } 25% { border-color: #ff6b6b; } 50% { border-color: #ffd84d; } 75% { border-color: #5ef27c; } }
    .ml-ov-root.theme-pixel .icon-wrap { width: 68px; height: 68px; background: #0e1224; border: 2px solid #495796; box-shadow: inset 0 2px 0 #070914, inset 0 -2px 0 #26305a; padding: 4px; }
    .ml-ov-root.theme-pixel .icon-wrap img { width: 56px; height: 56px; image-rendering: pixelated; }
    .ml-ov-root.theme-pixel .rank-name { font-size: 1.08rem; font-weight: 900; text-transform: uppercase; letter-spacing: 0.06em; color: #fff6d6; text-shadow: 2px 2px 0 #090b16; }
    .ml-ov-root.theme-pixel .stars { font-size: 1.24rem; font-weight: 900; color: #ffd84d; text-shadow: 2px 2px 0 #090b16; letter-spacing: 0.04em; }
    .ml-ov-root.theme-pixel .star-svg { display: none; }
    .ml-ov-root.theme-pixel .star-pixel { display: block; }
    .ml-ov-root.theme-pixel .streak-tag { border-radius: 0; border-width: 2px; font-size: 0.68rem; text-shadow: 1px 1px 0 #090b16; }
    .ml-ov-root.theme-pixel .divider { width: 2px; height: 40px; background: #495796; }
    .ml-ov-root.theme-pixel .wl-lbl { font-size: 0.64rem; color: #9fb0f5; }
    .ml-ov-root.theme-pixel .wl-val { font-size: 1.22rem; text-shadow: 2px 2px 0 #090b16; }
    .ml-ov-root.theme-pixel .wl-item.win .wl-val { color: #5ef27c; }
    .ml-ov-root.theme-pixel .wl-item.lose .wl-val { color: #ff6b6b; }
    .ml-ov-root.theme-pixel .goal-pill { margin-top: 4px; border-radius: 0; background: #161b33; border: 2px solid #f2c94c; box-shadow: inset 0 -2px 0 #8a6412, 0 0 0 2px #0b0d1b; text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.66rem; }
    .ml-ov-root.theme-pixel .goal-track { height: 10px; background: #0a0d1d; border: 2px solid #495796; border-radius: 0; }
    .ml-ov-root.theme-pixel .goal-fill { background: repeating-linear-gradient(90deg, #5ef27c 0px, #5ef27c 8px, #229e3f 8px, #229e3f 10px); border-radius: 0; }

    /* THEME 3: MINIMAL */
    .ml-ov-root.theme-minimal .badge { padding: 6px 14px 6px 4px; background: transparent; border: 0; box-shadow: none; gap: 12px; border-bottom: 1.5px solid rgba(255,255,255,0.28); animation: ov-minimal-border 3.6s ease-in-out infinite; }
    .ml-ov-root.theme-minimal .badge.is-burning { animation: ov-minimal-burn 1.05s ease-out; }
    @keyframes ov-minimal-border { 0%, 100% { border-bottom-color: rgba(255,255,255,0.24); } 50% { border-bottom-color: rgba(255,255,255,0.68); } }
    @keyframes ov-minimal-burn { 0%, 100% { border-bottom-color: rgba(255,255,255,0.28); } 45% { border-bottom-color: #fbbf24; filter: drop-shadow(0 4px 12px rgba(249,115,22,0.55)); } }
    .ml-ov-root.theme-minimal .icon-wrap { width: 74px; height: 74px; filter: drop-shadow(0 4px 14px rgba(0,0,0,0.65)); }
    .ml-ov-root.theme-minimal .icon-wrap img { width: 74px; height: 74px; }
    .ml-ov-root.theme-minimal .rank-name { font-size: 1.05rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; color: rgba(255,255,255,0.95); text-shadow: 0 2px 10px rgba(0,0,0,0.85); }
    .ml-ov-root.theme-minimal .stars { font-size: 1.6rem; font-weight: 300; color: #ffffff; text-shadow: 0 2px 12px rgba(0,0,0,0.85); letter-spacing: -0.02em; }
    .ml-ov-root.theme-minimal .star-svg { width: 17px; height: 17px; fill: var(--accent); opacity: 0.95; filter: drop-shadow(0 2px 6px rgba(0,0,0,0.7)); }
    .ml-ov-root.theme-minimal .divider { height: 30px; background: rgba(255,255,255,0.26); }
    .ml-ov-root.theme-minimal .wl-item { flex-direction: row; gap: 4px; align-items: baseline; min-width: auto; }
    .ml-ov-root.theme-minimal .wl-box { gap: 10px; }
    .ml-ov-root.theme-minimal .wl-lbl { font-size: 0.72rem; letter-spacing: 0.04em; text-shadow: 0 2px 8px rgba(0,0,0,0.85); }
    .ml-ov-root.theme-minimal .wl-val { font-size: 1.18rem; font-weight: 600; margin-top: 0; text-shadow: 0 2px 10px rgba(0,0,0,0.85); }
    .ml-ov-root.theme-minimal .streak-tag { background: rgba(0,0,0,0.45); }
    .ml-ov-root.theme-minimal .goal-pill { background: transparent; padding: 2px 4px; text-shadow: 0 2px 8px rgba(0,0,0,0.9); font-size: 0.7rem; letter-spacing: 0.06em; text-transform: uppercase; font-weight: 600; }
    .ml-ov-root.theme-minimal .goal-track { height: 2px; background: rgba(255,255,255,0.28); }
    .ml-ov-root.theme-minimal .goal-fill { background: #ffffff; }

    /* THEME 4: CYBER */
    .ml-ov-root.theme-cyber .badge { padding: 10px 26px 10px 14px; background: linear-gradient(125deg, rgba(6,18,28,0.92), rgba(10,26,40,0.84)); clip-path: polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px); box-shadow: inset 0 0 26px rgba(34,211,238,0.14); }
    .ml-ov-root.theme-cyber .badge::before { content: ""; position: absolute; inset: 0; padding: 1.5px; background: linear-gradient(135deg, #22d3ee, rgba(34,211,238,0.2) 45%, #a855f7 85%, #22d3ee); -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0); -webkit-mask-composite: xor; mask-composite: exclude; clip-path: polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px); pointer-events: none; animation: ov-cyber-border 3s ease-in-out infinite; }
    .ml-ov-root.theme-cyber .badge::after { content: ""; position: absolute; top: 0; left: 18px; width: 42px; height: 2px; background: #22d3ee; box-shadow: 0 0 10px #22d3ee; pointer-events: none; animation: ov-cyber-scan 3.2s ease-in-out infinite; }
    .ml-ov-root.theme-cyber .badge.is-burning::before { background: linear-gradient(135deg, #fbbf24, #f97316 50%, #ef4444); }
    @keyframes ov-cyber-border { 0%, 100% { opacity: 0.78; } 50% { opacity: 1; filter: drop-shadow(0 0 8px rgba(34,211,238,0.75)); } }
    @keyframes ov-cyber-scan { 0%, 100% { transform: translateX(0); opacity: 0.85; } 50% { transform: translateX(130px); opacity: 1; } }
    .ml-ov-root.theme-cyber .wrap { filter: drop-shadow(0 8px 22px rgba(0,0,0,0.6)) drop-shadow(0 0 12px rgba(34,211,238,0.28)); }
    .ml-ov-root.theme-cyber .icon-wrap { width: 74px; height: 74px; background: radial-gradient(circle, rgba(34,211,238,0.16), transparent 72%); filter: drop-shadow(0 0 10px rgba(34,211,238,0.45)); }
    .ml-ov-root.theme-cyber .rank-name { font-size: 1.2rem; text-transform: uppercase; letter-spacing: 0.08em; color: #e0f9ff; text-shadow: 0 0 10px rgba(34,211,238,0.55); }
    .ml-ov-root.theme-cyber .stars { font-size: 1.32rem; color: #67e8f9; text-shadow: 0 0 12px rgba(34,211,238,0.65); letter-spacing: 0.04em; }
    .ml-ov-root.theme-cyber .star-svg { fill: #22d3ee; filter: drop-shadow(0 0 6px #22d3ee); }
    .ml-ov-root.theme-cyber .divider { width: 1px; height: 42px; background: linear-gradient(180deg, transparent, #22d3ee, transparent); }
    .ml-ov-root.theme-cyber .wl-lbl { color: rgba(165,243,252,0.72); letter-spacing: 0.12em; }
    .ml-ov-root.theme-cyber .wl-item.win .wl-val { color: #34d399; text-shadow: 0 0 10px rgba(52,211,153,0.55); }
    .ml-ov-root.theme-cyber .wl-item.lose .wl-val { color: #fb7185; text-shadow: 0 0 10px rgba(251,113,133,0.55); }
    .ml-ov-root.theme-cyber .streak-tag { border-radius: 3px; }
    .ml-ov-root.theme-cyber .goal-pill { background: rgba(6,18,28,0.9); border-left: 2px solid #22d3ee; border-right: 2px solid #a855f7; clip-path: polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%); padding: 5px 16px; text-transform: uppercase; letter-spacing: 0.06em; color: #cffafe; }
    .ml-ov-root.theme-cyber .goal-track { height: 5px; background: rgba(34,211,238,0.16); transform: skewX(-20deg); }
    .ml-ov-root.theme-cyber .goal-fill { background: linear-gradient(90deg, #22d3ee, #a855f7); box-shadow: 0 0 8px #22d3ee; }

    /* THEME 5: ROYAL */
    .ml-ov-root.theme-royal .badge { padding: 11px 26px 11px 16px; border-radius: 10px; background: radial-gradient(circle at 46px 50%, rgba(245,197,99,0.24), transparent 58%), linear-gradient(180deg, #1b1730 0%, #100e20 100%); border: 1.5px solid #d4a64a; box-shadow: 0 10px 26px rgba(0,0,0,0.58), inset 0 1px 0 rgba(255,232,168,0.5), inset 0 0 0 3px rgba(212,166,74,0.18), 0 0 22px rgba(212,166,74,0.28); animation: ov-royal-border 3.6s ease-in-out infinite; }
    .ml-ov-root.theme-royal .badge.is-burning { animation: ov-royal-burn 1.1s ease-out; }
    .ml-ov-root.theme-royal .ornament { display: block; position: absolute; width: 9px; height: 9px; background: linear-gradient(135deg, #ffe7a3, #c9922b); transform: rotate(45deg); box-shadow: 0 0 6px rgba(245,197,99,0.65); animation: ov-royal-ornament 3.6s ease-in-out infinite; }
    @keyframes ov-royal-border { 0%, 100% { border-color: #d4a64a; box-shadow: 0 10px 26px rgba(0,0,0,0.58), inset 0 1px 0 rgba(255,232,168,0.45), inset 0 0 0 3px rgba(212,166,74,0.18), 0 0 18px rgba(212,166,74,0.24); } 50% { border-color: #ffe7a3; box-shadow: 0 10px 28px rgba(0,0,0,0.62), inset 0 1px 0 rgba(255,244,210,0.75), inset 0 0 0 3px rgba(245,197,99,0.34), 0 0 30px rgba(245,197,99,0.45); } }
    @keyframes ov-royal-burn { 0%, 100% { border-color: #d4a64a; } 45% { border-color: #f97316; box-shadow: 0 0 34px rgba(249,115,22,0.75), inset 0 0 18px rgba(251,191,36,0.4); } }
    @keyframes ov-royal-ornament { 0%, 100% { transform: rotate(45deg) scale(1); } 50% { transform: rotate(225deg) scale(1.18); } }
    .ml-ov-root.theme-royal .ornament.tl { top: -5px; left: 16px; }
    .ml-ov-root.theme-royal .ornament.br { bottom: -5px; right: 16px; }
    .ml-ov-root.theme-royal .icon-wrap { filter: drop-shadow(0 0 12px rgba(245,197,99,0.45)); }
    .ml-ov-root.theme-royal .rank-name { font-family: Georgia, "Times New Roman", serif; font-size: 1.32rem; font-weight: 700; letter-spacing: 0.03em; background: linear-gradient(180deg, #fff4d2 0%, #e4b653 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; filter: drop-shadow(0 2px 6px rgba(0,0,0,0.7)); }
    .ml-ov-root.theme-royal .stars { font-size: 1.32rem; color: #fde68a; text-shadow: 0 2px 8px rgba(0,0,0,0.8); }
    .ml-ov-root.theme-royal .star-svg { fill: #f5c563; filter: drop-shadow(0 0 6px rgba(245,197,99,0.75)); }
    .ml-ov-root.theme-royal .divider { width: 1px; height: 44px; background: linear-gradient(180deg, transparent, rgba(212,166,74,0.75), transparent); }
    .ml-ov-root.theme-royal .wl-lbl { font-family: Georgia, "Times New Roman", serif; color: #d6b66f; letter-spacing: 0.1em; }
    .ml-ov-root.theme-royal .wl-val { text-shadow: 0 2px 8px rgba(0,0,0,0.8); }
    .ml-ov-root.theme-royal .wl-item.win .wl-val { color: #7ee7a6; }
    .ml-ov-root.theme-royal .wl-item.lose .wl-val { color: #f69696; }
    .ml-ov-root.theme-royal .streak-tag { border-radius: 6px; }
    .ml-ov-root.theme-royal .goal-pill { border-radius: 8px; background: linear-gradient(180deg, #1b1730 0%, #100e20 100%); border: 1px solid rgba(212,166,74,0.65); box-shadow: 0 6px 16px rgba(0,0,0,0.45); font-family: Georgia, "Times New Roman", serif; color: #f8e5b0; letter-spacing: 0.04em; }
    .ml-ov-root.theme-royal .goal-track { height: 6px; border-radius: 999px; background: rgba(255,255,255,0.1); border: 1px solid rgba(212,166,74,0.35); }
    .ml-ov-root.theme-royal .goal-fill { border-radius: 999px; background: linear-gradient(90deg, #c9922b, #ffe7a3, #d4a64a); }
  </style>
</head>
<body>
  <div id="root" class="ml-ov-root theme-esports">
    <div class="wrap">
      <div class="badge tier-mythic" id="badge">
        <span class="ornament tl" aria-hidden="true"></span>
        <span class="ornament br" aria-hidden="true"></span>
        <div class="icon-wrap" id="iconWrap">
          <img id="icon" alt="" style="display:none;" />
          <div class="ov-burn-fx" aria-hidden="true">
            <span class="ov-ember e1"></span>
            <span class="ov-ember e2"></span>
            <span class="ov-ember e3"></span>
            <span class="ov-ember e4"></span>
            <span class="ov-ember e5"></span>
          </div>
        </div>
        <div class="info">
          <div class="rank-name" id="rankName">Menghubungkan...</div>
          <div class="stars-row">
            <div class="stars" id="starsWrap">
              <svg class="star-svg" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2.2l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.09l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.2z" />
              </svg>
              <svg class="star-pixel" viewBox="0 0 11 11" shape-rendering="crispEdges" aria-hidden="true">
                <rect x="5" y="0" width="1" height="2" fill="#ffe999" />
                <rect x="4" y="2" width="3" height="2" fill="#ffd84d" />
                <rect x="0" y="4" width="11" height="1" fill="#ffd84d" />
                <rect x="1" y="5" width="9" height="1" fill="#ffd84d" />
                <rect x="2" y="6" width="7" height="1" fill="#f2b824" />
                <rect x="3" y="7" width="5" height="1" fill="#f2b824" />
                <rect x="2" y="8" width="2" height="1" fill="#e09a12" />
                <rect x="7" y="8" width="2" height="1" fill="#e09a12" />
                <rect x="1" y="9" width="2" height="1" fill="#c97e0a" />
                <rect x="8" y="9" width="2" height="1" fill="#c97e0a" />
              </svg>
              <span id="stars">0</span>
              <span id="starDelta" class="ov-star-delta" style="display:none;"></span>
            </div>
            <span id="streak" class="streak-tag" style="display:none;"></span>
          </div>
        </div>
        <div class="divider" id="wlDiv" style="display:none;"></div>
        <div class="wl-box" id="wlBox" style="display:none;">
          <div class="wl-item win"><span class="wl-lbl">W</span><span class="wl-val" id="wins">0</span></div>
          <div class="wl-item lose"><span class="wl-lbl">L</span><span class="wl-val" id="losses">0</span></div>
        </div>
      </div>
      <div class="goal-pill" id="goalPill" style="display:none;">
        <span id="goalLabel">Road to Glory</span>
        <div class="goal-track"><div class="goal-fill" id="goalFill" style="width:0%"></div></div>
        <span id="goalText">0/50★</span>
      </div>
    </div>
  </div>
  <script>
    const qs = new URLSearchParams(location.search);
    const p = Number(qs.get('port')) || 47821;
    const lockedTheme = qs.get('theme');
    const VALID_THEMES = new Set(['esports', 'pixel', 'minimal', 'cyber', 'royal']);
    const BASE = 'http://127.0.0.1:' + p;

    let prevState = { id: null, stars: null, key: '' };
    let popTimer = null;
    let burnTimer = null;
    let starTimer = null;

    function triggerAnim(el, cls, timerRef, ms, setter) {
      el.classList.remove(cls);
      void el.offsetWidth;
      el.classList.add(cls);
      if (timerRef) clearTimeout(timerRef);
      setter(setTimeout(() => el.classList.remove(cls), ms));
    }

    function render(state) {
      if (!state) return;
      const theme = lockedTheme && VALID_THEMES.has(lockedTheme)
        ? lockedTheme
        : (VALID_THEMES.has(state.theme) ? state.theme : 'esports');
      document.getElementById('root').className = 'ml-ov-root theme-' + theme;

      const r = state.rank || { id: 'mythic', name: 'Mythic', stars: 0, icon: '/icons/mythic.png', tierClass: 'mythic' };
      const badgeEl = document.getElementById('badge');
      const iconWrapEl = document.getElementById('iconWrap');
      const starsWrapEl = document.getElementById('starsWrap');
      const starDeltaEl = document.getElementById('starDelta');

      const isBurning = badgeEl.classList.contains('is-burning');
      const isPop = badgeEl.classList.contains('pop');
      badgeEl.className = 'badge tier-' + (r.tierClass || 'mythic') + (isPop ? ' pop' : '') + (isBurning ? ' is-burning' : '');

      const nextKey = (r.id || '') + '|' + (r.stars ?? 0) + '|' + (state.wins ?? 0) + '|' + (state.losses ?? 0);
      if (prevState.key && prevState.key !== nextKey) {
        triggerAnim(badgeEl, 'pop', popTimer, 400, (t) => { popTimer = t; });
      }
      if (prevState.id != null && r.id != null && prevState.id !== r.id) {
        triggerAnim(badgeEl, 'is-burning', burnTimer, 1150, (t) => { burnTimer = t; });
        iconWrapEl.classList.remove('is-burning');
        void iconWrapEl.offsetWidth;
        iconWrapEl.classList.add('is-burning');
        setTimeout(() => iconWrapEl.classList.remove('is-burning'), 1150);
      }
      if (typeof prevState.stars === 'number' && typeof r.stars === 'number' && prevState.stars !== r.stars) {
        const delta = r.stars - prevState.stars;
        starsWrapEl.classList.remove('is-gain', 'is-loss');
        void starsWrapEl.offsetWidth;
        starsWrapEl.classList.add(delta > 0 ? 'is-gain' : 'is-loss');
        starDeltaEl.textContent = delta > 0 ? '+' + delta + '★' : delta + '★';
        starDeltaEl.className = 'ov-star-delta ' + (delta > 0 ? 'pos' : 'neg');
        starDeltaEl.style.display = 'inline-block';
        if (starTimer) clearTimeout(starTimer);
        starTimer = setTimeout(() => {
          starsWrapEl.classList.remove('is-gain', 'is-loss');
          starDeltaEl.style.display = 'none';
        }, 950);
      }
      prevState = { id: r.id, stars: r.stars, key: nextKey };

      const iconEl = document.getElementById('icon');
      if (r.icon) {
        iconEl.src = r.icon.startsWith('http') ? r.icon : BASE + r.icon;
        iconEl.style.display = 'block';
      }
      document.getElementById('rankName').textContent = r.name || 'Mythic';
      document.getElementById('stars').textContent = String(r.stars ?? 0);

      const st = state.streak || 0;
      const streakEl = document.getElementById('streak');
      if (state.showStreak && st !== 0) {
        streakEl.style.display = 'inline-block';
        streakEl.className = 'streak-tag ' + (st > 0 ? 'win' : 'lose');
        streakEl.textContent = st > 0 ? st + 'W' : Math.abs(st) + 'L';
      } else {
        streakEl.style.display = 'none';
      }

      const showWL = state.showWL !== false;
      document.getElementById('wlDiv').style.display = showWL ? 'block' : 'none';
      document.getElementById('wlBox').style.display = showWL ? 'flex' : 'none';
      document.getElementById('wins').textContent = state.wins ?? 0;
      document.getElementById('losses').textContent = state.losses ?? 0;

      const goalEl = document.getElementById('goalPill');
      if (state.showGoal) {
        goalEl.style.display = 'flex';
        document.getElementById('goalLabel').textContent = state.goalLabel || 'Road to Glory';
        document.getElementById('goalFill').style.width = (state.goalPct ?? 0) + '%';
        const g = state.goalRank;
        document.getElementById('goalText').textContent = g ? (g.name + ' ★' + g.stars) : ((state.goalCurrent ?? 0) + '/' + (state.goalStars ?? 50) + '★');
      } else {
        goalEl.style.display = 'none';
      }
    }

    async function poll() {
      try {
        const res = await fetch(BASE + '/api/state');
        if (res.ok) render(await res.json());
      } catch {}
    }

    let es = null;
    function connect() {
      try {
        es = new EventSource(BASE + '/api/events');
        es.onmessage = (e) => { try { render(JSON.parse(e.data)); } catch {} };
        es.onerror = () => { es.close(); setTimeout(connect, 2500); };
      } catch {
        setTimeout(connect, 2500);
      }
    }
    poll();
    connect();
  </script>
</body>
</html>`;

const ADMIN_HTML = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Admin Access Control</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0b1220; color: #e2e8f0; padding: 24px; }
    .wrap { max-width: 980px; margin: 0 auto; }
    .card { background: #111a2e; border: 1px solid #24324d; border-radius: 12px; padding: 20px; margin-bottom: 16px; }
    h1 { font-size: 20px; margin: 0 0 12px; }
    h2 { font-size: 16px; margin: 0 0 12px; color: #cbd5e1; }
    .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    input { background: #0b1220; border: 1px solid #334155; color: #f8fafc; padding: 9px 12px; border-radius: 8px; font-size: 14px; }
    button { border: 0; border-radius: 8px; padding: 9px 14px; font-size: 13px; font-weight: 600; cursor: pointer; background: #2563eb; color: #fff; }
    button.sec { background: #334155; }
    button.danger { background: #dc2626; }
    button.ok { background: #16a34a; }
    button:disabled { opacity: 0.6; cursor: not-allowed; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #1e293b; }
    th { color: #94a3b8; font-weight: 600; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 600; }
    .badge.active { background: #14532d; color: #86efac; }
    .badge.revoked { background: #7f1d1d; color: #fca5a5; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .muted { color: #94a3b8; font-size: 13px; }
    .err { color: #f87171; font-size: 13px; margin-top: 8px; }
    .hidden { display: none; }
  </style>
</head>
<body>
  <div class="wrap">
    <div id="loginBox" class="card" style="max-width:420px;margin:60px auto;">
      <h1>Admin Access Control</h1>
      <p class="muted">Masukkan Admin Secret untuk mengelola user.</p>
      <div class="row">
        <input id="secretInput" type="password" placeholder="ADMIN_SECRET" style="flex:1;" />
        <button id="loginBtn">Masuk</button>
      </div>
      <div id="loginErr" class="err"></div>
    </div>

    <div id="appBox" class="hidden">
      <div class="card">
        <div class="row" style="justify-content:space-between;">
          <h1 style="margin:0;">MLBB Access Control</h1>
          <div class="row">
            <button id="refreshBtn" class="sec">Refresh</button>
            <button id="logoutBtn" class="sec">Keluar</button>
          </div>
        </div>
      </div>

      <div class="card">
        <h2>Buat Key Baru</h2>
        <div class="row">
          <input id="labelInput" type="text" placeholder="Nama user (misal: Budi)" style="flex:1;min-width:200px;" />
          <input id="customKeyInput" type="text" placeholder="Key custom (opsional)" style="min-width:180px;" />
          <button id="createBtn">Buat Key</button>
        </div>
        <div id="createMsg" class="muted" style="margin-top:8px;"></div>
      </div>

      <div class="card" style="overflow-x:auto;">
        <h2>Daftar User (<span id="userCount">0</span>)</h2>
        <table>
          <thead>
            <tr>
              <th>Nama</th>
              <th>Key</th>
              <th>Status</th>
              <th>Device</th>
              <th>Terakhir Aktif</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody id="usersBody"></tbody>
        </table>
      </div>
    </div>
  </div>
  <script>
    const loginBox = document.getElementById('loginBox');
    const appBox = document.getElementById('appBox');
    const secretInput = document.getElementById('secretInput');
    const loginErr = document.getElementById('loginErr');
    const usersBody = document.getElementById('usersBody');
    const userCount = document.getElementById('userCount');
    const createMsg = document.getElementById('createMsg');

    function getSecret() { return sessionStorage.getItem('mlbb_admin_secret') || ''; }
    async function api(path, opts = {}) {
      const res = await fetch(path, {
        ...opts,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + getSecret(),
          ...(opts.headers || {}),
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
      return data;
    }

    async function loadUsers() {
      const data = await api('/api/admin/users');
      const users = data.users || [];
      userCount.textContent = String(users.length);
      usersBody.innerHTML = '';
      for (const u of users) {
        const tr = document.createElement('tr');
        const isActive = u.status === 'active';
        tr.innerHTML =
          '<td>' + esc(u.label) + '</td>' +
          '<td class="mono">' + esc(u.key_code) + ' <button class="sec" data-copy="' + esc(u.key_code) + '" style="padding:3px 8px;font-size:11px;">Copy</button></td>' +
          '<td><span class="badge ' + (isActive ? 'active' : 'revoked') + '">' + esc(u.status) + '</span></td>' +
          '<td class="mono">' + esc(u.device_id || '-') + '</td>' +
          '<td>' + esc(u.last_seen_at || '-') + '</td>' +
          '<td class="row" style="gap:6px;">' +
            '<button class="' + (isActive ? 'danger' : 'ok') + '" data-toggle="' + esc(u.key_code) + '" data-next="' + (isActive ? 'revoked' : 'active') + '">' + (isActive ? 'Revoke' : 'Aktifkan') + '</button>' +
            (u.device_id ? '<button class="sec" data-reset="' + esc(u.key_code) + '">Reset PC</button>' : '') +
          '</td>';
        usersBody.appendChild(tr);
      }
    }

    function esc(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    async function tryLogin(secret) {
      loginErr.textContent = '';
      sessionStorage.setItem('mlbb_admin_secret', secret);
      try {
        await loadUsers();
        loginBox.classList.add('hidden');
        appBox.classList.remove('hidden');
      } catch (e) {
        sessionStorage.removeItem('mlbb_admin_secret');
        loginErr.textContent = e.message || 'Password salah';
      }
    }

    document.getElementById('loginBtn').onclick = () => tryLogin(secretInput.value.trim());
    secretInput.onkeydown = (e) => { if (e.key === 'Enter') tryLogin(secretInput.value.trim()); };
    document.getElementById('refreshBtn').onclick = () => loadUsers().catch((e) => alert(e.message));
    document.getElementById('logoutBtn').onclick = () => {
      sessionStorage.removeItem('mlbb_admin_secret');
      location.reload();
    };

    document.getElementById('createBtn').onclick = async () => {
      const label = document.getElementById('labelInput').value.trim();
      const key_code = document.getElementById('customKeyInput').value.trim();
      if (!label) return;
      createMsg.textContent = 'Membuat key...';
      try {
        const res = await api('/api/admin/create', {
          method: 'POST',
          body: JSON.stringify({ label, key_code: key_code || undefined }),
        });
        document.getElementById('labelInput').value = '';
        document.getElementById('customKeyInput').value = '';
        createMsg.textContent = 'Berhasil dibuat: ' + res.key_code + ' (' + res.label + ')';
        await loadUsers();
      } catch (e) {
        createMsg.textContent = 'Gagal: ' + e.message;
      }
    };

    usersBody.onclick = async (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.copy) {
        await navigator.clipboard.writeText(btn.dataset.copy);
        btn.textContent = 'Copied';
        setTimeout(() => (btn.textContent = 'Copy'), 1000);
        return;
      }
      if (btn.dataset.toggle) {
        await api('/api/admin/revoke', {
          method: 'POST',
          body: JSON.stringify({ key_code: btn.dataset.toggle, status: btn.dataset.next }),
        });
        await loadUsers();
        return;
      }
      if (btn.dataset.reset) {
        await api('/api/admin/revoke', {
          method: 'POST',
          body: JSON.stringify({ key_code: btn.dataset.reset, reset_device: true }),
        });
        await loadUsers();
      }
    };

    if (getSecret()) tryLogin(getSecret());
  </script>
</body>
</html>`;
