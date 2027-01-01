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
    html, body { background: transparent; overflow: hidden; font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #f8fafc; }
    .wrap { display: inline-flex; flex-direction: column; gap: 8px; padding: 12px; }
    .badge {
      display: inline-flex; align-items: center; gap: 14px;
      padding: 10px 16px; border-radius: 14px;
      background: rgba(11, 18, 32, 0.88);
      border: 1px solid rgba(148, 197, 255, 0.28);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
    }
    .icon { width: 52px; height: 52px; object-fit: contain; }
    .info { display: flex; flex-direction: column; gap: 2px; min-width: 110px; }
    .rank-name { font-size: 16px; font-weight: 700; letter-spacing: 0.2px; color: #f8fafc; }
    .stars-row { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 700; color: #ffd84d; }
    .streak { font-size: 12px; padding: 2px 7px; border-radius: 999px; font-weight: 700; }
    .streak.win { background: rgba(22, 163, 74, 0.25); color: #86efac; border: 1px solid rgba(134, 239, 172, 0.35); }
    .streak.lose { background: rgba(220, 38, 38, 0.25); color: #fca5a5; border: 1px solid rgba(252, 165, 165, 0.35); }
    .divider { width: 1px; height: 34px; background: rgba(148, 163, 184, 0.25); }
    .wl-box { display: flex; gap: 12px; align-items: center; }
    .wl-item { display: flex; flex-direction: column; align-items: center; line-height: 1.1; }
    .wl-lbl { font-size: 11px; font-weight: 700; opacity: 0.8; }
    .wl-val { font-size: 17px; font-weight: 800; }
    .wl-item.win { color: #86efac; }
    .wl-item.lose { color: #fca5a5; }
    .goal-pill {
      display: flex; align-items: center; gap: 10px;
      padding: 6px 12px; border-radius: 10px; font-size: 12px; font-weight: 600;
      background: rgba(11, 18, 32, 0.84); border: 1px solid rgba(148, 197, 255, 0.2);
    }
    .goal-track { flex: 1; height: 6px; border-radius: 999px; background: rgba(148, 163, 184, 0.2); overflow: hidden; min-width: 80px; }
    .goal-fill { height: 100%; background: linear-gradient(90deg, #3b82f6, #60a5fa); transition: width 0.3s ease; }
    .status { font-size: 12px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="badge" id="badge">
      <img id="icon" class="icon" alt="" style="display:none;" />
      <div class="info">
        <div class="rank-name" id="rankName">Menghubungkan...</div>
        <div class="stars-row">
          <span id="stars">★ 0</span>
          <span id="streak" class="streak" style="display:none;"></span>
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
  <script>
    const qs = new URLSearchParams(location.search);
    const p = Number(qs.get('port')) || 47821;
    const BASE = 'http://127.0.0.1:' + p;

    function render(state) {
      if (!state) return;
      const r = state.rank || { name: 'Mythic', stars: 0, icon: '/icons/mythic.png' };
      const iconEl = document.getElementById('icon');
      if (r.icon) {
        iconEl.src = r.icon.startsWith('http') ? r.icon : BASE + r.icon;
        iconEl.style.display = 'block';
      }
      document.getElementById('rankName').textContent = r.name || 'Mythic';
      document.getElementById('stars').textContent = '★ ' + (r.stars ?? 0);

      const st = state.streak || 0;
      const streakEl = document.getElementById('streak');
      if (state.showStreak && st !== 0) {
        streakEl.style.display = 'inline-block';
        streakEl.className = 'streak ' + (st > 0 ? 'win' : 'lose');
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
